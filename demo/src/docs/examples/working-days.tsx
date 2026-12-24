import { GanttChart, useGanttState } from "react-modern-gantt";
import { useColorMode } from "../../lib/colorMode";

const initial = [
  {
    id: "kitchen",
    name: "New kitchen",
    tasks: [
      {
        id: "removal",
        name: "Removal",
        startDate: "2026-04-27",
        endDate: "2026-04-29",
      },
      {
        id: "pipes",
        name: "Pipes",
        startDate: "2026-04-30",
        endDate: "2026-05-05",
        dependencies: ["removal"],
      },
      {
        id: "installation",
        name: "Installation",
        startDate: "2026-05-06",
        endDate: "2026-05-12",
        dependencies: ["pipes"],
        deadline: "2026-05-13",
      },
      {
        id: "handover",
        name: "Handover",
        startDate: "2026-05-13",
        endDate: "2026-05-13",
        dependencies: ["installation"],
      },
    ],
  },
];

export default function Kitchen() {
  const gantt = useGanttState(initial);
  return (
    <GanttChart
      {...gantt.chartProps}
      title="Kitchen"
      viewMode="day"
      viewModes={false}
      layout="tree"
      columns={["duration", "slack"]}
      startDate="2026-04-25"
      endDate="2026-05-24"
      focusMode={false}
      calendar={{ holidays: [{ date: "2026-05-01", name: "Labour Day" }] }}
      maxDate="2026-05-20"
      showDependencyLinks
      autoSchedule="push"
      colorMode={useColorMode()}
    />
  );
}
