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

/** 23:59:59.999 is how many apps store "until the end of the day". */
const isLastInstant = (date: Date) => isMidnight(new Date(date.getTime() + 1));

/** The stretch of time a task covers on screen. */
export function getTaskSpan(
  task: Pick<Task, "startDate" | "endDate" | "milestone">,
  mode: EndDateMode = "auto",
): TaskSpan {
  const start = task.startDate;
  const end = task.milestone || task.endDate < start ? start : task.endDate;
  if (!task.milestone && isLastInstant(end)) {
    return { start, end: new Date(end.getTime() + 1) };
  }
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
  if (end <= start) return start;
  const wholeDays =
    isMidnight(end) &&
    (mode === "inclusive" || (mode === "auto" && isMidnight(start)));
  if (!wholeDays) return end;
  const lastDay = addDays(end, -1);
  // From 9:00 until the end of the same day: midnight would be too early.
  return lastDay < start ? new Date(end.getTime() - 1) : lastDay;
}

/**
 * Gives a task a new start and an exclusive end.
 *
 * Every edit goes through here. Changing `endDate` directly is wrong, because
 * what it means depends on the start: the same midnight can be the end of a
 * task or the beginning of its last day.
 */
export function withTaskSpan(
  task: Task,
  { start, end }: TaskSpan,
  mode?: EndDateMode,
): Task {
  if (task.milestone) return { ...task, startDate: start, endDate: start };
  const endDate =
    isLastInstant(task.endDate) && isMidnight(end) && end > start
      ? new Date(end.getTime() - 1)
      : toEndDate(start, end, mode);
  return { ...task, startDate: start, endDate };
}

const OPTIONAL_DATES = ["minDate", "maxDate", "deadline"] as const;

export function normalizeTask(input: TaskInput): Task | null {
  const startDate = toDate(input.startDate);
  const endDate = toDate(input.endDate ?? input.startDate);
  if (!startDate || !endDate) return null;
  // `toDate` copies, so compare by type: tasks that already have dates keep
  // their identity.
  const isDate = (value: unknown) =>
    value == null || (value instanceof Date && !Number.isNaN(value.getTime()));
  if (
    input.startDate instanceof Date &&
    input.endDate instanceof Date &&
    isDate(input.baseline?.startDate) &&
    isDate(input.baseline?.endDate) &&
    OPTIONAL_DATES.every((field) => isDate(input[field]))
  ) {
    return input as Task;
  }
  const { baseline, minDate, maxDate, deadline, ...rest } = input;
  const task: Task = { ...rest, startDate, endDate };
  const from = toDate(baseline?.startDate);
  const to = toDate(baseline?.endDate);
  if (from && to) task.baseline = { startDate: from, endDate: to };
  const optional = { minDate, maxDate, deadline };
  OPTIONAL_DATES.forEach((field) => {
    const date = toDate(optional[field]);
    if (date) task[field] = date;
  });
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
