import { GanttChart, useGanttState } from "react-modern-gantt";
import { useColorMode } from "../../lib/colorMode";

const initial = [
  {
    id: "tour",
    name: "Tour",
    tasks: [
      {
        id: "berlin",
        name: "Berlin",
        startDate: "2026-03-02",
        endDate: "2026-03-08",
        crew: 4,
      },
      {
        id: "vienna",
        name: "Vienna",
        startDate: "2026-03-11",
        endDate: "2026-03-19",
        crew: 6,
      },
    ],
  },
];

export default function Tour() {
  const gantt = useGanttState(initial);
  return (
    <GanttChart
      {...gantt.chartProps}
      viewMode="day"
      rowHeight={56}
      renderTask={({ task, widthPx }) => (
        <div
          style={{
            height: "100%",
            padding: "4px 10px",
            overflow: "hidden",
            borderRadius: 8,
            background: "#5b3a8c",
            color: "#fff",
            lineHeight: 1.25,
            whiteSpace: "nowrap",
          }}
        >
          <strong>{task.name}</strong>
          {widthPx > 120 && <div>{String(task.crew)} people</div>}
        </div>
      )}
      colorMode={useColorMode()}
    />
  );
}
