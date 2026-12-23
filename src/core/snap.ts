import { addDays, addMinutes, addMonths } from "date-fns";
import { ViewMode } from "../types/enums";
import { DAY_MS, MINUTE_MS, wallTime } from "./dates";

export interface SnapStep {
  unit: "minute" | "hour" | "day" | "week" | "month";
  step: number;
}

/** `"auto"` follows the view mode, `"none"` allows any instant. */
export type SnapOption = "auto" | "none" | SnapStep;

const NO_SNAP: SnapStep = { unit: "minute", step: 1 / MINUTE_MS };

export function resolveSnap(
  option: SnapOption | undefined,
  viewMode: ViewMode,
  minuteStep = 5,
  timeStep?: number,
): SnapStep {
  if (option === "none") return NO_SNAP;
  if (option && option !== "auto") {
    return option.step > 0 ? option : { ...option, step: 1 };
  }
  if (timeStep && timeStep > 0) return { unit: "minute", step: timeStep };

  switch (viewMode) {
    case ViewMode.MINUTE:
      return { unit: "minute", step: minuteStep };
    case ViewMode.HOUR:
      return { unit: "minute", step: 15 };
    default:
      return { unit: "day", step: 1 };
  }
}

const monthPosition = (date: Date): number => {
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const day = date.getDate() - 1 + date.getHours() / 24;
  return date.getFullYear() * 12 + date.getMonth() + day / days;
};

/** How many snap steps lie between two dates, rounded to the nearest step. */
export function countSteps(from: Date, to: Date, snap: SnapStep): number {
  let steps: number;
  switch (snap.unit) {
    case "minute":
    case "hour": {
      const size = snap.step * (snap.unit === "hour" ? 60 : 1) * MINUTE_MS;
      steps = (to.getTime() - from.getTime()) / size;
      break;
    }
    case "month":
      steps = (monthPosition(to) - monthPosition(from)) / snap.step;
      break;
    default: {
      const days = snap.step * (snap.unit === "week" ? 7 : 1);
      steps = (wallTime(to) - wallTime(from)) / (days * DAY_MS);
    }
  }
  // `+ 0` turns -0 into 0.
  return Math.round(steps) + 0;
}

/** Moves a date by whole snap steps and keeps its time of day. */
export function addSteps(date: Date, steps: number, snap: SnapStep): Date {
  const amount = steps * snap.step;
  switch (snap.unit) {
    case "minute":
      return snap === NO_SNAP
        ? new Date(date.getTime() + steps)
        : addMinutes(date, amount);
    case "hour":
      return addMinutes(date, amount * 60);
    case "week":
      return addDays(date, amount * 7);
    case "month":
      return addMonths(date, amount);
    default:
      return addDays(date, amount);
  }
}
