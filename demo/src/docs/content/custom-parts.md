# Custom parts

Replace single parts of the chart with your own components. Position, dragging and the keyboard still work.

```example custom-task

```

Your content fills the bar. Use `widthPx` to leave things out when there is not enough space.

## Tooltip

`tooltip` chooses the rows and their order. Add your own ones next to `"group"`, `"start"`, `"end"`, `"duration"`, `"progress"`, `"predecessors"`, `"slack"` and `"deadline"`. A row whose `render` returns `null` is left out, and `tooltip={false}` turns the tooltip off.

```example custom-tooltip

```

For a completely different look, use `renderTooltip`. The chart still places it next to the task and keeps it inside the chart. Your function receives:

| Field                      | Content                                                       |
| -------------------------- | ------------------------------------------------------------- |
| `task`, `group`            | The data. While dragging, the task as it would be saved       |
| `start`, `end`, `duration` | Text that is as precise as the view, down to seconds          |
| `rows`                     | The built-in rows, to put them into your own frame            |
| `dragType`                 | `"move"`, `"resize-left"`, `"resize-right"` or `null`         |
| `heldBy`                   | Tasks that keep this one from moving further (`autoSchedule`) |
| `problem`                  | Why the change would not be saved, or `null`                  |

## What can be replaced

| Prop                     | Replaces                 |
| ------------------------ | ------------------------ |
| `renderTask`             | The content of a bar     |
| `renderTooltip`          | The tooltip              |
| `renderHeader`           | The whole toolbar        |
| `renderViewModeSelector` | The switch between views |
| `renderGroup`            | The name of a group      |
| `renderTaskList`         | The list with the groups |
| `renderTimelineHeader`   | The dates                |

Often a smaller change is enough: `columns` and `toolbar` accept your own entries, see [Arrangement](/docs/arrangement).

## Class names

`styles` adds your class names to the parts of the chart:

```tsx
<GanttChart
  styles={{ container: "my-plan", taskItem: "my-task", tooltip: "my-tooltip" }}
/>
```
