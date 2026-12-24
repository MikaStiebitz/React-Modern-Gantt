# Ref and hooks

Control the chart from outside with a ref, and let two hooks handle data and export.

## Ref

```tsx
const chart = useRef<GanttChartRef>(null);

<GanttChart ref={chart} tasks={tasks} />;

chart.current?.scrollToTask("screens");
```

| Function                                | Does                                       |
| --------------------------------------- | ------------------------------------------ |
| `scrollToDate(date)`                    | Moves a date to the centre                 |
| `scrollToToday()`                       | Moves today to the centre                  |
| `scrollToTask(id)`                      | Scrolls to a task, in both directions      |
| `zoomIn()`, `zoomOut()`, `resetZoom()`  | Change the width of the columns            |
| `zoomToFit()`                           | Chooses the view that shows the whole plan |
| `arrange(mode)`                         | Moves all tasks that break a link          |
| `getVisibleRange()`                     | Returns `{ start, end }`                   |
| `exportChart(options)`                  | Creates and downloads a file               |
| `getDataUrl(format)`, `getBlob(format)` | Return the image without a download        |
| `copyToClipboard()`                     | Copies the image                           |
| `getContainerElement()`                 | The outer element                          |

## useGanttState

```tsx
const gantt = useGanttState(initialTasks);
```

| Field                        | Meaning                                                   |
| ---------------------------- | --------------------------------------------------------- |
| `tasks`                      | The current data                                          |
| `chartProps`                 | `tasks` and `onTasksChange` for the chart                 |
| `setTasks(next)`             | Replaces everything, as one step                          |
| `apply(operations, options)` | Runs [operations](/docs/agents) and returns their results |
| `undo()`, `redo()`           | One step back or forward                                  |
| `canUndo`, `canRedo`         | For disabling your buttons                                |

The last 100 steps are kept. The second parameter changes that, and sets options for all operations:

```tsx
const gantt = useGanttState(initialTasks, {
  historyLimit: 20,
  autoSchedule: "push",
  calendar: { holidays: ["2026-05-01"] },
});
```

The chart has its own `calendar` and `autoSchedule` props for changes by hand.

## useGanttExport

Returns `ganttRef` and functions such as `exportAsPng(name)`. See [Export](/docs/export).
