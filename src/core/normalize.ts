import type { Task, TaskGroup, TaskGroupInput, TaskInput } from "../types/core";
import { addDays } from "date-fns";
import { isMidnight, toDate } from "./dates";

/**
 * How `endDate` is read when it falls exactly on midnight.
 *
 * - `"auto"`: a task that starts *and* ends at midnight is made of whole days,
 *   so its last day is included (`Mar 1` to `Mar 3` covers three days).
 * - `"inclusive"`: a midnight end always includes that day.
 * - `"exclusive"`: the end is an exact instant (`Mar 1` to `Mar 3` covers two).
 */
export type EndDateMode = "auto" | "inclusive" | "exclusive";

export interface TaskSpan {
  start: Date;
  /** Exclusive end: the instant the bar stops. */
  end: Date;
}

/** The stretch of time a task covers on screen. */
export function getTaskSpan(
  task: Pick<Task, "startDate" | "endDate" | "milestone">,
  mode: EndDateMode = "auto",
): TaskSpan {
  const start = task.startDate;
  const end = task.milestone || task.endDate < start ? start : task.endDate;
  const wholeDays =
    isMidnight(end) &&
    (mode === "inclusive" || (mode === "auto" && isMidnight(start)));
  return { start, end: wholeDays ? addDays(end, 1) : end };
}

/** The `endDate` that makes a task stop at `end`: the inverse of getTaskSpan. */
export function toEndDate(
  start: Date,
  end: Date,
  mode: EndDateMode = "auto",
): Date {
  const wholeDays =
    isMidnight(end) &&
    (mode === "inclusive" || (mode === "auto" && isMidnight(start)));
  return wholeDays ? addDays(end, -1) : end;
}

export function normalizeTask(input: TaskInput): Task | null {
  const startDate = toDate(input.startDate);
  const endDate = toDate(input.endDate ?? input.startDate);
  if (!startDate || !endDate) return null;
  // `toDate` copies, so compare by type: tasks that already have dates keep
  // their identity.
  const { baseline, ...rest } = input;
  if (
    input.startDate instanceof Date &&
    input.endDate instanceof Date &&
    !baseline
  ) {
    return input as Task;
  }
  const task: Task = { ...rest, startDate, endDate };
  const from = toDate(baseline?.startDate);
  const to = toDate(baseline?.endDate);
  if (from && to) task.baseline = { startDate: from, endDate: to };
  return task;
}

/**
 * Converts chart input into tasks with real dates. Broken entries are left out
 * and reported, so one bad record cannot take the whole chart down.
 */
export function normalizeGroups(
  groups: readonly TaskGroupInput[] | null | undefined,
  onProblem?: (message: string) => void,
): TaskGroup[] {
  if (!Array.isArray(groups)) return [];

  const result: TaskGroup[] = [];
  (groups as TaskGroupInput[]).forEach((group, index) => {
    if (!group || group.id == null) {
      onProblem?.(`Group at index ${index} has no id and was skipped.`);
      return;
    }
    const tasks: Task[] = [];
    (Array.isArray(group.tasks) ? group.tasks : []).forEach((input) => {
      const task = input && input.id != null ? normalizeTask(input) : null;
      if (task) tasks.push(task);
      else {
        onProblem?.(
          `Task "${input?.id ?? "without id"}" in group "${group.id}" has no valid startDate/endDate and was skipped.`,
        );
      }
    });
    // Groups that are already fine keep their identity, so their rows do not
    // have to render again.
    const isUnchanged =
      tasks.length === group.tasks?.length &&
      tasks.every((task, i) => task === group.tasks[i]);
    result.push(isUnchanged ? (group as TaskGroup) : { ...group, tasks });
  });
  return result;
}
