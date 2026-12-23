import { useState } from "react";
import { GanttChart, useGanttState } from "react-modern-gantt";
import { describeGantt, type OperationResult } from "react-modern-gantt/agent";
import { useColorMode } from "../../lib/colorMode";

const initial = [
  {
    id: "book",
    name: "Book",
    tasks: [
      {
        id: "draft",
        name: "Draft",
        startDate: "2026-03-02",
        endDate: "2026-03-27",
        percent: 60,
      },
      {
        id: "edit",
        name: "Edit",
        startDate: "2026-03-30",
        endDate: "2026-04-17",
        dependencies: ["draft"],
      },
    ],
  },
];

export default function Assistant() {
  const gantt = useGanttState(initial);
  const [results, setResults] = useState<OperationResult[]>([]);
  return (
    <>
      <div className="example-tools">
        <button
          className="button quiet small"
          onClick={() =>
            setResults(
              gantt.apply(
                [
                  { type: "move_task", taskId: "draft", days: 7 },
                  { type: "update_task", taskId: "missing", percent: 10 },
                ],
                { autoSchedule: "push" },
              ),
            )
          }
        >
          Run two operations
        </button>
      </div>
      <GanttChart
        {...gantt.chartProps}
        viewMode="week"
        showProgress
        showDependencyLinks
        colorMode={useColorMode()}
      />
      <pre>
        {results.map(({ ok, error }) => (ok ? "Done" : error)).join("\n")}
      </pre>
      <pre>{describeGantt(gantt.tasks)}</pre>
    </>
  );
}
