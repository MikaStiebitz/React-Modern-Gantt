import type { DateInput } from "../types/core";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export const SECOND_MS = 1_000;
export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

/**
 * Turns any supported date input into a `Date`.
 *
 * Date-only strings (`"2026-03-01"`) are read as *local* midnight. The built-in
 * parser reads them as UTC, which shifts tasks by a day west of Greenwich.
 * Returns `null` when the input is not a real date.
 */
export function toDate(input: DateInput | null | undefined): Date | null {
  if (input == null) return null;

  if (typeof input === "string") {
    const match = DATE_ONLY.exec(input.trim());
    if (match) {
      const [year, month, day] = [+match[1], +match[2], +match[3]];
      const date = new Date(year, month - 1, day);
      // Reject overflow such as 2026-02-31 instead of silently moving it.
      return date.getMonth() === month - 1 && date.getDate() === day
        ? date
        : null;
    }
  }

  const date = new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Wall-clock milliseconds: differences are not distorted by DST changes. */
export function wallTime(date: Date): number {
  return date.getTime() - date.getTimezoneOffset() * MINUTE_MS;
}

export function isMidnight(date: Date): boolean {
  return (
    date.getHours() === 0 &&
    date.getMinutes() === 0 &&
    date.getSeconds() === 0 &&
    date.getMilliseconds() === 0
  );
}
