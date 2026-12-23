import { addDays } from "date-fns";
import type { Task } from "../types/core";
import { DAY_MS, isMidnight, wallTime } from "./dates";
import { getTaskSpan, withTaskSpan, type EndDateMode } from "./normalize";
import {
  addSteps,
  countSteps,
  EXACT,
  getStepMs,
  snapToGrid,
  type SnapStep,
} from "./snap";
import type { TimeScale } from "./timeScale";

export type DateDragType = "move" | "resize-left" | "resize-right";

export interface DragBounds {
  start: Date;
  end: Date;
}

/** How far a task was moved. Other tasks can follow by the same distance. */
export interface TaskShift {
  steps: number;
  snap: SnapStep;
}

/**
 * Shifts a task by snap steps. Moving never changes how long it lasts, and
 * resizing never moves the other end.
 */
export function shiftTaskBySteps(
  task: Task,
  type: DateDragType,
  steps: number,
  snap: SnapStep,
  endDateMode?: EndDateMode,
): Task {
  if (steps === 0) return task;
  const span = getTaskSpan(task, endDateMode);

  if (type === "move") {
    const start = addSteps(span.start, steps, snap);
    // Whole days stay whole days, even if one of them has 23 hours.
    const isCalendar =
      getStepMs(snap) === null ||
      [span.start, span.end, start].every(isMidnight);
    const end = isCalendar
      ? addDays(
          span.end,
          Math.round((wallTime(start) - wallTime(span.start)) / DAY_MS),
        )
      : new Date(span.end.getTime() + start.getTime() - span.start.getTime());
    return withTaskSpan(task, { start, end }, endDateMode);
  }

  // Resizing stops one step before the bar would vanish.
  const isLeft = type === "resize-left";
  const from = isLeft ? span.start : span.end;
  const isEmpty = (date: Date) =>
    isLeft ? date >= span.end : date <= span.start;
  let count = steps;
  if (isEmpty(addSteps(from, count, snap))) {
    count = countSteps(from, isLeft ? span.end : span.start, snap);
    while (count !== 0 && isEmpty(addSteps(from, count, snap))) {
      count -= Math.sign(count);
    }
    // Never turn a drag to one side into a change to the other.
    if (Math.sign(count) !== Math.sign(steps)) return task;
  }
  const edge = addSteps(from, count, snap);
  return withTaskSpan(
    task,
    isLeft ? { start: edge, end: span.end } : { start: span.start, end: edge },
    endDateMode,
  );
}

/** Moves an edge by one step, or to the next line of the clock's grid. */
export function resolveNudge(
  task: Task,
  type: DateDragType,
  direction: 1 | -1,
  snap: SnapStep,
  endDateMode?: EndDateMode,
): TaskShift & { task: Task } {
  const stepMs = getStepMs(snap);
  let shift: TaskShift = { steps: direction, snap };
  if (stepMs !== null && stepMs > 1) {
    const span = getTaskSpan(task, endDateMode);
    const from = type === "resize-right" ? span.end : span.start;
    const target = snapToGrid(
      new Date(from.getTime() + direction),
      stepMs,
      direction > 0 ? "ceil" : "floor",
    );
    shift = { steps: target.getTime() - from.getTime(), snap: EXACT };
  }
  return {
    ...shift,
    task: shiftTaskBySteps(task, type, shift.steps, shift.snap, endDateMode),
  };
}

export interface DragResult extends TaskShift {
  /** The task as it would be saved right now: snapped, never lagging behind. */
  task: Task;
  /** Where the bar follows the pointer, before snapping. */
  x: number;
  width: number;
}

/**
 * Computes a drag from scratch for a pointer position.
 *
 * It depends only on the original task and the current scale, never on the
 * previous frame or on the DOM. Rounding therefore cannot add up, and the
 * result stays right when the scale shifts below the pointer.
 *
 * @param edgeX Position of the grabbed edge (the left one when moving)
 */
export function resolveDrag(options: {
  task: Task;
  type: DateDragType;
  edgeX: number;
  scale: TimeScale;
  snap: SnapStep;
  endDateMode?: EndDateMode;
  bounds?: DragBounds | null;
  minWidth?: number;
}): DragResult {
  const { task, type, scale, snap, endDateMode, bounds } = options;
  const span = getTaskSpan(task, endDateMode);
  const left = scale.dateToX(span.start);
  const right = scale.dateToX(span.end);
  const minWidth = options.minWidth ?? 8;

  let { edgeX } = options;
  if (bounds) {
    const min = scale.dateToX(bounds.start);
    const max =
      scale.dateToX(bounds.end) - (type === "move" ? right - left : 0);
    edgeX = Math.max(Math.min(min, max), Math.min(max, edgeX));
  }

  const from = type === "resize-right" ? span.end : span.start;
  const pointer = scale.xToDate(edgeX);
  const stepMs = getStepMs(snap);
  let shift: TaskShift;
  if (stepMs === null) {
    shift = { steps: countSteps(from, pointer, snap), snap };
  } else {
    // Times land on the grid of the clock. The old place is a target as well,
    // so that a task can always be put back.
    let target = snapToGrid(pointer, stepMs);
    const distance = (date: Date) =>
      Math.abs(date.getTime() - pointer.getTime());
    if (type === "resize-left" && target >= span.end) {
      target = snapToGrid(new Date(span.end.getTime() - 1), stepMs, "floor");
      if (target < from && pointer > from) target = from;
    } else if (type === "resize-right" && target <= span.start) {
      target = snapToGrid(new Date(span.start.getTime() + 1), stepMs, "ceil");
      if (target > from && pointer < from) target = from;
    }
    if (distance(from) <= distance(target)) target = from;
    shift = { steps: target.getTime() - from.getTime(), snap: EXACT };
  }
  const apply = () =>
    shiftTaskBySteps(task, type, shift.steps, shift.snap, endDateMode);
  let next = apply();

  if (bounds && shift.steps !== 0) {
    // Snapping may have rounded past the edge of a fixed range.
    const after = getTaskSpan(next, endDateMode);
    const isEarly =
      shift.steps < 0 &&
      after.start < bounds.start &&
      span.start >= bounds.start;
    const isLate =
      shift.steps > 0 && after.end > bounds.end && span.end <= bounds.end;
    if (isEarly || isLate) {
      const back = isEarly
        ? bounds.start.getTime() - after.start.getTime()
        : bounds.end.getTime() - after.end.getTime();
      const steps = stepMs === null ? (isEarly ? 1 : -1) : back;
      shift = { ...shift, steps: shift.steps + steps };
      next = apply();
    }
  }

  if (type === "move") {
    return {
      task: next,
      ...shift,
      x: edgeX,
      width: Math.max(minWidth, right - left),
    };
  }
  if (type === "resize-left") {
    const x = Math.min(edgeX, right - minWidth);
    return { task: next, ...shift, x, width: right - x };
  }
  return {
    task: next,
    ...shift,
    x: left,
    width: Math.max(minWidth, edgeX - left),
  };
}
