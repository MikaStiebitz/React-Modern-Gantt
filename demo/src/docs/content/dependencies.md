# Dependencies

Links show which task waits for another one. They can be only drawn, edited by hand, or used to keep the plan consistent.

```example dependencies

```

Drag **Plan** to a later date and watch the rest. To add a link, drag from the dot at the end of a bar to another bar. To remove one, click its line, or focus it and press Delete.

## Three separate switches

Each part works without the others, so you can use as much of it as you need.

| Prop                  | Default | Does                                        |
| --------------------- | ------- | ------------------------------------------- |
| `showDependencyLinks` | `false` | Draws the lines                             |
| `allowDependencyEdit` | `false` | Lets people create and remove links         |
| `autoSchedule`        | `false` | Moves linked tasks when one of them changes |

## Automatic scheduling

- `autoSchedule={false}` moves only the task itself.
- `autoSchedule="push"` moves following tasks later, but only if they would break a link. Free days in between are used up first.
- `autoSchedule="chain"` moves all following tasks by the same distance, in both directions.

Tasks with `locked: true` never move.

## Link types

A plain id means: start after the other task has ended. Add a type and a number of days if you need something else:

| Text          | Meaning                             |
| ------------- | ----------------------------------- |
| `"plan"`      | Starts after `plan` has ended       |
| `"plan:FS+2"` | The same, with two days in between  |
| `"plan:SS"`   | Starts when `plan` starts, or later |
| `"plan:FF"`   | Ends when `plan` ends, or later     |
| `"plan:SF"`   | Ends when `plan` starts, or later   |
| `"plan:FS-1"` | May overlap by one day              |

Links that would form a circle cannot be created. While dragging, the line turns red.

## Critical path

`showCriticalPath` marks the tasks that decide when the project ends. If one of them takes longer, the whole project does. A free weekend between two tasks does not count as spare time, a free weekday does.

## Compare with the original plan

Store the planned dates in `baseline` and set `showBaselines`. A thin bar below every task shows where it was supposed to be.

```tsx
{ id: "roof", name: "Roof", startDate, endDate, baseline: { startDate: "2026-03-02", endDate: "2026-03-13" } }
```
