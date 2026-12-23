import { useCallback, useMemo, useState } from "react";
import { normalizeGroups, type EndDateMode } from "../core/normalize";
import { shiftTaskBySteps, type TaskShift } from "../core/drag";
import type { ResolvedLink } from "../core/links";
import { getSuccessors, pushDependents } from "../core/schedule";
import type { Task, TaskGroup, TaskGroupInput } from "../types/core";

/** Replaces a task, and moves it to another group when `to` differs. */
export function replaceTask(
  groups: TaskGroup[],
  task: Task,
  from: string,
  to = from,
): TaskGroup[] {
  return groups.map((group) => {
    if (from === to) {
      return group.id === from
        ? {
            ...group,
            tasks: group.tasks.map((old) => (old.id === task.id ? task : old)),
          }
        : group;
    }
    if (group.id === from) {
      return { ...group, tasks: group.tasks.filter((t) => t.id !== task.id) };
    }
    return group.id === to
      ? { ...group, tasks: [...group.tasks, task] }
      : group;
  });
}

export interface TaskChange {
  task: Task;
  from: string;
  to?: string;
  /** Moves these tasks by the same distance. */
  together?: TaskShift & { ids: Iterable<string> };
}

export interface ScheduleOptions {
  mode: "push" | "chain";
  links: ResolvedLink[];
  endDateMode?: EndDateMode;
}

type Placed = { groupId: string; task: Task };

/** Applies one change plus everything that follows from it. */
export function applyChange(
  groups: TaskGroup[],
  change: TaskChange,
  schedule: ScheduleOptions | null,
  endDateMode?: EndDateMode,
): { groups: TaskGroup[]; task: Task; others: Placed[] } {
  const { task, from, to = from, together } = change;
  let next = replaceTask(groups, task, from, to);

  const moving = new Set(together?.steps ? together.ids : []);
  if (together?.steps && schedule?.mode === "chain") {
    [task.id, ...moving].forEach((id) =>
      getSuccessors(id, schedule.links).forEach((next) => moving.add(next)),
    );
  }
  moving.delete(task.id);
  if (together && moving.size > 0) {
    next = next.map((group) =>
      group.tasks.some(({ id }) => moving.has(id))
        ? {
            ...group,
            tasks: group.tasks.map((other) =>
              moving.has(other.id) && !other.locked
                ? shiftTaskBySteps(
                    other,
                    "move",
                    together.steps,
                    together.snap,
                    endDateMode,
                  )
                : other,
            ),
          }
        : group,
    );
  }

  if (schedule) {
    [task.id, ...moving].forEach((id) => {
      pushDependents(next, id, schedule).forEach((pushed) => {
        next = replaceTask(next, pushed.task, pushed.groupId);
      });
    });
  }

  // Compare with the start: some tasks may have been touched more than once.
  const before = new Map<string, Task>();
  groups.forEach((group) => group.tasks.forEach((t) => before.set(t.id, t)));
  const others: Placed[] = [];
  let current = task;
  next.forEach((group) =>
    group.tasks.forEach((t) => {
      if (t.id === task.id) current = t;
      else if (before.get(t.id) !== t) {
        others.push({ groupId: group.id, task: t });
      }
    }),
  );
  return { groups: next, task: current, others };
}

const warned = new Set<string>();
const warnOnce = (message: string) => {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(`[react-modern-gantt] ${message}`);
};

/**
 * Task data of a chart. The `tasks` prop always wins; edits are kept locally
 * until it changes, so the chart also works without any handler.
 */
export function useTaskData(input: TaskGroupInput[]) {
  const fromProps = useMemo(() => normalizeGroups(input, warnOnce), [input]);
  const [edited, setEdited] = useState<TaskGroup[] | null>(null);
  const [lastProps, setLastProps] = useState(fromProps);
  if (lastProps !== fromProps) {
    setLastProps(fromProps);
    setEdited(null);
  }
  const update = useCallback((next: TaskGroup[]) => setEdited(next), []);
  return [
    lastProps === fromProps ? (edited ?? fromProps) : fromProps,
    update,
  ] as const;
}
