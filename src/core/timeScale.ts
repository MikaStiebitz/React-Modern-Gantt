import {
  addDays,
  addHours,
  addMinutes,
  addMonths,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  startOfDay,
  startOfHour,
  startOfMinute,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { ViewMode } from "../types/enums";
import { HOUR_MS, MINUTE_MS, SECOND_MS } from "./dates";

export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface TimeScaleOptions {
  viewMode: ViewMode;
  /** First visible instant. Rounded down to the start of its unit. */
  start: Date;
  /** Last visible instant. Rounded up to the end of its unit. */
  end: Date;
  /** Width of one unit in pixels. */
  unitWidth: number;
  /** Minutes per column in the minute view. */
  minuteStep?: number;
  /** Seconds per column in the second view. */
  secondStep?: number;
  weekStartsOn?: WeekStart;
}

export interface TimeUnit {
  /** Position relative to the start of the scale. Negative before it. */
  index: number;
  start: Date;
  /** Exclusive end, which is the start of the next unit. */
  end: Date;
  x: number;
  width: number;
}

/**
 * The one coordinate system of the chart.
 *
 * Header cells, grid lines, task bars, the today marker, dependency links,
 * scrolling and dragging all convert between time and pixels here, so they
 * cannot disagree. Columns are calendar units (a month is a month, however many
 * days it has) and time is interpolated inside the column it falls in.
 *
 * `dateToX` and `xToDate` are inverse functions and are defined for every date,
 * not only for those between `start` and `end`.
 */
export interface TimeScale {
  readonly viewMode: ViewMode;
  readonly start: Date;
  readonly end: Date;
  readonly unitWidth: number;
  readonly unitCount: number;
  readonly width: number;
  readonly minuteStep: number;
  readonly secondStep: number;
  readonly weekStartsOn: WeekStart;
  dateToX(date: Date): number;
  xToDate(x: number): Date;
  unitAt(index: number): TimeUnit;
  /** Units that intersect the pixel range, clamped to the scale. */
  unitsBetween(fromX: number, toX: number): TimeUnit[];
}

/** Rounds a date down to the start of the unit that contains it. */
export function startOfUnit(
  date: Date,
  viewMode: ViewMode,
  minuteStep = 5,
  weekStartsOn: WeekStart = 1,
  secondStep = 5,
): Date {
  switch (viewMode) {
    case ViewMode.SECOND: {
      const minute = startOfMinute(date);
      const step = secondStep * SECOND_MS;
      const offset = date.getTime() - minute.getTime();
      return new Date(minute.getTime() + Math.floor(offset / step) * step);
    }
    case ViewMode.MINUTE: {
      const hour = startOfHour(date);
      const step = minuteStep * MINUTE_MS;
      const offset = date.getTime() - hour.getTime();
      return new Date(hour.getTime() + Math.floor(offset / step) * step);
    }
    case ViewMode.HOUR:
      return startOfHour(date);
    case ViewMode.DAY:
      return startOfDay(date);
    case ViewMode.WEEK:
      return startOfWeek(date, { weekStartsOn });
    case ViewMode.QUARTER:
      return startOfQuarter(date);
    case ViewMode.YEAR:
      return startOfYear(date);
    default:
      return startOfMonth(date);
  }
}

/** Moves a date by a number of view units, using calendar arithmetic. */
export function addUnits(
  date: Date,
  amount: number,
  viewMode: ViewMode,
  minuteStep = 5,
  secondStep = 5,
): Date {
  switch (viewMode) {
    case ViewMode.SECOND:
      return new Date(date.getTime() + amount * secondStep * SECOND_MS);
    case ViewMode.MINUTE:
      return addMinutes(date, amount * minuteStep);
    case ViewMode.HOUR:
      return addHours(date, amount);
    case ViewMode.DAY:
      return addDays(date, amount);
    case ViewMode.WEEK:
      return addDays(date, amount * 7);
    case ViewMode.QUARTER:
      return addMonths(date, amount * 3);
    case ViewMode.YEAR:
      return addMonths(date, amount * 12);
    default:
      return addMonths(date, amount);
  }
}

export function createTimeScale(options: TimeScaleOptions): TimeScale {
  const { viewMode, weekStartsOn = 1 } = options;
  const unitWidth = Math.max(1, options.unitWidth);
  // Steps that do not divide an hour would produce uneven columns.
  const clampStep = (step = 5) => Math.min(60, Math.max(1, Math.round(step)));
  const minuteStep = clampStep(options.minuteStep);
  const secondStep = clampStep(options.secondStep);

  const start = startOfUnit(
    options.start,
    viewMode,
    minuteStep,
    weekStartsOn,
    secondStep,
  );
  const boundary = (index: number) =>
    addUnits(start, index, viewMode, minuteStep, secondStep);

  const indexOf = (date: Date): number => {
    let index: number;
    switch (viewMode) {
      case ViewMode.SECOND:
        index = Math.floor(
          (date.getTime() - start.getTime()) / (secondStep * SECOND_MS),
        );
        break;
      case ViewMode.MINUTE:
        index = Math.floor(
          (date.getTime() - start.getTime()) / (minuteStep * MINUTE_MS),
        );
        break;
      case ViewMode.HOUR:
        index = Math.floor((date.getTime() - start.getTime()) / HOUR_MS);
        break;
      case ViewMode.DAY:
        index = differenceInCalendarDays(date, start);
        break;
      case ViewMode.WEEK:
        index = Math.floor(differenceInCalendarDays(date, start) / 7);
        break;
      case ViewMode.QUARTER:
        index = Math.floor(differenceInCalendarMonths(date, start) / 3);
        break;
      case ViewMode.YEAR:
        index = date.getFullYear() - start.getFullYear();
        break;
      default:
        index = differenceInCalendarMonths(date, start);
    }
    return index;
  };

  const dateToX = (date: Date): number => {
    const index = indexOf(date);
    const from = boundary(index).getTime();
    const to = boundary(index + 1).getTime();
    return (index + (date.getTime() - from) / (to - from)) * unitWidth;
  };

  const xToDate = (x: number): Date => {
    const position = x / unitWidth;
    const index = Math.floor(position);
    const from = boundary(index).getTime();
    const to = boundary(index + 1).getTime();
    return new Date(Math.round(from + (position - index) * (to - from)));
  };

  const lastInstant = Math.max(options.end.getTime(), start.getTime());
  const unitCount = Math.max(
    1,
    Math.ceil(dateToX(new Date(lastInstant)) / unitWidth - 1e-9),
  );

  const unitAt = (index: number): TimeUnit => ({
    index,
    start: boundary(index),
    end: boundary(index + 1),
    x: index * unitWidth,
    width: unitWidth,
  });

  return {
    viewMode,
    start,
    end: boundary(unitCount),
    unitWidth,
    unitCount,
    width: unitCount * unitWidth,
    minuteStep,
    secondStep,
    weekStartsOn,
    dateToX,
    xToDate,
    unitAt,
    unitsBetween(fromX, toX) {
      const first = Math.max(0, Math.floor(fromX / unitWidth));
      const last = Math.min(unitCount, Math.ceil(toX / unitWidth));
      const units: TimeUnit[] = [];
      for (let index = first; index < last; index++) units.push(unitAt(index));
      return units;
    },
  };
}
