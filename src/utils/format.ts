import { addDays, format, getDaysInMonth, type Locale } from "date-fns";
import { DAY_MS, isMidnight, wallTime } from "../core/dates";
import { getTaskSpan, type EndDateMode } from "../core/normalize";
import type { TimeUnit } from "../core/timeScale";
import type { Task } from "../types/core";
import { ViewMode } from "../types/enums";

/** date-fns needs a locale object. Plain strings only select English. */
export function resolveLocale(locale?: string | Locale): Locale | undefined {
  return typeof locale === "object" ? locale : undefined;
}

export function formatUnit(
  date: Date,
  viewMode: ViewMode,
  locale?: Locale,
): string {
  switch (viewMode) {
    case ViewMode.SECOND:
      return format(date, "HH:mm:ss", { locale });
    case ViewMode.MINUTE:
    case ViewMode.HOUR:
      return format(date, "HH:mm", { locale });
    case ViewMode.DAY:
      return format(date, "d", { locale });
    case ViewMode.WEEK:
      return `W${format(date, "I", { locale })}`;
    case ViewMode.QUARTER:
      return `Q${Math.floor(date.getMonth() / 3) + 1}`;
    case ViewMode.YEAR:
      return format(date, "yyyy", { locale });
    default:
      return format(date, "MMM", { locale });
  }
}

/** Text of an upper header cell. Narrow cells get a shorter one. */
export function formatBand(
  date: Date,
  viewMode: ViewMode,
  locale?: Locale,
  width = Infinity,
): string {
  switch (viewMode) {
    case ViewMode.SECOND:
    case ViewMode.MINUTE:
      return format(date, width < 130 ? "HH:mm" : "EEE d MMM, HH:mm", {
        locale,
      });
    case ViewMode.HOUR:
      return format(date, width < 130 ? "EEE d" : "EEEE d MMM", { locale });
    case ViewMode.DAY:
    case ViewMode.WEEK:
      return format(
        date,
        width < 64 ? "MMM" : width < 120 ? "MMM yyyy" : "MMMM yyyy",
        { locale },
      );
    default:
      return format(date, "yyyy", { locale });
  }
}

export interface HeaderBand {
  key: string;
  start: Date;
  x: number;
  width: number;
}

/** Does this view have an upper header row? A year view has nothing above it. */
export function hasBands(viewMode: ViewMode): boolean {
  return viewMode !== ViewMode.YEAR;
}

const BAND_PATTERNS: Partial<Record<ViewMode, string>> = {
  [ViewMode.SECOND]: "yyyy-MM-dd-HH-mm",
  [ViewMode.MINUTE]: "yyyy-MM-dd-HH",
  [ViewMode.HOUR]: "yyyy-MM-dd",
  [ViewMode.DAY]: "yyyy-MM",
  [ViewMode.WEEK]: "yyyy-MM",
};

/** Groups neighbouring units that share an hour, day, month or year. */
export function getBands(units: TimeUnit[], viewMode: ViewMode): HeaderBand[] {
  if (!hasBands(viewMode)) return [];
  const pattern = BAND_PATTERNS[viewMode] ?? "yyyy";
  const bands: HeaderBand[] = [];
  units.forEach((unit) => {
    // A week belongs to the month its Thursday is in, as in ISO 8601.
    const start =
      viewMode === ViewMode.WEEK
        ? new Date((unit.start.getTime() + unit.end.getTime()) / 2)
        : unit.start;
    const key = format(start, pattern);
    const last = bands[bands.length - 1];
    if (last?.key === key) last.width += unit.width;
    else bands.push({ key, start, x: unit.x, width: unit.width });
  });
  return bands;
}

/** Views whose columns are parts of a day. */
export const isTimeView = (viewMode?: ViewMode) =>
  viewMode === ViewMode.SECOND ||
  viewMode === ViewMode.MINUTE ||
  viewMode === ViewMode.HOUR;

/** Width a label needs, so that it does not run into the next one. */
const LABEL_WIDTH: Record<ViewMode, number> = {
  [ViewMode.SECOND]: 60,
  [ViewMode.MINUTE]: 38,
  [ViewMode.HOUR]: 38,
  [ViewMode.DAY]: 20,
  [ViewMode.WEEK]: 32,
  [ViewMode.MONTH]: 32,
  [ViewMode.QUARTER]: 26,
  [ViewMode.YEAR]: 36,
};

/** Round distances between labels, in columns or in seconds. */
const INTERVALS: Partial<Record<ViewMode, number[]>> = {
  [ViewMode.DAY]: [1, 2, 4, 7, 14],
  [ViewMode.WEEK]: [1, 2, 4, 8],
  [ViewMode.MONTH]: [1, 2, 3, 6, 12],
  [ViewMode.QUARTER]: [1, 2, 4],
};
const SECONDS = [
  1, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10_800, 14_400,
  21_600, 43_200, 86_400,
];

/**
 * Leaves out labels when columns are narrow. What stays are round dates such
 * as 9:00, 9:15 and 9:30. It does not depend on where the timeline starts, so
 * labels stay where they are while people scroll.
 */
