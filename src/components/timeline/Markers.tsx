import React from "react";
import { toDate } from "../../core/dates";
import type { TimeScale } from "../../core/timeScale";
import type { GanttMarker } from "../../types";
import { MarkerLine } from "./TodayMarker";

/** Lines and shaded ranges from the `markers` prop. */
const Markers: React.FC<{ markers: GanttMarker[]; scale: TimeScale }> = ({
  markers,
  scale,
}) => (
  <>
    {markers.map((marker, index) => {
      const from = toDate(marker.date);
      if (!from) return null;
      const to = marker.endDate ? toDate(marker.endDate) : null;
      const x = scale.dateToX(from);
      const style = marker.color
        ? ({ "--rmg-marker-color": marker.color } as React.CSSProperties)
        : undefined;
      return to ? (
        <div
          key={marker.id ?? index}
          className="rmg-marker-range"
          style={{
            ...style,
            left: `${x}px`,
            width: `${scale.dateToX(to) - x}px`,
          }}
        >
          {marker.label && (
            <span className="rmg-marker-range-label">{marker.label}</span>
          )}
        </div>
      ) : (
        <MarkerLine
          key={marker.id ?? index}
          x={x}
          label={marker.label}
          className="rmg-today-marker rmg-marker"
          style={style}
        />
      );
    })}
  </>
);

export default React.memo(Markers);
