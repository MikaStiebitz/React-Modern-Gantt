import { addDays, format } from "date-fns";
import { useState } from "react";
import { Link } from "react-router";
import { GanttChart, useGanttState } from "react-modern-gantt";
import type { GanttOperation, OperationResult } from "react-modern-gantt/agent";
import { Code } from "../components/Code";
import { useColorMode } from "../lib/colorMode";
import { usePhone } from "../lib/media";
import { createPlan, monday, phoneRange, planRange } from "./plan";

const iso = (offset: number) => format(addDays(monday, offset), "yyyy-MM-dd");

const REQUESTS: { ask: string; operations: GanttOperation[] }[] = [
  {
    ask: "The screens need one more week.",
    operations: [{ type: "move_task", taskId: "screens", days: 7 }],
  },
  {
    ask: "Add a security review before the beta test.",
    operations: [
      {
        type: "add_task",
        groupId: "release",
        id: "review",
        name: "Security review",
        startDate: iso(32),
        endDate: iso(36),
      },
      { type: "link_tasks", from: "review", to: "beta" },
    ],
  },
  {
    ask: "The interviews should wait for the launch.",
    operations: [{ type: "link_tasks", from: "launch", to: "research" }],
  },
];

export function Agent() {
  const colorMode = useColorMode();
  const isPhone = usePhone();
  const gantt = useGanttState(createPlan);
  const [last, setLast] = useState<{
    ask: string;
    results: OperationResult[];
  } | null>(null);
  const shown = REQUESTS.find(({ ask }) => ask === last?.ask) ?? REQUESTS[0];
  const errors = last?.results.filter(({ ok }) => !ok) ?? [];

  return (
    <section className="agent wrap" aria-labelledby="agent-title">
      <div className="agent-talk">
        <h2 id="agent-title">Let an assistant change the plan</h2>
        <p>
          A language model answers with small operations instead of a new plan.
          The library checks them, applies them as one step, and explains what
          went wrong if something does not fit.
        </p>
        <div className="requests" role="group" aria-label="Example requests">
          {REQUESTS.map(({ ask, operations }) => (
            <button
              key={ask}
              type="button"
              aria-pressed={last?.ask === ask}
              onClick={() => {
                const results = gantt.apply(operations, {
                  autoSchedule: "push",
                });
                setLast({ ask, results });
              }}
            >
              {ask}
            </button>
          ))}
        </div>
        <p className="fine">
          The requests above use prepared answers, so no model is called here.
          In your app, <code>ganttTools</code> gives a model the same abilities.{" "}
          <Link to="/docs/agents">Connect your own model</Link>
        </p>
      </div>
      <div className="agent-result">
        <GanttChart
          {...gantt.chartProps}
          {...(isPhone ? phoneRange : planRange)}
          viewMode="week"
          toolbar={false}
          unitWidth={isPhone ? 48 : 88}
          focusMode={false}
          showDependencyLinks
          autoSchedule="push"
          colorMode={colorMode}
          taskListPosition="inline"
        />
        <div className="agent-log">
          <Code
            code={JSON.stringify(shown.operations, null, 2)}
            language="json"
            copy={false}
          />
          <div className="agent-status">
            <p role="status">
              {!last && "Choose a request to see what the model would send."}
              {last &&
                errors.length === 0 &&
                "Applied. Tasks that would overlap moved later."}
              {errors.map(({ error }) => (
                <span key={error}>Refused: {error}</span>
              ))}
            </p>
            <button
              type="button"
              className="button quiet small"
              disabled={!gantt.canUndo}
              onClick={() => {
                gantt.undo();
                setLast(null);
              }}
            >
              Undo
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
