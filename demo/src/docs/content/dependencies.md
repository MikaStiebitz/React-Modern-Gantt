# Dependencies

Links show which task waits for another one. They can be only drawn, edited by hand, or used to keep the plan consistent.

```example dependencies

```

Drag **Plan** to a later date and watch the rest. To remove a link, click its line, or focus it and press Delete.

## Connecting tasks

- Drag from the dot at the **end** of a bar to the task that comes next.
- Or drag from the dot at the **start** to the task that comes before. Both give the same link.
- Let go at the far edge of the other bar to link end with end, or start with start.
- With the keyboard, select the first task with Enter, go to the second one and press L. L again removes the link.

A label says what the link will do before you let go. If a task cannot move because it waits for another one, the tooltip names that task.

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

To see how much time every task has left, add `"slack"` to `columns` or `tooltip`. It is the number of days a task can be late without delaying the end of the project.

## Look of the lines

`linkShape` is `"rounded"`, `"square"` or `"curved"`. `getLinkColor` colours single lines:

```tsx
<GanttChart
  linkShape="curved"
  getLinkColor={(link, isCritical) =>
    link.lag > 0 && !isCritical ? "#b45309" : undefined
  }
/>
```

## Compare with the original plan

Store the planned dates in `baseline` and set `showBaselines`. A thin bar below every task shows where it was supposed to be.

```tsx
{ id: "roof", name: "Roof", startDate, endDate, baseline: { startDate: "2026-03-02", endDate: "2026-03-13" } }
```
