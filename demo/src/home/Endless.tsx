import { addDays, addYears, format } from "date-fns";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  GanttChart,
  type GanttChartRef,
  type TaskGroup,
} from "react-modern-gantt";
import { usePhone } from "../lib/media";
import { monday } from "./plan";

const release = (index: number): TaskGroup["tasks"][number] => ({
  id: `release-${index}`,
  name: `Release ${index + 27}`,
  startDate: addDays(monday, index * 28),
  endDate: addDays(monday, index * 28 + 8),
});
const tasks: TaskGroup[] = [
  {
    id: "releases",
    name: "Releases",
    tasks: Array.from({ length: 53 }, (_, index) => release(index - 26)),
  },
  {
    id: "support",
    name: "Support",
    tasks: Array.from({ length: 53 }, (_, index) => ({
      ...release(index - 26),
      id: `support-${index}`,
      name: `Support ${index + 1}`,
      startDate: addDays(monday, (index - 26) * 28 + 9),
      endDate: addDays(monday, (index - 26) * 28 + 26),
      color: "#c9b8f2",
    })),
  },
];

/** The colours of this section, as an example for a theme of your own. */
const THEME = {
  bgColor: "#073a45",
  surfaceColor: "#0b4552",
  borderColor: "#1f6473",
  gridColor: "#124c59",
  mutedTextColor: "#a9d3d8",
  taskColor: "#9ae3e4",
  taskTextColor: "#06272e",
  markerColor: "#ffb27a",
};

/** Compares a visible bar with the column of its start date in the header. */
function measureOffset(chart: HTMLElement): number | null {
  const columns = new Map(
    [...chart.querySelectorAll<HTMLElement>("[data-timeunit]")].map(
      (column) => [column.dataset.timeunit, column],
    ),
  );
  for (const bar of chart.querySelectorAll<HTMLElement>(
    "[data-task-id^='release-']",
  )) {
    const index = Number(bar.dataset.taskId!.slice("release-".length));
    const column = columns.get(addDays(monday, index * 28).toISOString());
    if (column) {
      return Math.abs(
        bar.getBoundingClientRect().left - column.getBoundingClientRect().left,
      );
    }
  }
  return null;
}

export function Endless() {
  const isPhone = usePhone();
  const chart = useRef<GanttChartRef>(null);
  const [range, setRange] = useState<{ start: Date; end: Date } | null>(null);
  const [offset, setOffset] = useState(0);

  const measure = useCallback(() => {
    const element = chart.current?.getContainerElement();
    const next = element && measureOffset(element);
    if (typeof next === "number") setOffset(next);
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [range, measure]);

  const jump = (years: number) => {
    const visible = chart.current?.getVisibleRange();
    if (!visible) return;
    const middle = (visible.start.getTime() + visible.end.getTime()) / 2;
    chart.current?.scrollToDate(addYears(new Date(middle), years));
  };

  return (
    <section className="endless" aria-labelledby="endless-title">
      <div className="wrap">
        <div className="endless-head">
          <h2 id="endless-title">Scroll as far as you like. Dates stay put.</h2>
          <p>
            Bars, columns and lines all take their position from one time scale.
            New dates load in both directions while you scroll, and nothing
            drifts.
          </p>
        </div>
        <GanttChart
          ref={chart}
          tasks={tasks}
          viewMode="day"
          unitWidth={isPhone ? 34 : 44}
          infiniteScroll
          allowZoom
          colorMode="dark"
          theme={THEME}
          toolbar={false}
          taskListPosition={isPhone ? "inline" : "left"}
          onVisibleRangeChange={setRange}
        />
        <div className="endless-foot">
          <dl>
            <div>
              <dt>You are looking at</dt>
              <dd>
                {range
                  ? `${format(range.start, "d MMM yyyy")} to ${format(range.end, "d MMM yyyy")}`
                  : "Loading"}
              </dd>
            </div>
            <div>
              <dt>Distance between a bar and its date, measured now</dt>
              <dd>{offset.toFixed(2)} px</dd>
            </div>
          </dl>
          <div className="actions">
            <button
              type="button"
              className="button quiet"
              onClick={() => jump(-1)}
            >
              Back one year
            </button>
            <button
              type="button"
              className="button quiet"
              onClick={() => chart.current?.scrollToToday()}
            >
              Today
            </button>
            <button
              type="button"
              className="button quiet"
              onClick={() => jump(1)}
            >
              Forward one year
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
