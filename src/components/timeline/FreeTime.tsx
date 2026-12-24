import React, { useMemo } from "react";
import { isWeekend } from "date-fns";
import type { WorkCalendar } from "../../core/calendar";
import type { DateLimits } from "../../core/limits";
import {
  createTimeScale,
  type TimeScale,
  type TimeUnit,
} from "../../core/timeScale";
import { ViewMode } from "../../types";

interface FreeTimeProps {
  scale: TimeScale;
  /** The rendered part of the timeline. */
  units: TimeUnit[];
  viewMode: ViewMode;
  /** Shades free days. */
  showDays: boolean;
  /** Without a calendar, Saturday and Sunday are free. */
  calendar: WorkCalendar | null;
  /** Shades the time before and after these limits. */
  limits: DateLimits;
}

/** Shaded time in which nothing can or should be planned. */
const FreeTime: React.FC<FreeTimeProps> = ({
  scale,
  units,
  viewMode,
  showDays,
  calendar,
  limits,
}) => {
  const days = useMemo(() => {
    const isFree = (date: Date) =>
      calendar ? !calendar.isWorkingDay(date) : isWeekend(date);
    if (!showDays || units.length === 0) return [];
    if (viewMode === ViewMode.DAY) {
      return units
        .filter((unit) => isFree(unit.start))
        .map(({ x, width }) => ({ x, width }));
    }
    if (viewMode !== ViewMode.HOUR && viewMode !== ViewMode.WEEK) return [];
    const list = createTimeScale({
      viewMode: ViewMode.DAY,
      start: units[0].start,
      end: units[units.length - 1].end,
      unitWidth: 1,
    });
    return list
      .unitsBetween(0, list.width)
      .filter((day) => isFree(day.start))
      .map((day) => {
        const x = scale.dateToX(day.start);
        return { x, width: scale.dateToX(day.end) - x };
      });
  }, [showDays, calendar, viewMode, units, scale]);

  const from = limits.start ? scale.dateToX(limits.start) : 0;
  const to = limits.end ? scale.dateToX(limits.end) : scale.width;
  const outside = [
    { x: 0, width: Math.min(from, scale.width) },
    { x: Math.max(0, to), width: scale.width - Math.max(0, to) },
  ].filter(({ width }) => width > 0);

  return (
    <>
      {days.map(({ x, width }) => (
        <div
          key={x}
          className="rmg-weekend"
          style={{ left: `${x}px`, width: `${width}px` }}
        />
      ))}
      {outside.map(({ x, width }) => (
        <div
          key={`outside-${x}`}
          className="rmg-outside"
          style={{ left: `${x}px`, width: `${width}px` }}
        />
      ))}
    </>
  );
};

export default React.memo(FreeTime);
