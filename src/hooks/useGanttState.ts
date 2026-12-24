import { useCallback, useMemo, useRef, useState } from "react";
import {
  applyGanttOperations,
  type ApplyOptions,
  type GanttOperation,
  type OperationResult,
} from "../agent/operations";
import { normalizeGroups } from "../core/normalize";
import type { TaskGroup, TaskGroupInput } from "../types/core";
import { useLatest } from "./internal";

export interface GanttStateOptions extends ApplyOptions {
  /** How many steps can be undone. Default: 100 */
  historyLimit?: number;
}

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

const push = (
  { past, present }: History,
  next: TaskGroup[],
  limit: number,
): History => ({
  past: limit > 0 ? [...past, present].slice(-limit) : [],
  present: next,
  future: [],
});

/**
 * Holds the data of a chart, with undo and redo. `autoSchedule` and `calendar`
 * apply to all operations, unless `apply` gets its own.
 */
export function useGanttState(
  initial: TaskGroupInput[] | (() => TaskGroupInput[]) = [],
  options: GanttStateOptions = {},
): UseGanttStateReturn {
  const [history, render] = useState<History>(() => ({
    past: [],
    present: normalizeGroups(
      typeof initial === "function" ? initial() : initial,
    ),
    future: [],
  }));
  const { present } = history;
  const optionsRef = useLatest(options);

  // Calls that follow each other directly must build on one another, before
  // React has rendered. So the latest history lives in a ref.
  const historyRef = useRef(history);
  const setHistory = useCallback((change: (old: History) => History) => {
    historyRef.current = change(historyRef.current);
    render(historyRef.current);
  }, []);

  const setTasks = useCallback<UseGanttStateReturn["setTasks"]>(
    (next) => {
      setHistory((old) =>
        push(
          old,
          normalizeGroups(
            typeof next === "function" ? next(old.present) : next,
          ),
          optionsRef.current.historyLimit ?? 100,
        ),
      );
    },
    [setHistory, optionsRef],
  );

  const apply = useCallback<UseGanttStateReturn["apply"]>(
    (operations, own) => {
      const { historyLimit = 100, ...defaults } = optionsRef.current;
      const list = Array.isArray(operations) ? operations : [operations];
      const { tasks, results } = applyGanttOperations(
        historyRef.current.present,
        list,
        { ...defaults, ...own },
      );
      if (results.some(({ ok }) => ok)) {
        setHistory((old) => push(old, tasks, historyLimit));
      }
      return results;
    },
    [setHistory, optionsRef],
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
    [setHistory],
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
    [setHistory],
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
