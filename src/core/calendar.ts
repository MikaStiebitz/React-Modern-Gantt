import type { DateInput } from "../types/core";
import { DAY_MS, toDate, wallTime } from "./dates";

/** A day off, or several when `endDate` is set. The last day is included. */
export interface Holiday {
  date: DateInput;
  endDate?: DateInput;
  name?: string;
}

/** Which days count as working days. */
export interface CalendarOptions {
  /** Days of the week, 0 = Sunday. Default: Monday to Friday */
  workingDays?: readonly number[];
  holidays?: readonly (DateInput | Holiday)[];
  /** Days that are worked although they would be free. */
  extraWorkingDays?: readonly DateInput[];
}

/**
 * Counts in working days instead of days.
 *
 * All methods work with the time on the clock, so a change to daylight saving
 * time never adds or removes an hour.
 */
export interface WorkCalendar {
  isWorkingDay: (date: Date) => boolean;
  /** The name of the holiday on this day, `""` for one without a name. */
  getHoliday: (date: Date) => string | null;
  /** Milliseconds of working days between two dates. Negative when reversed. */
  workBetween: (from: Date, to: Date) => number;
  /** The date after this many milliseconds of working days. */
  addWork: (date: Date, ms: number) => Date;
  /** The same date, or the beginning of the next working day. */
  nextWorkingTime: (date: Date) => Date;
  /**
   * Moves a date that falls on a free day to a working day and keeps its time.
   * An `"end"` at midnight belongs to the day before.
   */
  alignToWork: (
    date: Date,
    edge: "start" | "end",
    direction?: "nearest" | "forward" | "backward",
  ) => Date;
}

const WEEKDAYS = [1, 2, 3, 4, 5];
/** Gives up here, so that a calendar without working days cannot hang. */
const MAX_DAYS = 200_000;

/** Days since 1970 on the wall clock. */
const dayOf = (wall: number) => Math.floor(wall / DAY_MS);

/** The inverse of `wallTime`. */
function fromWall(wall: number): Date {
  const utc = new Date(wall);
  const date = new Date(
    utc.getUTCFullYear(),
    utc.getUTCMonth(),
    utc.getUTCDate(),
    utc.getUTCHours(),
    utc.getUTCMinutes(),
    utc.getUTCSeconds(),
    utc.getUTCMilliseconds(),
  );
  // The constructor reads the years 0 to 99 as 1900 to 1999.
  date.setFullYear(utc.getUTCFullYear());
  return date;
}

const isHoliday = (value: DateInput | Holiday): value is Holiday =>
  typeof value === "object" && !(value instanceof Date);

export function createWorkCalendar(
  options: CalendarOptions = {},
): WorkCalendar {
  const weekdays = new Set(options.workingDays ?? WEEKDAYS);
  // Without any working day nothing could ever be scheduled.
  if (![0, 1, 2, 3, 4, 5, 6].some((day) => weekdays.has(day))) {
    WEEKDAYS.forEach((day) => weekdays.add(day));
  }

  const holidays = new Map<number, string>();
  options.holidays?.forEach((entry) => {
    const holiday = isHoliday(entry) ? entry : { date: entry };
    const from = toDate(holiday.date);
    if (!from) return;
    const to = toDate(holiday.endDate) ?? from;
    const last = Math.min(dayOf(wallTime(to)), dayOf(wallTime(from)) + 3660);
    for (let day = dayOf(wallTime(from)); day <= last; day++) {
      holidays.set(day, holiday.name ?? "");
    }
  });
  const extra = new Set<number>();
  options.extraWorkingDays?.forEach((entry) => {
    const date = toDate(entry);
    if (date) extra.add(dayOf(wallTime(date)));
  });

  const works = (day: number): boolean =>
    extra.has(day) ||
    // 1 January 1970 was a Thursday.
    (!holidays.has(day) && weekdays.has((((day + 4) % 7) + 7) % 7));

  /** The closest working day in one direction, starting at `day` itself. */
  const findDay = (day: number, step: 1 | -1): number => {
    for (let i = 0; i < MAX_DAYS; i++) {
      if (works(day + i * step)) return day + i * step;
    }
    return day;
  };

  const workBetween = (from: Date, to: Date): number => {
    if (to < from) return -workBetween(to, from);
    const start = wallTime(from);
    const end = wallTime(to);
    let total = 0;
    for (let day = dayOf(start); day * DAY_MS < end; day++) {
      if (!works(day)) continue;
      total +=
        Math.min(end, (day + 1) * DAY_MS) - Math.max(start, day * DAY_MS);
    }
    return total;
  };

  const addWork = (date: Date, ms: number): Date => {
    if (ms === 0) return date;
    let wall = wallTime(date);
    let left = Math.abs(ms);
    if (ms > 0) {
      for (let i = 0; i < MAX_DAYS; i++) {
        const day = findDay(dayOf(wall), 1);
        wall = Math.max(wall, day * DAY_MS);
        const free = (day + 1) * DAY_MS - wall;
        if (left <= free) return fromWall(wall + left);
        left -= free;
        wall = (day + 1) * DAY_MS;
      }
      return date;
    }
    for (let i = 0; i < MAX_DAYS; i++) {
      // The instant right before midnight belongs to the day before.
      const day = findDay(dayOf(wall - 1), -1);
      wall = Math.min(wall, (day + 1) * DAY_MS);
      const free = wall - day * DAY_MS;
      if (left <= free) return fromWall(wall - left);
      left -= free;
      wall = day * DAY_MS;
    }
    return date;
  };

  return {
    isWorkingDay: (date) => works(dayOf(wallTime(date))),
    getHoliday: (date) => holidays.get(dayOf(wallTime(date))) ?? null,
    workBetween,
    addWork,
    nextWorkingTime: (date) => {
      const day = dayOf(wallTime(date));
      const next = findDay(day, 1);
      return next === day ? date : fromWall(next * DAY_MS);
    },
    alignToWork: (date, edge, direction = "nearest") => {
      const wall = wallTime(date);
      const day = dayOf(edge === "end" ? wall - 1 : wall);
      if (works(day)) return date;
      const after = findDay(day, 1);
      const before = findDay(day, -1);
      const isForward =
        direction === "nearest"
          ? after - day < day - before
          : direction === "forward";
      return fromWall(wall + ((isForward ? after : before) - day) * DAY_MS);
    },
  };
}

/** Monday to Friday, without holidays. */
export const STANDARD_CALENDAR = createWorkCalendar();
