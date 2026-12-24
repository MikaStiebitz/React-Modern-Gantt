import React, { useMemo } from "react";
import { format } from "date-fns";
import type { TimeUnit } from "../../core/timeScale";
import { ViewMode } from "../../types/enums";
import {
  createLabelFilter,
  formatBand,
  formatUnit,
  getBands,
  isTimeView,
  type FormatOptions,
} from "../../utils/format";

interface TimelineHeaderProps {
  units: TimeUnit[];
  /** Width of the whole timeline, including units that are not rendered. */
  width: number;
  unitWidth: number;
  viewMode: ViewMode;
  /** Unit that contains today, or -1. */
  currentIndex: number;
  /** How dates are written. */
  options: FormatOptions;
  showBands: boolean;
  /** Marks the time that a dragged task covers. */
  highlight?: { x: number; width: number } | null;
  className?: string;
}

/** Header rows of the timeline. Only the units it is given are rendered. */
const TimelineHeader: React.FC<TimelineHeaderProps> = ({
  units,
  width,
  unitWidth,
  viewMode,
  currentIndex,
  options,
  showBands,
  highlight,
  className = "",
}) => {
  const bands = useMemo(
    () => (showBands ? getBands(units, viewMode) : []),
    [showBands, units, viewMode],
  );
  const { locale, dateFormats, calendar } = options;
  const isOwnFormat = Boolean(
    dateFormats?.columns?.[viewMode as `${ViewMode}`] ??
    (isTimeView(viewMode) &&
      (viewMode === ViewMode.SECOND
        ? dateFormats?.timeWithSeconds
        : dateFormats?.time)),
  );
  const first = units[0];
  const hasLabel = createLabelFilter(
    viewMode,
    unitWidth,
    first ? (first.end.getTime() - first.start.getTime()) / 1000 : 1,
    // Digits are about 7px wide, and labels need some space between them.
    isOwnFormat && first
      ? formatUnit(first.start, viewMode, options).length * 7 + 6
      : undefined,
  );
  const describeUnit = (date: Date) => {
    const day = format(date, "PPP", { locale });
    const isDay = viewMode === ViewMode.DAY || isTimeView(viewMode);
    return [
      day,
      isTimeView(viewMode) && label(date),
      isDay && calendar?.getHoliday(date),
    ]
      .filter(Boolean)
      .join(", ");
  };
  const label = (date: Date) => {
    const text = formatUnit(date, viewMode, options);
    const needsYear =
      !isOwnFormat &&
      !showBands &&
      (viewMode === ViewMode.MONTH || viewMode === ViewMode.QUARTER);
    return needsYear ? `${text} ${date.getFullYear()}` : text;
  };

  return (
    <div
      className={`rmg-timeline ${className}`}
      style={
        {
          width: `${width}px`,
          "--gantt-unit-width": `${unitWidth}px`,
        } as React.CSSProperties
      }
      data-rmg-component="timeline"
      data-view-mode={viewMode}
    >
      {bands.length > 0 && (
        <div
          className="rmg-timeline-header-higher"
          data-rmg-component="timeline-header-higher"
        >
          {bands.map((band) => (
            <div
              key={band.key}
              className="rmg-timeline-unit"
              style={{ left: `${band.x}px`, width: `${band.width}px` }}
              data-rmg-component="timeline-unit-higher"
            >
              <span className="rmg-timeline-band-label">
                {formatBand(band.start, viewMode, options, band.width)}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="rmg-timeline-header" data-rmg-component="timeline-header">
        {highlight && (
          <div
            className="rmg-timeline-highlight"
            style={{
              left: `${highlight.x}px`,
              width: `${highlight.width}px`,
            }}
          />
        )}
        {units.map((unit) => (
          <div
            key={unit.start.getTime()}
            className={`rmg-timeline-unit ${
              unit.index === currentIndex ? "rmg-timeline-unit-current" : ""
            }`}
            style={{ left: `${unit.x}px`, width: `${unit.width}px` }}
            title={describeUnit(unit.start)}
            data-timeunit={unit.start.toISOString()}
            data-rmg-component="timeline-unit"
          >
            {hasLabel(unit.start) && (
              <>
                {viewMode === ViewMode.DAY &&
                  unitWidth >= 34 &&
                  !isOwnFormat && (
                    <span className="rmg-timeline-weekday">
                      {format(unit.start, "EEEEE", { locale })}
                    </span>
                  )}
                <span className="rmg-timeline-unit-label">
                  {label(unit.start)}
                </span>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default React.memo(TimelineHeader);
