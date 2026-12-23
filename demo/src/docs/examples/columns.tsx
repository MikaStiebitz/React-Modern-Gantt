import { GanttChart, useGanttState } from "react-modern-gantt";
import { useColorMode } from "../../lib/colorMode";

const initial = [
  {
    id: "event",
    name: "Summer party",
    tasks: [
      {
        id: "room",
        name: "Book the room",
        startDate: "2026-05-04",
        endDate: "2026-05-08",
        owner: "Ada",
      },
      {
        id: "food",
        name: "Order food",
        startDate: "2026-05-11",
        endDate: "2026-05-22",
        owner: "Kim",
      },
      {
        id: "music",
        name: "Find a band",
        startDate: "2026-05-06",
        endDate: "2026-05-19",
        owner: "Lou",
      },
    ],
  },
];

export default function Party() {
  const gantt = useGanttState(initial);
  return (
    <GanttChart
      {...gantt.chartProps}
      title="Party"
      viewMode="week"
      layout="tree"
      columns={[
        {
          id: "owner",
          header: "Who",
          width: 56,
          render: ({ task }) => String(task?.owner ?? ""),
        },
        "duration",
      ]}
      toolbar={["title", "spacer", "today", "navigation"]}
      toolbarPosition="bottom"
      colorMode={useColorMode()}
    />
  );
}
