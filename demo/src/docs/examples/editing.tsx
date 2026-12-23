import { GanttChart, useGanttState } from "react-modern-gantt";
import { useColorMode } from "../../lib/colorMode";

const initial = [
  {
    id: "mia",
    name: "Mia",
    tasks: [
      {
        id: "copy",
        name: "Copy",
        startDate: "2026-03-02",
        endDate: "2026-03-04",
      },
      {
        id: "fixed",
        name: "Fair (locked)",
        startDate: "2026-03-09",
        endDate: "2026-03-11",
        locked: true,
      },
    ],
  },
  {
    id: "ben",
    name: "Ben",
    tasks: [
      {
        id: "photos",
        name: "Photos",
        startDate: "2026-03-04",
        endDate: "2026-03-07",
      },
    ],
  },
];

export default function Board() {
  const gantt = useGanttState(initial);
  return (
    <>
      <div className="example-tools">
        <button
          className="button quiet small"
          disabled={!gantt.canUndo}
          onClick={gantt.undo}
        >
          Undo
        </button>
        <button
          className="button quiet small"
          disabled={!gantt.canRedo}
          onClick={gantt.redo}
        >
          Redo
        </button>
      </div>
      <GanttChart
        {...gantt.chartProps}
        viewMode="day"
        startDate="2026-03-01"
        endDate="2026-03-20"
        allowRegroup
        onTaskCreate={(groupId, range) =>
          gantt.apply({ type: "add_task", groupId, name: "New task", ...range })
        }
        onTaskDelete={(task) => console.info("Deleted", task.id)}
        colorMode={useColorMode()}
      />
    </>
  );
}
