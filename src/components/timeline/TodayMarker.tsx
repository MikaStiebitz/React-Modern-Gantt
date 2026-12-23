import React from "react";
import { createTimeScale } from "../../core/timeScale";
import { ViewMode, type TodayMarkerProps } from "../../types";

interface MarkerLineProps {
  x: number;
  label?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  testId?: string;
}

/** A vertical line across the grid with a label that sticks to the top. */
export const MarkerLine: React.FC<MarkerLineProps> = ({
  x,
  label,
  className = "",
  style,
  testId,
}) => (
  <div
    className={className}
    style={{ ...style, left: `${x}px` }}
    data-testid={testId}
    data-rmg-component={testId}
  >
    {label && (
      <div
        className="rmg-today-marker-label"
        data-rmg-component="today-marker-label"
      >
        {label}
      </div>
    )}
  </div>
);

/** Standalone "today" line for a unit index. The chart places its own. */
const TodayMarker: React.FC<TodayMarkerProps> = ({
  currentMonthIndex,
  height,
  label = "Today",
  dayOfMonth,
  className = "",
  markerClass = "",
  viewMode = ViewMode.MONTH,
  unitWidth = 150,
}) => {
  if (currentMonthIndex < 0) return null;

  const today = new Date();
  if (dayOfMonth) today.setDate(dayOfMonth);
  const unit = createTimeScale({
    viewMode,
    start: today,
    end: today,
    unitWidth,
  });
  return (
    <MarkerLine
      x={currentMonthIndex * unitWidth + unit.dateToX(today)}
      label={label}
      className={`rmg-today-marker ${className} ${markerClass}`}
      style={{ height: `${Math.max(100, height)}px` }}
      testId="today-marker"
    />
  );
};

export default TodayMarker;
