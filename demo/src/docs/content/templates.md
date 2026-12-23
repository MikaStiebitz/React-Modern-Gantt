# Templates

A template is a set of props: example data, a theme and an arrangement. Spread it onto the chart and replace what you need.

```tsx
import { GanttChart, useGanttState } from "react-modern-gantt";
import { createTemplate } from "react-modern-gantt/templates";

const template = createTemplate("roadmap");

export function Roadmap() {
  const gantt = useGanttState(template.tasks);
  return <GanttChart {...template} {...gantt.chartProps} />;
}
```

| Name           | Good for                                                     |
| -------------- | ------------------------------------------------------------ |
| `roadmap`      | Several teams over the next quarters                         |
| `sprint`       | Two weeks of work for each person                            |
| `shifts`       | One day in steps of 30 minutes, with hours per person        |
| `rundown`      | A show or an event, planned to the second                    |
| `launch`       | A list of linked steps with dates and progress               |
| `construction` | Critical path, and the original plan next to the current one |
| `thesis`       | A plan for one person, with slim bars                        |

Try all of them on the [templates page](/templates).

## With your own data

```tsx
<GanttChart
  {...createTemplate("sprint")}
  tasks={myTasks}
  onTasksChange={setMyTasks}
/>
```

The example dates are placed around today. Pass a date as the second argument to place them somewhere else: `createTemplate("sprint", "2026-03-02")`.

## Build a picker

`ganttTemplates` has the name, title and description of every template.

```tsx
import { ganttTemplates } from "react-modern-gantt/templates";

ganttTemplates.map(({ name, title, description }) => /* your button */);
```
