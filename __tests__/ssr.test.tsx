// @vitest-environment node
import React from "react";
import { renderToString } from "react-dom/server";
import { GanttChart, useGanttState } from "../src";
import { createTemplate, ganttTemplates } from "../src/templates";

test.each(ganttTemplates.map(({ name }) => name))(
  "the %s template renders on a server",
  (name) => {
    const App = () => {
      const { tasks, ...props } = createTemplate(name, "2026-10-14");
      const gantt = useGanttState(tasks);
      return <GanttChart {...props} {...gantt.chartProps} />;
    };
    expect(renderToString(<App />)).toContain('data-testid="gantt-chart"');
  },
);
