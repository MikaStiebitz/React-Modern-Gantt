import React, { useMemo } from "react";
import { format, type Locale } from "date-fns";
import type { TimeUnit } from "../../core/timeScale";
import { ViewMode } from "../../types/enums";
import { formatBand, formatUnit, getBands } from "../../utils/format";

interface TimelineHeaderProps {
  units: TimeUnit[];
  /** Width of the whole timeline, including units that are not rendered. */
  width: number;
  unitWidth: number;
  viewMode: ViewMode;
  /** Unit that contains today, or -1. */
  currentIndex: number;
  locale?: Locale;
  showBands: boolean;
  className?: string;
}

/** Leaves out labels that would run into each other when zoomed out. */
function getLabelInterval(viewMode: ViewMode, unitWidth: number): number {
  const needed: Record<ViewMode, number> = {
    [ViewMode.MINUTE]: 38,
    [ViewMode.HOUR]: 38,
    [ViewMode.DAY]: 20,
    [ViewMode.WEEK]: 32,
    [ViewMode.MONTH]: 32,
    [ViewMode.QUARTER]: 26,
    [ViewMode.YEAR]: 36,
  };
  return Math.max(1, Math.ceil(needed[viewMode] / unitWidth));
}

/** Header rows of the timeline. Only the units it is given are rendered. */
const TimelineHeader: React.FC<TimelineHeaderProps> = ({
  units,
  width,
  unitWidth,
  viewMode,
  currentIndex,
  locale,
  showBands,
  className = "",
}) => {
  const bands = useMemo(
    () => (showBands ? getBands(units, viewMode) : []),
    [showBands, units, viewMode],
  );
  const interval = getLabelInterval(viewMode, unitWidth);
  const label = (date: Date) => {
    const text = formatUnit(date, viewMode, locale);
    const needsYear =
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
                {formatBand(band.start, viewMode, locale, band.width)}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="rmg-timeline-header" data-rmg-component="timeline-header">
        {units.map((unit) => (
          <div
            key={unit.start.getTime()}
            className={`rmg-timeline-unit ${
              unit.index === currentIndex ? "rmg-timeline-unit-current" : ""
            }`}
            style={{ left: `${unit.x}px`, width: `${unit.width}px` }}
            title={format(unit.start, "PPP", { locale })}
            data-timeunit={unit.start.toISOString()}
            data-rmg-component="timeline-unit"
          >
            {unit.index % interval === 0 && (
              <>
                {viewMode === ViewMode.DAY && unitWidth >= 34 && (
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