export function createLabelFilter(
  viewMode: ViewMode,
  unitWidth: number,
  /** Seconds per column, for the views below a day. */
  columnSeconds: number,
): (date: Date) => boolean {
  const columns = LABEL_WIDTH[viewMode] / unitWidth;
  if (columns <= 1) return () => true;

  if (isTimeView(viewMode)) {
    const needed = columns * columnSeconds;
    const interval =
      SECONDS.find((n) => n >= needed && n % columnSeconds === 0) ??
      SECONDS[SECONDS.length - 1];
    return (date) =>
      (date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds()) %
        interval ===
      0;
  }
  const n =
    INTERVALS[viewMode]?.find((candidate) => candidate >= columns) ??
    Math.ceil(columns);
  return (date) => {
    switch (viewMode) {
      case ViewMode.DAY:
        // The 1st always has a label, so the days before it need some room.
        return (
          (date.getDate() - 1) % n === 0 &&
          getDaysInMonth(date) - date.getDate() + 1 >= n
        );
      case ViewMode.WEEK:
        return Math.floor(wallTime(date) / DAY_MS / 7) % n === 0;
      case ViewMode.QUARTER:
        return (date.getMonth() / 3) % n === 0;
      case ViewMode.YEAR:
        return date.getFullYear() % n === 0;
      default:
        return date.getMonth() % n === 0;
    }
  };
}

export interface FormatOptions {
  endDateMode?: EndDateMode;
  viewMode?: ViewMode;
  locale?: Locale;
}

/** Some apps store 23:59 as the end of a day. */
const closesDay = (date: Date) =>
  date.getHours() === 23 && date.getMinutes() === 59;

/** The first and the last day of a task that is made of whole days. */
function getWholeDays(task: Task, mode?: EndDateMode) {
  const { start, end } = getTaskSpan(task, mode);
  if (!isMidnight(start)) return null;
  if (task.milestone) return { first: start, last: start };
  if (isMidnight(end)) {
    return { first: start, last: end > start ? addDays(end, -1) : start };
  }
  return closesDay(end) ? { first: start, last: end } : null;
}

const hasSeconds = (...dates: Date[]) =>
  dates.some((date) => date.getSeconds() !== 0);

/**
 * Start and end as text, exactly where the bar begins and stops.
 *
 * Whole days are given as days, including the last one. In the views below a
 * day, and for tasks with a time, both are instants on the axis.
 */
export function formatTaskSpan(
  task: Task,
  { endDateMode, viewMode, locale }: FormatOptions = {},
): { start: string; end: string } {
  const days = isTimeView(viewMode) ? null : getWholeDays(task, endDateMode);
  const span = getTaskSpan(task, endDateMode);
  const [from, to] = days ? [days.first, days.last] : [span.start, span.end];
  const time =
    viewMode === ViewMode.SECOND || hasSeconds(from, to) ? "HH:mm:ss" : "HH:mm";
  const pattern = days ? "EEE d MMM yyyy" : `EEE d MMM yyyy, ${time}`;
  return {
    start: format(from, pattern, { locale }),
    end: format(to, pattern, { locale }),
  };
}

/** Start and end for narrow columns: the time when both are on one day. */
export function formatTaskCells(
  task: Task,
  { endDateMode, locale }: FormatOptions = {},
): { start: string; end: string } {
  const days = getWholeDays(task, endDateMode);
  const span = getTaskSpan(task, endDateMode);
  const [from, to] = days ? [days.first, days.last] : [span.start, span.end];
  const isOneDay =
    !days &&
    wallTime(to) <= wallTime(addDays(from, 1)) &&
    (from.getDate() === to.getDate() || isMidnight(to));
  const pattern = !isOneDay
    ? "d MMM"
    : hasSeconds(from, to)
      ? "HH:mm:ss"
      : "HH:mm";
  return {
    start: format(from, pattern, { locale }),
    end: format(to, pattern, { locale }),
  };
}

/** The exact length of a task, such as "3 days" or "2 h 30 min". */
export function formatTaskDuration(task: Task, mode?: EndDateMode): string {
  const { start, end } = getTaskSpan(task, mode);
  // Days on the calendar first, then what is left on the clock.
  let days = Math.floor((wallTime(end) - wallTime(start)) / DAY_MS);
  if (!isMidnight(end) && isMidnight(start) && closesDay(end)) days += 1;
  let rest = end.getTime() - addDays(start, days).getTime();
  if (rest < 0 && !closesDay(end)) {
    days -= 1;
    rest = end.getTime() - addDays(start, days).getTime();
  }
  const seconds = Math.max(0, Math.round(rest / 1000));
  const parts = [
    days > 0 && `${days} ${days === 1 ? "day" : "days"}`,
    seconds >= 3600 && `${Math.floor(seconds / 3600)} h`,
    seconds % 3600 >= 60 && `${Math.floor((seconds % 3600) / 60)} min`,
    seconds % 60 > 0 && `${seconds % 60} s`,
  ].filter(Boolean);
  return parts.join(" ") || "0 min";
}

/** One sentence that describes a task to screen readers. */
export function describeTask(task: Task, options: FormatOptions = {}): string {
  const { start, end } = formatTaskSpan(task, options);
  const when = task.milestone || start === end ? start : `${start} to ${end}`;
  const progress =
    typeof task.percent === "number" ? `, ${task.percent}% complete` : "";
  return `${task.milestone ? "Milestone: " : ""}${task.name}, ${when}${progress}`;
}
