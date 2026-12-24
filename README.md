<div align="center">

<img src="https://raw.githubusercontent.com/MikaStiebitz/React-Modern-Gantt/master/demo/public/logo.svg" alt="" width="64" height="64">

# React Modern Gantt

Move one task, and the plan follows.<br>
An interactive Gantt chart for React 17, 18 and 19.

[![npm version](https://img.shields.io/npm/v/react-modern-gantt?color=0b6272)](https://www.npmjs.com/package/react-modern-gantt)
[![npm downloads](https://img.shields.io/npm/dm/react-modern-gantt?color=0b6272)](https://www.npmjs.com/package/react-modern-gantt)
[![CI](https://github.com/MikaStiebitz/React-Modern-Gantt/actions/workflows/ci.yml/badge.svg)](https://github.com/MikaStiebitz/React-Modern-Gantt/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/npm/l/react-modern-gantt?color=0b6272)](https://github.com/MikaStiebitz/React-Modern-Gantt/blob/master/LICENSE)

[Live demo](https://react-modern-gantt.vercel.app) | [Documentation](https://react-modern-gantt.vercel.app/docs) | [Playground](https://react-modern-gantt.vercel.app/playground) | [Templates](https://react-modern-gantt.vercel.app/templates)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/MikaStiebitz/React-Modern-Gantt/master/.github/assets/preview-dark.webp">
  <img src="https://raw.githubusercontent.com/MikaStiebitz/React-Modern-Gantt/master/.github/assets/preview-light.webp" alt="A product launch plan with a table on the left and linked tasks on a timeline. One task is being dragged, and a tooltip shows its new dates." width="100%">
</picture>

</div>

## Why this one

- **It stays precise.** Dates, bars, links and tooltip share one time scale. Nothing drifts while you scroll, zoom or drag, from a view of seconds up to years.
- **It plans with you.** Four types of dependencies, automatic scheduling, working days and holidays, critical path, deadlines and undo. Switch on only what you need.
- **It fits your layout.** Move, reorder or leave out the list, columns, dates and toolbar. Seven themes, light and dark, or your own colours.
- **It works for everyone.** Mouse, touch and keyboard, on phones as well as on large screens.
- **It is ready for AI agents.** A language model can read and change a plan through checked operations.
- **It is light.** One dependency, `date-fns`.

## Quick start

```bash
npm install react-modern-gantt
```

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

## Themes

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/MikaStiebitz/React-Modern-Gantt/master/.github/assets/themes-dark.webp">
  <img src="https://raw.githubusercontent.com/MikaStiebitz/React-Modern-Gantt/master/.github/assets/themes-light.webp" alt="The same plan in six themes: default, glass, soft, aurora, minimal and blueprint." width="100%">
</picture>

`theme` takes `"default"`, `"glass"`, `"soft"`, `"aurora"`, `"minimal"`, `"blueprint"`, `"contrast"`, or your own tokens. `colorMode` is `"light"`, `"dark"` or `"system"`.

```jsx
<GanttChart tasks={tasks} theme="glass" colorMode="system" />

<GanttChart
  tasks={tasks}
  theme={{ accentColor: "#0f766e", taskColor: "#0f766e", taskRadius: "4px" }}
/>
```

Every colour and size is also a CSS variable that starts with `--rmg-`. [More about themes](https://react-modern-gantt.vercel.app/docs/themes)

## Templates

A template is an object of props with example data. Replace `tasks` with your own and override whatever you like.

```jsx
import { createTemplate } from "react-modern-gantt/templates";

<GanttChart {...createTemplate("roadmap")} />;
```

| Name           | What it shows                                                   |
| -------------- | --------------------------------------------------------------- |
| `roadmap`      | Teams over several quarters, with the names above their rows    |
| `sprint`       | Two weeks by day. Drag work from one person to another          |
| `shifts`       | One day in steps of 30 minutes, with the hours of every person  |
| `rundown`      | A live show, planned to the second                              |
| `launch`       | A compact table with start, duration, progress and dependencies |
| `construction` | Critical path, and the original plan below every bar            |
| `thesis`       | Slim bars with the names above, and the dates along the bottom  |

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
  minDate?: Date | string | number; // limits for moving and resizing
  maxDate?: Date | string | number;
  deadline?: Date | string | number; // marked, red once it is missed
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

## Features

### Dependencies and scheduling

```jsx
<GanttChart
  tasks={tasks}
  onTasksChange={setTasks}
  showDependencyLinks // draw them
  allowDependencyEdit // drag from a dot to connect, click a line to remove it
  autoSchedule="push" // move followers later when they would overlap
/>
```

| `autoSchedule` | When a task moves                                      |
| -------------- | ------------------------------------------------------ |
| `false`        | Nothing else happens (default)                         |
| `"push"`       | Tasks that would break a link move later               |
| `"chain"`      | All following tasks move along and keep their distance |

Write a link as `"id"` (finish to start), or with a type and a lag in days: `"id:SS"`, `"id:FF+1"`, `"id:FS-2"`. Links that would close a circle are refused. [More about dependencies](https://react-modern-gantt.vercel.app/docs/dependencies)

### Editing

People can move, resize, create, regroup and delete tasks. Each of these is a prop, and `editMode={false}` makes the chart read-only. Tasks snap to whole days, or to round times in the views of hours, minutes and seconds. Set your own steps with `snap`:

```jsx
<GanttChart tasks={tasks} snap={{ unit: "minute", step: 15 }} />
```

| Input    | What it does                                                                                                |
| -------- | ----------------------------------------------------------------------------------------------------------- |
| Mouse    | Drag to move, pull the ends to resize, Ctrl or Cmd and click to select several                              |
| Touch    | Swipe to scroll. Hold a task, or tap it first, to move it                                                   |
| Keyboard | Arrows move, Shift and arrows resize, L links, Delete removes, Escape cancels. `shortcuts` changes the keys |

[More about editing](https://react-modern-gantt.vercel.app/docs/editing)

### Working days and rules

```jsx
<GanttChart
  tasks={tasks}
  calendar={{ holidays: [{ date: "2026-05-01", name: "Labour Day" }] }}
  maxDate="2026-06-30"
  canEditTask={(task) => task.owner === user.id}
  validateChange={({ task }) => isRoomFree(task) || "The room is taken"}
/>
```

With a `calendar`, tasks keep their number of working days and skip weekends and holidays. If a rule refuses a change, the tooltip shows the reason while dragging. [More about working days and rules](https://react-modern-gantt.vercel.app/docs/planning-rules)

### Languages

```jsx
import { de } from "date-fns/locale";
import { germanTexts } from "react-modern-gantt/locales";

<GanttChart tasks={tasks} locale={de} texts={germanTexts} />;
```

English, German, Spanish and French are included. You can also replace single words with `texts`, and date formats with `dateFormats`. [More about languages](https://react-modern-gantt.vercel.app/docs/languages)

### Arrangement

```jsx
<GanttChart
  tasks={tasks}
  layout="tree" // "packed", "stacked" or "tree"
  taskListPosition="right" // "left", "right", "inline" or "hidden"
  timelineHeaderPosition="top" // "top", "bottom" or "hidden"
  taskLabels="inside" // "inside", "above", "outside" or "none"
  density="compact" // "compact", "comfortable" or "spacious"
  toolbar={["title", "today", "navigation", "spacer", "zoom", "viewModes"]}
  columns={[
    "start",
    "duration",
    { id: "owner", header: "Owner", render: ({ task }) => task?.owner },
  ]}
/>
```

[More about arrangement](https://react-modern-gantt.vercel.app/docs/arrangement)

### Scrolling and zoom

```jsx
<GanttChart tasks={tasks} infiniteScroll allowZoom />
```

New columns appear in both directions while you scroll, and every date stays where it is. Ctrl or Cmd and the mouse wheel zoom at the pointer. [More about views](https://react-modern-gantt.vercel.app/docs/time)

### Your own parts

`renderTask`, `renderTooltip`, `renderHeader` and others replace single parts. The chart still takes care of position, dragging and keyboard. For the tooltip, a list of rows is often enough:

```jsx
<GanttChart
  tasks={tasks}
  tooltip={[
    "start",
    "duration",
    { id: "owner", label: "Owner", render: ({ task }) => task.owner },
  ]}
  renderTask={({ task, widthPx }) => (
    <div className="my-bar">{widthPx > 80 ? task.name : null}</div>
  )}
/>
```

[More about custom parts](https://react-modern-gantt.vercel.app/docs/custom-parts)

### Export as image or PDF

The export uses two optional packages, which are loaded when someone exports for the first time. `jspdf` is only needed for PDF files.

```bash
npm install html2canvas jspdf
```

```jsx
const { ganttRef, exportAsPng, exportAsPdf } = useGanttExport();

<GanttChart ref={ganttRef} tasks={tasks} />
<button onClick={() => exportAsPdf("plan")}>Save as PDF</button>
<button onClick={() => exportAsPng("plan", { includeToday: false })}>
  Save as PNG, without the line for today
</button>
```

### AI agents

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

`ganttTools` are tool definitions with JSON schemas. Mistakes come back as readable errors, so a model can correct itself. This entry point needs no React and runs on a server. [llms.txt](./llms.txt) describes the complete API for coding agents and ships with the package. [More about agents](https://react-modern-gantt.vercel.app/docs/agents)

## Upgrading from 0.x

Existing props keep working. If you export charts, install `html2canvas` and `jspdf` yourself now. The [changelog](./CHANGELOG.md) lists everything that looks or behaves differently.

## Contributing

```bash
npm install
```

```bash
npm run check
```

`npm run start:demo` starts the website, which reads the library from `src/`. [AGENTS.md](./AGENTS.md) explains the structure.

## License

[MIT](./LICENSE)
