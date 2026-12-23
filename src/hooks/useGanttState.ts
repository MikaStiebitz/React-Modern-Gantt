import { useCallback, useMemo, useState } from "react";
import {
  applyGanttOperations,
  type ApplyOptions,
  type GanttOperation,
  type OperationResult,
} from "../agent/operations";
import { normalizeGroups } from "../core/normalize";
import type { TaskGroup, TaskGroupInput } from "../types/core";

const HISTORY_LIMIT = 100;

interface History {
  past: TaskGroup[][];
  present: TaskGroup[];
  future: TaskGroup[][];
}

export interface UseGanttStateReturn {
  tasks: TaskGroup[];
  /** Replaces all data. This can be undone, too. */
  setTasks: (
    next: TaskGroupInput[] | ((tasks: TaskGroup[]) => TaskGroupInput[]),
  ) => void;
  /** Applies operations, for example from an AI agent, as one undo step. */
  apply: (
    operations: GanttOperation | GanttOperation[],
    options?: ApplyOptions,
  ) => OperationResult[];
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Spread this onto the chart: `<GanttChart {...gantt.chartProps} />` */
  chartProps: {
    tasks: TaskGroup[];
    onTasksChange: (tasks: TaskGroup[]) => void;
  };
}

const push = ({ past, present }: History, next: TaskGroup[]): History => ({
  past: [...past, present].slice(-HISTORY_LIMIT),
  present: next,
  future: [],
});

/** Holds the data of a chart, with undo and redo. */
export function useGanttState(
  initial: TaskGroupInput[] | (() => TaskGroupInput[]) = [],
): UseGanttStateReturn {
  const [history, setHistory] = useState<History>(() => ({
    past: [],
    present: normalizeGroups(
      typeof initial === "function" ? initial() : initial,
    ),
    future: [],
  }));
  const { present } = history;

  const setTasks = useCallback<UseGanttStateReturn["setTasks"]>((next) => {
    setHistory((old) =>
      push(
        old,
        normalizeGroups(typeof next === "function" ? next(old.present) : next),
      ),
    );
  }, []);

  const apply = useCallback<UseGanttStateReturn["apply"]>(
    (operations, options) => {
      const list = Array.isArray(operations) ? operations : [operations];
      const { tasks, results } = applyGanttOperations(present, list, options);
      if (results.some(({ ok }) => ok)) {
        setHistory((old) => push(old, tasks));
      }
      return results;
    },
    [present],
  );

  const undo = useCallback(
    () =>
      setHistory(({ past, present: current, future }) =>
        past.length === 0
          ? { past, present: current, future }
          : {
              past: past.slice(0, -1),
              present: past[past.length - 1],
              future: [current, ...future],
            },
      ),
    [],
  );
  const redo = useCallback(
    () =>
      setHistory(({ past, present: current, future }) =>
        future.length === 0
          ? { past, present: current, future }
          : {
              past: [...past, current],
              present: future[0],
              future: future.slice(1),
            },
      ),
    [],
  );

  return useMemo(
    () => ({
      tasks: present,
      setTasks,
      apply,
      undo,
      redo,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
      chartProps: { tasks: present, onTasksChange: setTasks },
    }),
    [present, setTasks, apply, undo, redo, history],
  );
}
