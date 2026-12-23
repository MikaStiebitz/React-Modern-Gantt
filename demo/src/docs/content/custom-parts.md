# Custom parts

Replace single parts of the chart with your own components. Position, dragging and the keyboard still work.

```example custom-task

```

Your content fills the bar. Use `widthPx` to leave things out when there is not enough space.

## What can be replaced

| Prop                     | Replaces                 |
| ------------------------ | ------------------------ |
| `renderTask`             | The content of a bar     |
| `renderTooltip`          | The tooltip              |
| `renderHeader`           | The whole toolbar        |
| `renderViewModeSelector` | The switch between views |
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
