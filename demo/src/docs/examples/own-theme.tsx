import { GanttChart, useGanttState } from "react-modern-gantt";
import { useColorMode } from "../../lib/colorMode";

const initial = [
  {
    id: "garden",
    name: "Garden",
    tasks: [
      {
        id: "sow",
        name: "Sow",
        startDate: "2026-03-02",
        endDate: "2026-03-20",
        percent: 80,
      },
      {
        id: "plant",
        name: "Plant out",
        startDate: "2026-04-13",
        endDate: "2026-05-08",
      },
      {
        id: "harvest",
        name: "Harvest",
        startDate: "2026-06-15",
        endDate: "2026-08-28",
      },
    ],
  },
];

export default function Garden() {
  const gantt = useGanttState(initial);
  return (
    <GanttChart
      {...gantt.chartProps}
      viewMode="month"
      showProgress
      theme={{
        taskColor: "#3f6b2f",
        accentColor: "#5c8f47",
        borderRadius: "4px",
        taskRadius: "3px",
      }}
      colorMode={useColorMode()}
    />
  );
}
