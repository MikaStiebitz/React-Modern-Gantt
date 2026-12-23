import { addDays } from "date-fns";
import type { Task } from "../types/core";
import { DAY_MS, wallTime } from "./dates";
import { getTaskSpan, type EndDateMode } from "./normalize";
import { addSteps, countSteps, type SnapStep } from "./snap";
import type { TimeScale } from "./timeScale";

export type DateDragType = "move" | "resize-left" | "resize-right";

export interface DragBounds {
  start: Date;
  end: Date;
}

/** Shifts a task by snap steps. Moving never changes how many days it lasts. */
export function shiftTaskBySteps(
  task: Task,
  type: DateDragType,
  steps: number,
  snap: SnapStep,
  endDateMode?: EndDateMode,
): Task {
  if (steps === 0) return task;

  if (type === "move") {
    const startDate = addSteps(task.startDate, steps, snap);
    if (snap.unit !== "month") {
      return {
        ...task,
        startDate,
        endDate: addSteps(task.endDate, steps, snap),
      };
    }
    // Months differ in length, so carry the start's day offset over to the end.
    const days = (wallTime(startDate) - wallTime(task.startDate)) / DAY_MS;
    return {
      ...task,
      startDate,
      endDate: addDays(task.endDate, Math.round(days)),
    };
  }

  // Resizing stops one step before the bar would vanish.
  const span = getTaskSpan(task, endDateMode);
  if (type === "resize-left") {
    let count = steps;
    let startDate = addSteps(task.startDate, count, snap);
    if (startDate >= span.end) {
      count = Math.min(count, countSteps(span.start, span.end, snap));
      startDate = addSteps(task.startDate, count, snap);
      while (count > 0 && startDate >= span.end) {
        startDate = addSteps(task.startDate, --count, snap);
      }
    }
    return { ...task, startDate };
  }

  let count = steps;
  let next = { ...task, endDate: addSteps(task.endDate, count, snap) };
  const isEmpty = (candidate: Task) =>
    candidate.endDate < candidate.startDate ||
    getTaskSpan(candidate, endDateMode).end <= span.start;
  if (isEmpty(next)) {
    count = Math.max(count, countSteps(span.end, span.start, snap));
    next = { ...task, endDate: addSteps(task.endDate, count, snap) };
    while (count < 0 && isEmpty(next)) {
      next = { ...task, endDate: addSteps(task.endDate, ++count, snap) };
    }
  }
  return next;
}

export interface DragResult {
  /** The task as it would be saved right now: snapped, never lagging behind. */
  task: Task;
  /** Snap steps the task was moved by. */
  steps: number;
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
  let steps = countSteps(from, scale.xToDate(edgeX), snap);
  let next = shiftTaskBySteps(task, type, steps, snap, endDateMode);

  if (bounds && steps !== 0) {
    // Snapping may have rounded past the edge of a fixed range.
    const after = getTaskSpan(next, endDateMode);
    if (steps < 0 && after.start < bounds.start && span.start >= bounds.start) {
      next = shiftTaskBySteps(task, type, ++steps, snap, endDateMode);
    } else if (steps > 0 && after.end > bounds.end && span.end <= bounds.end) {
      next = shiftTaskBySteps(task, type, --steps, snap, endDateMode);
    }
  }

  if (type === "move") {
    return {
      task: next,
      steps,
      x: edgeX,
      width: Math.max(minWidth, right - left),
    };
  }
  if (type === "resize-left") {
    const x = Math.min(edgeX, right - minWidth);
    return { task: next, steps, x, width: right - x };
  }
  return {
    task: next,
    steps,
    x: left,
    width: Math.max(minWidth, edgeX - left),
  };
}
