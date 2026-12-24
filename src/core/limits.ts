import { addDays } from "date-fns";
import type { Task } from "../types/core";
import { isMidnight } from "./dates";
import type { EndDateMode, TaskSpan } from "./normalize";

/** The time a task has to stay in. The end is an exact instant. */
export interface DateLimits {
  start: Date | null;
  end: Date | null;
}

/** A last day without a time includes that whole day, like `endDate`. */
export function toLimitEnd(date: Date, mode?: EndDateMode): Date {
  return isMidnight(date) && mode !== "exclusive" ? addDays(date, 1) : date;
}

const later = (a: Date | null, b: Date | null) =>
  a && b ? (a > b ? a : b) : (a ?? b);
const earlier = (a: Date | null, b: Date | null) =>
  a && b ? (a < b ? a : b) : (a ?? b);

/** Joins the limits of a task with the ones that apply to all of them. */
export function getTaskLimits(
  task: Pick<Task, "minDate" | "maxDate">,
  common: DateLimits | null,
  mode?: EndDateMode,
): DateLimits {
  return {
    start: later(task.minDate ?? null, common?.start ?? null),
    end: earlier(
      task.maxDate ? toLimitEnd(task.maxDate, mode) : null,
      common?.end ?? null,
    ),
  };
}

/**
 * Does a change break the limits? A task that was outside from the beginning
 * may still move closer.
 */
export function breaksLimits(
  before: TaskSpan | null,
  after: TaskSpan,
  { start, end }: DateLimits,
): boolean {
  const isEarly =
    start !== null &&
    after.start < start &&
    (!before || after.start < before.start);
  const isLate =
    end !== null && after.end > end && (!before || after.end > before.end);
  return isEarly || isLate;
}

/** Has a task missed its deadline? */
export function isLate(
  task: Pick<Task, "deadline">,
  span: TaskSpan,
  mode?: EndDateMode,
): boolean {
  return Boolean(task.deadline && span.end > toLimitEnd(task.deadline, mode));
}
