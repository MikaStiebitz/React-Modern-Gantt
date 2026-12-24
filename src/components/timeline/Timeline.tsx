import React, { useMemo } from "react";
import { addUnits, type TimeUnit } from "../../core/timeScale";
import { ViewMode, type TimelineProps } from "../../types";
import { hasBands, resolveLocale } from "../../utils/format";
import TimelineHeader from "./TimelineHeader";

/** Standalone timeline header for a list of consecutive time units. */
const Timeline: React.FC<TimelineProps> = ({
  months,
  currentMonthIndex,
  locale,
  className = "",
  viewMode = ViewMode.MONTH,
  unitWidth = 150,
  showTimelineHeader = true,
}) => {
  const units = useMemo(
    () =>
      months.map((start, index): TimeUnit => ({
        index,
        start,
        end: months[index + 1] ?? addUnits(start, 1, viewMode),
        x: index * unitWidth,
        width: unitWidth,
      })),
    [months, viewMode, unitWidth],
  );

  return (
    <TimelineHeader
      units={units}
      width={units.length * unitWidth}
      unitWidth={unitWidth}
      viewMode={viewMode}
      currentIndex={currentMonthIndex}
      options={{ locale: resolveLocale(locale) }}
      showBands={showTimelineHeader && hasBands(viewMode)}
      className={className}
    />
  );
};

export default Timeline;
