import { useState } from "react";
import { GanttChart, type GanttTooltipItem } from "react-modern-gantt";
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
        venue: "Lido",
        sold: 640,
      },
      {
        id: "vienna",
        name: "Vienna",
        startDate: "2026-03-11",
        endDate: "2026-03-17",
        venue: "Arena",
        sold: 910,
      },
    ],
  },
];

const rows: GanttTooltipItem[] = [
  "start",
  "duration",
  { id: "venue", label: "Venue", render: ({ task }) => String(task.venue) },
];

export default function Tour() {
  const [tasks, setTasks] =
    useState<React.ComponentProps<typeof GanttChart>["tasks"]>(initial);
  const [isOwn, setIsOwn] = useState(false);
  return (
    <>
      <div className="example-tools">
        <label>
          <input
            type="checkbox"
            checked={isOwn}
            onChange={(event) => setIsOwn(event.target.checked)}
          />{" "}
          Own component
        </label>
      </div>
      <GanttChart
        tasks={tasks}
        onTasksChange={setTasks}
        viewMode="day"
        tooltip={rows}
        renderTooltip={
          isOwn
            ? ({ task, start, end, duration }) => (
                <div className="ticket">
                  <strong>{task.name}</strong>
                  <span>
                    {start} to {end}, {duration}
                  </span>
                  <progress max={1000} value={Number(task.sold)} />
                  <span>{String(task.sold)} of 1000 tickets sold</span>
                </div>
              )
            : undefined
        }
        colorMode={useColorMode()}
      />
    </>
  );
}
