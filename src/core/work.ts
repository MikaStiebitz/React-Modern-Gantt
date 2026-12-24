import { addDays } from "date-fns";
import type { Task } from "../types/core";
import type { WorkCalendar } from "./calendar";
import { DAY_MS, isMidnight, wallTime } from "./dates";
import { getTaskSpan, withTaskSpan, type EndDateMode } from "./normalize";

type Edit = "move" | "resize-left" | "resize-right";
type Direction = "nearest" | "forward" | "backward";

/** Gives a task a new start. It keeps its number of working days. */
export function placeOnCalendar(
  task: Task,
  start: Date,
  calendar: WorkCalendar,
  mode?: EndDateMode,
): Task {
  const span = getTaskSpan(task, mode);
  const work = calendar.workBetween(span.start, span.end);
  // A task that lies completely on free days has no working time to keep.
  const end =
    work > 0
      ? calendar.addWork(start, work)
      : new Date(start.getTime() + span.end.getTime() - span.start.getTime());
  return withTaskSpan(task, { start, end }, mode);
}

/** Moves a task by an amount of working time. */
export function shiftByWork(
  task: Task,
  work: number,
  calendar: WorkCalendar,
  mode?: EndDateMode,
): Task {
  if (work === 0) return task;
  const { start } = getTaskSpan(task, mode);
  const next = calendar.nextWorkingTime(calendar.addWork(start, work));
  return placeOnCalendar(task, next, calendar, mode);
}

/**
 * Corrects a change made by hand, so that no edge ends up on a free day.
 * Returns the original task when nothing is left of the change.
 */
export function alignToCalendar(
  original: Task,
  changed: Task,
  type: Edit,
  calendar: WorkCalendar,
  direction: Direction = "nearest",
  mode?: EndDateMode,
): Task {
  if (changed === original) return original;
  const before = getTaskSpan(original, mode);
  const after = getTaskSpan(changed, mode);
  if (type === "move") {
    const start = calendar.alignToWork(after.start, "start", direction);
    return start.getTime() === before.start.getTime()
      ? original
      : placeOnCalendar(original, start, calendar, mode);
  }
  const isLeft = type === "resize-left";
  const start = isLeft
    ? calendar.alignToWork(after.start, "start", direction)
    : after.start;
  const end = isLeft
    ? after.end
    : calendar.alignToWork(after.end, "end", direction);
  const isSame =
    start.getTime() === before.start.getTime() &&
    end.getTime() === before.end.getTime();
  return isSame || start >= end
    ? original
    : withTaskSpan(original, { start, end }, mode);
}

/**
 * Moves a task later until one of its ends reaches a limit. A task made of
 * whole days stays one.
 */
export function moveToLimit(
  task: Task,
  edge: "start" | "end",
  limit: Date,
  calendar?: WorkCalendar | null,
  mode?: EndDateMode,
): Task {
  const { start, end } = getTaskSpan(task, mode);
  const isWholeDays = isMidnight(start) && isMidnight(end);
  const target =
    isWholeDays && !isMidnight(limit)
      ? addDays(
          new Date(limit.getFullYear(), limit.getMonth(), limit.getDate()),
          1,
        )
      : limit;

  if (calendar) {
    if (edge === "start") {
      const next = calendar.nextWorkingTime(target);
      return placeOnCalendar(task, next, calendar, mode);
    }
    const work = calendar.workBetween(start, end);
    const last = calendar.alignToWork(target, "end", "forward");
    const first = work > 0 ? calendar.addWork(last, -work) : last;
    return placeOnCalendar(task, first, calendar, mode);
  }

  const from = edge === "start" ? start : end;
  if (isWholeDays) {
    const days = Math.round((wallTime(target) - wallTime(from)) / DAY_MS);
    const span = { start: addDays(start, days), end: addDays(end, days) };
    return withTaskSpan(task, span, mode);
  }
  const ms = target.getTime() - from.getTime();
  const shift = (date: Date) => new Date(date.getTime() + ms);
  return withTaskSpan(task, { start: shift(start), end: shift(end) }, mode);
}
