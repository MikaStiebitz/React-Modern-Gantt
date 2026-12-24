import { useCallback, useMemo, useState } from "react";
import type { WorkCalendar } from "../core/calendar";
import {
  getTaskSpan,
  normalizeGroups,
  type EndDateMode,
} from "../core/normalize";
import { shiftTaskBySteps, type TaskShift } from "../core/drag";
import type { ResolvedLink } from "../core/links";
import { getSuccessors, pushDependents } from "../core/schedule";
import { shiftByWork } from "../core/work";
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
}

/** Everything that decides what follows from a change. */
export interface ChangeRules {
  schedule: ScheduleOptions | null;
  endDateMode?: EndDateMode;
  calendar?: WorkCalendar | null;
}

type Placed = { groupId: string; task: Task };

export interface ChangeResult {
  groups: TaskGroup[];
  /** The changed task, after all rules. */
  task: Task;
  /** Other tasks that changed as well. */
  others: Placed[];
}

export function findTask(
  groups: readonly TaskGroup[],
  id: string,
): { group: TaskGroup; task: Task } | null {
  for (const group of groups) {
    const task = group.tasks.find((other) => other.id === id);
    if (task) return { group, task };
  }
  return null;
}

/** Applies one change plus everything that follows from it. */
export function applyChange(
  groups: TaskGroup[],
  change: TaskChange,
  { schedule, endDateMode, calendar }: ChangeRules,
): ChangeResult {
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
    const old = findTask(groups, task.id)?.task ?? task;
    // Everybody moves by the same number of working days.
    const work = calendar?.workBetween(
      getTaskSpan(old, endDateMode).start,
      getTaskSpan(task, endDateMode).start,
    );
    const shift = (other: Task) =>
      calendar
        ? shiftByWork(other, work ?? 0, calendar, endDateMode)
        : shiftTaskBySteps(
            other,
            "move",
            together.steps,
            together.snap,
            endDateMode,
          );
    next = next.map((group) =>
      group.tasks.some(({ id }) => moving.has(id))
        ? {
            ...group,
            tasks: group.tasks.map((other) =>
              moving.has(other.id) && !other.locked ? shift(other) : other,
            ),
          }
        : group,
    );
  }

  if (schedule) {
    const pushed = new Map(
      pushDependents(next, [task.id, ...moving], {
        links: schedule.links,
        endDateMode,
        calendar,
      }).map((placed) => [placed.task.id, placed.task]),
    );
    if (pushed.size > 0) {
      next = next.map((group) =>
        group.tasks.some(({ id }) => pushed.has(id))
          ? { ...group, tasks: group.tasks.map((t) => pushed.get(t.id) ?? t) }
          : group,
      );
    }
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
