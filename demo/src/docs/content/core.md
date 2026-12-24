# Core without React

The calculations behind the chart are available on their own. Use them for tests, on a server, or to draw something of your own above the chart.

```tsx
import { createTimeScale } from "react-modern-gantt/core";

const scale = createTimeScale({
  viewMode: "month",
  start: new Date(2026, 0, 1),
  end: new Date(2026, 11, 31),
  unitWidth: 120,
});

scale.dateToX(new Date(2026, 1, 15)); // 180
scale.xToDate(180); // 15 February 2026
```

## Why one time scale

Months do not have the same length, and some days have 23 or 25 hours. If bars, columns and lines each calculate that by themselves, they end up in slightly different places.

Here, a date is converted to a position in exactly one function. A column always has the same width, and dates are placed inside their column in proportion. Every part of the chart uses it, so everything stays aligned.

## Functions

| Function                                          | Does                                |
| ------------------------------------------------- | ----------------------------------- |
| `createTimeScale(options)`                        | Converts dates to pixels and back   |
| `layoutGroup(group, options)`                     | Places the tasks of a group in rows |
| `resolveDrag(options)`                            | New dates for a drag                |
| `pushDependents(...)`                             | Moves tasks that would break a link |
| `getCriticalPath(...)`                            | Tasks that decide the end date      |
| `getSlack(...)`                                   | Free days of every task             |
| `schedulePlan(...)`                               | Arranges all linked tasks at once   |
| `createWorkCalendar(options)`                     | Counts and adds working days        |
| `findDependencyCycle(...)`, `createsCycle(...)`   | Find links in a circle              |
| `parseDependency(text)`, `formatDependency(link)` | Read and write `"plan:FS+2"`        |
| `normalizeGroups(groups)`                         | Checks data and converts dates      |

The types describe all parameters.

## Working days

```tsx
import { createWorkCalendar } from "react-modern-gantt/core";

const calendar = createWorkCalendar({ holidays: ["2026-05-01"] });

calendar.isWorkingDay(new Date(2026, 4, 1)); // false
calendar.nextWorkingTime(new Date(2026, 4, 1)); // Monday, 4 May
```

`pushDependents`, `schedulePlan`, `getSlack`, `getCriticalPath`, `resolveDrag` and `resolveNudge` accept such a calendar.
