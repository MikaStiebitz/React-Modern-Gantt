import { useRef } from "react";
import {
  GanttChart,
  useGanttState,
  type GanttChartRef,
} from "react-modern-gantt";
import { useColorMode } from "../../lib/colorMode";

const initial = [
  {
    id: "team",
    name: "Team",
    tasks: [
      {
        id: "spring",
        name: "Spring release",
        startDate: "2026-03-02",
        endDate: "2026-03-13",
      },
      {
        id: "autumn",
        name: "Autumn release",
        startDate: "2026-09-07",
        endDate: "2026-09-18",
      },
    ],
  },
];

export default function Endless() {
  const chart = useRef<GanttChartRef>(null);
  const gantt = useGanttState(initial);
  return (
    <>
      <div className="example-tools">
        <button
          className="button quiet small"
          onClick={() => chart.current?.scrollToTask("spring")}
        >
          Spring
        </button>
        <button
          className="button quiet small"
          onClick={() => chart.current?.scrollToTask("autumn")}
        >
          Autumn
        </button>
        <button
          className="button quiet small"
          onClick={() => chart.current?.scrollToToday()}
        >
          Today
        </button>
      </div>
      <GanttChart
        ref={chart}
        {...gantt.chartProps}
        viewMode="day"
        infiniteScroll
        allowZoom
        markers={[{ date: "2026-03-13", label: "Freeze" }]}
        colorMode={useColorMode()}
      />
    </>
  );
}
