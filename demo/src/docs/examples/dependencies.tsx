import { useState } from "react";
import { GanttChart, useGanttState } from "react-modern-gantt";
import { useColorMode } from "../../lib/colorMode";

const initial = [
  {
    id: "kitchen",
    name: "Kitchen",
    tasks: [
      {
        id: "plan",
        name: "Plan",
        startDate: "2026-03-02",
        endDate: "2026-03-06",
      },
      {
        id: "order",
        name: "Order",
        startDate: "2026-03-09",
        endDate: "2026-03-10",
        dependencies: ["plan"],
      },
      // Two free days after the order, for the delivery.
      {
        id: "build",
        name: "Build",
        startDate: "2026-03-13",
        endDate: "2026-03-19",
        dependencies: ["order:FS+2"],
      },
      // Starts together with the building work.
      {
        id: "paint",
        name: "Paint",
        startDate: "2026-03-13",
        endDate: "2026-03-16",
        dependencies: ["build:SS"],
      },
    ],
  },
];

export default function Kitchen() {
  const gantt = useGanttState(initial);
  const [mode, setMode] = useState<"off" | "push" | "chain">("push");
  return (
    <>
      <div className="example-tools">
        <select
          aria-label="When a task moves"
          value={mode}
          onChange={(event) => setMode(event.target.value as typeof mode)}
        >
          <option value="off">Nothing follows</option>
          <option value="push">Push what overlaps</option>
          <option value="chain">Move the whole chain</option>
        </select>
      </div>
      <GanttChart
        {...gantt.chartProps}
        viewMode="day"
        startDate="2026-03-01"
        endDate="2026-03-29"
        layout="stacked"
        showDependencyLinks
        allowDependencyEdit
        showCriticalPath
        autoSchedule={mode === "off" ? false : mode}
        colorMode={useColorMode()}
      />
    </>
  );
}
