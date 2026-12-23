import { format, isSameDay, type Locale } from "date-fns";
import { DAY_MS, wallTime } from "../core/dates";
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
    case ViewMode.MINUTE:
      return format(date, "HH:mm", { locale });
    case ViewMode.HOUR:
      return format(date, "HH:00", { locale });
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

/** Label of the upper header row. */
/** Text of an upper header cell. Narrow cells get a shorter one. */
export function formatBand(
  date: Date,
  viewMode: ViewMode,
  locale?: Locale,
  width = Infinity,
): string {
  switch (viewMode) {
    case ViewMode.MINUTE:
      return format(date, "EEE d MMM, HH:00", { locale });
    case ViewMode.HOUR:
      return format(date, "EEEE d MMM", { locale });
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

/** Groups neighbouring units that share an hour, day, month or year. */
export function getBands(units: TimeUnit[], viewMode: ViewMode): HeaderBand[] {
  if (!hasBands(viewMode)) return [];
  const pattern =
    viewMode === ViewMode.MINUTE
      ? "yyyy-MM-dd-HH"
      : viewMode === ViewMode.HOUR
        ? "yyyy-MM-dd"
        : viewMode === ViewMode.DAY || viewMode === ViewMode.WEEK
          ? "yyyy-MM"
          : "yyyy";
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

const isClockTime = (date: Date) => {
  // 23:59:59.999 is how older versions stored "end of the day".
  const minutes = date.getHours() * 60 + date.getMinutes();
  return minutes !== 0 && minutes !== 23 * 60 + 59;
};

/** Whether a task starts or ends within a day. */
export const hasTime = (task: Task) =>
  isClockTime(task.startDate) || isClockTime(task.endDate);

export function formatTaskDate(date: Date, task: Task, locale?: Locale) {
  return format(
    date,
    hasTime(task) ? "EEE d MMM yyyy, HH:mm" : "EEE d MMM yyyy",
    {
      locale,
    },
  );
}

/** The real length of a task, such as "3 days" or "2 h 30 min". */
export function formatTaskDuration(task: Task, mode?: EndDateMode): string {
  const { start, end } = getTaskSpan(task, mode);
  const days = (wallTime(end) - wallTime(start)) / DAY_MS;
  if (days >= 1) {
    const rounded = Math.round(days * 10) / 10;
    return `${rounded} ${rounded === 1 ? "day" : "days"}`;
  }
  const minutes = Math.round((end.getTime() - start.getTime()) / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** One sentence that describes a task to screen readers. */
export function describeTask(task: Task, locale?: Locale): string {
  const start = formatTaskDate(task.startDate, task, locale);
  const when =
    task.milestone || isSameDay(task.startDate, task.endDate)
      ? start
      : `${start} to ${formatTaskDate(task.endDate, task, locale)}`;
  const progress =
    typeof task.percent === "number" ? `, ${task.percent}% complete` : "";
  return `${task.milestone ? "Milestone: " : ""}${task.name}, ${when}${progress}`;
}
