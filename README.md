# React Modern Gantt

An interactive Gantt chart for React. Drag, resize and link tasks, scroll through time without end, and start from a template that already looks finished.

[![npm version](https://img.shields.io/npm/v/react-modern-gantt.svg)](https://www.npmjs.com/package/react-modern-gantt)
[![license](https://img.shields.io/npm/l/react-modern-gantt.svg)](https://github.com/MikaStiebitz/React-Modern-Gantt/blob/master/LICENSE)

[Live demo and documentation](https://react-gantt-demo.vercel.app)

- **One time scale.** Bars, grid, header, links and markers get their position from the same function, so nothing drifts apart while you scroll, zoom or drag.
- **Planning.** Dependencies of all four types with lag, automatic scheduling, critical path, baselines, milestones. Each of them can be switched off.
- **Modular.** Toolbar, list, columns and dates can be moved, reordered or left out.
- **Eight views**, from seconds to years, with infinite scroll and zoom.
- **Seven themes and seven templates**, light and dark.
- **Agent ready.** Plain JSON operations, tool definitions and a compact text form of the plan for language models.
- Works with React 17, 18 and 19. One dependency (`date-fns`).

## Installation

```bash
npm install react-modern-gantt
```

Import the stylesheet once in your app:

```js
import "react-modern-gantt/styles.css";
```

## Quick start

```jsx
import { GanttChart, useGanttState } from "react-modern-gantt";
import "react-modern-gantt/styles.css";

export function Plan() {
  const gantt = useGanttState([
    {
      id: "design",
      name: "Design",
      tasks: [
        {
          id: "wireframes",
          name: "Wireframes",
          startDate: "2026-03-02",
          endDate: "2026-03-06",
          percent: 60,
        },
        {
          id: "ui",
          name: "User interface",
          startDate: "2026-03-09",
          endDate: "2026-03-20",
          dependencies: ["wireframes"],
        },
      ],
    },
  ]);

  return (
    <GanttChart
      {...gantt.chartProps}
      title="Website"
      viewMode="week"
      showProgress
      showDependencyLinks
      autoSchedule="push"
    />
  );
}
```

`useGanttState` keeps the data and gives you `undo`, `redo` and `apply`. If you hold the data yourself, this is enough:

```jsx
<GanttChart tasks={tasks} onTasksChange={setTasks} />
```

## Templates

```jsx
import { createTemplate } from "react-modern-gantt/templates";

<GanttChart {...createTemplate("roadmap")} />;
```

| Name           | What it shows                                                             |
| -------------- | ------------------------------------------------------------------------- |
| `roadmap`      | Teams over several quarters. Names inside the lanes, bars get full width. |
| `sprint`       | Two weeks by day. Work can be dragged from one person to another.         |
| `shifts`       | One day in steps of 30 minutes. Hours per person on the right.            |
| `launch`       | Compact table with start, duration, progress and dependencies.            |
| `construction` | Critical path, and the original plan below every bar.                     |
| `thesis`       | Slim bars with the names above, dates along the bottom.                   |

A template is an object of props. Replace `tasks` with your own data and override whatever you like.

## Data

```ts
interface Task {
  id: string;
  name: string;
  startDate: Date | string | number;
  endDate: Date | string | number;
  color?: string;
  percent?: number; // 0 to 100
  dependencies?: string[]; // "design", "design:SS", "design:FS+2"
  milestone?: boolean;
  locked?: boolean; // cannot be moved, resized or pushed
  baseline?: { startDate; endDate }; // the original plan
}

interface TaskGroup {
  id: string;
  name: string;
  description?: string;
  icon?: string; // text or SVG markup, which is sanitized
  tasks: Task[];
}
```

Both accept additional fields of your own. A date without a time includes that whole day: a task from Monday to Friday covers five days. Strings such as `"2026-03-02"` are local dates.

## Dependencies

```jsx
<GanttChart
  tasks={tasks}
  onTasksChange={setTasks}
  showDependencyLinks // draw them
  allowDependencyEdit // drag from a dot to connect, click a line to remove it
  autoSchedule="push" // move followers later when they would overlap
/>
```

| `autoSchedule` | When a task moves                                       |
| -------------- | ------------------------------------------------------- |
| `false`        | Nothing else happens (default).                         |
| `"push"`       | Tasks that would break a link move later.               |
| `"chain"`      | All following tasks move along and keep their distance. |

Links can be written as `"id"` (finish to start), or with a type and a lag in days: `"id:SS"`, `"id:FF+1"`, `"id:FS-2"`. Links that would close a circle are refused.

## Layout

```jsx
<GanttChart
  tasks={tasks}
  layout="tree" // "packed", "stacked" or "tree"
  taskListPosition="right" // "left", "right", "inline" or "hidden"
  columns={["start", "duration", "progress"]}
  toolbar={["title", "today", "navigation", "spacer", "zoom", "viewModes"]}
  toolbarPosition="bottom"
  timelineHeaderPosition="top" // "top", "bottom" or "hidden"
  taskLabels="inside" // "inside", "above", "outside" or "none"
  density="compact" // "compact", "comfortable" or "spacious"
/>
```

Columns and toolbar entries can be your own:

```jsx
columns={[
  "start",
  { id: "owner", header: "Owner", render: ({ task }) => task?.owner },
]}
```

## Themes

`theme` takes `"default"`, `"glass"`, `"aurora"`, `"minimal"`, `"soft"`, `"contrast"`, `"blueprint"`, or your own tokens:

```jsx
<GanttChart tasks={tasks} theme="glass" colorMode="system" />

<GanttChart
  tasks={tasks}
  theme={{ accentColor: "#0f766e", taskColor: "#0f766e", taskRadius: "4px" }}
/>
```

Every colour and size is a CSS variable with the prefix `--rmg-`, so you can also set them in your stylesheet.

## Editing

| Prop                | Default  | Lets people                                             |
| ------------------- | -------- | ------------------------------------------------------- |
| `editMode`          | `true`   | Edit at all. `false` makes the chart read-only.         |
| `allowTaskMove`     | `true`   | Move tasks.                                             |
| `allowTaskResize`   | `true`   | Drag both ends of a task.                               |
| `allowProgressEdit` | `true`   | Drag the progress (with `showProgress`).                |
| `allowRegroup`      | `false`  | Drop tasks into another group.                          |
| `onTaskCreate`      |          | Draw a new task on an empty row.                        |
| `onTaskDelete`      |          | Delete the focused task with the Delete key.            |
| `snap`              | `"auto"` | Steps such as `{ unit: "week", step: 1 }`, or `"none"`. |

Selected tasks move together (Ctrl or Cmd and click). Everything also works with the keyboard: arrows move, Shift and arrows resize, Escape cancels a drag. On touch screens, swiping scrolls; hold a task, or tap it first, to move it.

## Infinite scroll and zoom

```jsx
<GanttChart tasks={tasks} infiniteScroll allowZoom />
```

Columns are added in both directions while you scroll. Dates stay exactly where they are on the screen. With `allowZoom`, Ctrl or Cmd and the mouse wheel zoom at the pointer.

The ref has `scrollToDate`, `scrollToToday`, `scrollToTask`, `zoomIn`, `zoomOut`, `resetZoom`, `zoomToFit` and `getVisibleRange`.

## Export

```bash
npm install html2canvas jspdf
```

```jsx
const { ganttRef, exportAsPng, exportAsPdf } = useGanttExport();

<GanttChart ref={ganttRef} tasks={tasks} />
<button onClick={() => exportAsPdf("plan")}>Download PDF</button>
```

`exportAsPng("plan", { includeToday: false })` leaves out the line for today. Both packages are optional and only loaded for the first export. `jspdf` is only needed for PDF files.

## AI agents

```js
import {
  applyGanttOperations,
  describeGantt,
  ganttTools,
} from "react-modern-gantt/agent";

const prompt = describeGantt(tasks); // short text, including overdue tasks
const { tasks: next, results } = applyGanttOperations(tasks, [
  { type: "move_task", taskId: "ui", days: 3 },
]);
```

`ganttTools` are tool definitions with JSON schemas. A tool call becomes an operation with `{ type: call.name, ...call.input }`. Mistakes are returned as readable errors, so a model can correct itself. In a component, `gantt.apply(operations)` makes all of it one undo step. This entry point does not need React and runs on a server.

There is an [llms.txt](./llms.txt) with the complete API for coding agents. It ships with the package.

## Custom rendering

`renderTask`, `renderTooltip`, `renderHeader`, `renderTaskList`, `renderTimelineHeader`, `renderViewModeSelector` and `getTaskColor` replace single parts. `tooltip` picks the rows of the tooltip and takes your own ones. The chart keeps handling position, dragging and keyboard:

```jsx
<GanttChart
  tasks={tasks}
  renderTask={({ task, widthPx }) => (
    <div className="my-bar">{widthPx > 80 ? task.name : null}</div>
  )}
/>
```

## Upgrading from 0.x

Existing props keep working. Read the [changelog](./CHANGELOG.md) for the few things that look or behave differently.

## Contributing

```bash
npm install
```

```bash
npm run check
```

The demo lives in `demo/` and reads the library from `src/`. [AGENTS.md](./AGENTS.md) explains the structure.

## License

[MIT](./LICENSE)
