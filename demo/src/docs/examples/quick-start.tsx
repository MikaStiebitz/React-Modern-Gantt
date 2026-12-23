import { GanttChart, useGanttState } from "react-modern-gantt";
import { useColorMode } from "../../lib/colorMode";

const initial = [
  {
    id: "design",
    name: "Design",
    tasks: [
      {
        id: "sketch",
        name: "Sketches",
        startDate: "2026-03-02",
        endDate: "2026-03-06",
        percent: 100,
      },
      {
        id: "screens",
        name: "Screens",
        startDate: "2026-03-09",
        endDate: "2026-03-20",
        percent: 40,
      },
    ],
  },
  {
    id: "build",
    name: "Build",
    tasks: [
      {
        id: "app",
        name: "App",
        startDate: "2026-03-23",
        endDate: "2026-04-10",
        dependencies: ["screens"],
      },
    ],
  },
];

export default function Plan() {
  const gantt = useGanttState(initial);
  return (
    <GanttChart
      {...gantt.chartProps}
      title="Website"
      viewMode="week"
      showProgress
      showDependencyLinks
      autoSchedule="push"
      colorMode={useColorMode()}
    />
  );
}
