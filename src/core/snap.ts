import { addDays, addMonths } from "date-fns";
import { ViewMode } from "../types/enums";
import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS, wallTime } from "./dates";

export interface SnapStep {
  unit: "second" | "minute" | "hour" | "day" | "week" | "month";
  step: number;
}

/** `"auto"` follows the view mode, `"none"` allows any instant. */
export type SnapOption = "auto" | "none" | SnapStep;

/** Steps of one millisecond. Any distance in time is a number of them. */
export const EXACT: SnapStep = { unit: "second", step: 1 / SECOND_MS };

/** Steps that people count in, as seconds. */
const ROUND_STEPS = [1, 5, 15, 30, 60, 300, 900, 1800, 3600];
/** Narrower steps cannot be hit with a pointer. */
const MIN_STEP_WIDTH = 12;

interface SnapContext {
  minuteStep?: number;
  secondStep?: number;
  /** Shorthand for a snap step in minutes. */
  timeStep?: number;
  /** Width of a column. The further zoomed in, the finer the steps. */
  unitWidth?: number;
}

/** The finest round part of a column that is still wide enough to aim at. */
function divideColumn(
  seconds: number,
  finest: number,
  unitWidth: number,
): SnapStep {
  const step =
    ROUND_STEPS.find(
      (candidate) =>
        candidate >= finest &&
        seconds % candidate === 0 &&
        (candidate / seconds) * unitWidth > MIN_STEP_WIDTH - 0.01,
    ) ?? seconds;
  return step % 60 === 0
    ? { unit: "minute", step: step / 60 }
    : { unit: "second", step };
}

export function resolveSnap(
  option: SnapOption | undefined,
  viewMode: ViewMode,
  context: SnapContext = {},
): SnapStep {
  const { minuteStep = 5, secondStep = 5, timeStep, unitWidth } = context;
  if (option === "none") return EXACT;
  if (option && option !== "auto") {
    return option.step > 0 ? option : { ...option, step: 1 };
  }
  if (timeStep && timeStep > 0) return { unit: "minute", step: timeStep };

  switch (viewMode) {
    case ViewMode.SECOND:
      return divideColumn(secondStep, 1, unitWidth ?? 72);
    case ViewMode.MINUTE:
      return divideColumn(minuteStep * 60, 60, unitWidth ?? 60);
    case ViewMode.HOUR:
      return divideColumn(3600, 60, unitWidth ?? 80);
    default:
      return { unit: "day", step: 1 };
  }
}

/** Length of a step on the clock, or null for steps on the calendar. */
export function getStepMs({ unit, step }: SnapStep): number | null {
  switch (unit) {
    case "second":
      return step * SECOND_MS;
    case "minute":
      return step * MINUTE_MS;
    case "hour":
      return step * HOUR_MS;
    default:
      return null;
  }
}

/**
 * The closest date on the grid of the clock: steps of 15 minutes give 9:00,
 * 9:15 and 9:30, no matter where a task was before. Counts from midnight.
 */
export function snapToGrid(
  date: Date,
  stepMs: number,
  round: "round" | "floor" | "ceil" = "round",
): Date {
  if (stepMs <= 1) return date;
  const wall = wallTime(date);
  const midnight = Math.floor(wall / DAY_MS) * DAY_MS;
  const origin = stepMs > DAY_MS ? 0 : midnight;
  let target = origin + Math[round]((wall - origin) / stepMs) * stepMs;
  // Steps like 7 minutes start again every day.
  if (stepMs <= DAY_MS) target = Math.min(target, midnight + DAY_MS);
  const result = new Date(date.getTime() + target - wall);
  // The clock may have been changed in between.
  return new Date(result.getTime() + target - wallTime(result));
}

const monthPosition = (date: Date): number => {
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const day = date.getDate() - 1 + date.getHours() / 24;
  return date.getFullYear() * 12 + date.getMonth() + day / days;
};

/** How many snap steps lie between two dates, rounded to the nearest step. */
export function countSteps(from: Date, to: Date, snap: SnapStep): number {
  const stepMs = getStepMs(snap);
  let steps: number;
  if (stepMs !== null) {
    steps = (to.getTime() - from.getTime()) / stepMs;
  } else if (snap.unit === "month") {
    steps = (monthPosition(to) - monthPosition(from)) / snap.step;
  } else {
    const days = snap.step * (snap.unit === "week" ? 7 : 1);
    steps = (wallTime(to) - wallTime(from)) / (days * DAY_MS);
  }
  // `+ 0` turns -0 into 0.
  return Math.round(steps) + 0;
}

/** Moves a date by whole snap steps. Calendar steps keep the time of day. */
export function addSteps(date: Date, steps: number, snap: SnapStep): Date {
  const stepMs = getStepMs(snap);
  if (stepMs !== null) {
    return new Date(Math.round(date.getTime() + steps * stepMs));
  }
  const amount = steps * snap.step;
  switch (snap.unit) {
    case "week":
      return addDays(date, amount * 7);
    case "month":
      return addMonths(date, amount);
    default:
      return addDays(date, amount);
  }
}
