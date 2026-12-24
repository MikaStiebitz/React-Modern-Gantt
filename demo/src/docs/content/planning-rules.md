# Working days and rules

Leave out weekends and holidays, keep tasks within limits, and decide who may change what.

```example working-days

```

Drag **Installation** over the weekend, or push **Handover** past 20 May. The tooltip says why a change is not possible.

## Working days

With `calendar`, the chart counts in working days:

```tsx
<GanttChart
  calendar={{
    workingDays: [1, 2, 3, 4, 5], // 0 is Sunday. This is the default
    holidays: [
      "2026-05-01",
      { date: "2026-12-24", endDate: "2026-12-31", name: "Winter break" },
    ],
    extraWorkingDays: ["2026-05-09"],
  }}
/>
```

- A task keeps its number of working days when it moves. Three days that begin on a Friday end on Tuesday.
- No task starts or ends on a free day.
- `autoSchedule`, lag, slack and the critical path use the same days.
- Free days are shaded. The name of a holiday appears when you point at its date.
- Durations are given in working days.

`calendar={{}}` stands for Monday to Friday without holidays. Without the prop, every day counts.

The calendar knows whole days. Working hours within a day are not part of it.

## Limits

`minDate` and `maxDate` apply to all tasks, and the time outside is hatched. A single task can have its own limits in the fields with the same names. Dragged tasks stop there. If a change would push another task past its limit, nothing is saved.

A `deadline` is softer. It is drawn as a small flag and turns red once the task ends after it, but nobody is stopped.

```tsx
{ id: "roof", name: "Roof", startDate, endDate, maxDate: "2026-03-31", deadline: "2026-03-20" }
```

## Rules for single tasks

`canEditTask` is asked for every task and every kind of change. The third value is `"move"`, `"resize"`, `"progress"`, `"regroup"`, `"link"`, `"rename"` or `"delete"`:

```tsx
<GanttChart
  canEditTask={(task, group, action) =>
    task.owner === user.id || action === "progress"
  }
/>
```

## Check a change

`validateChange` sees every change before it is saved. Return `true` to allow it, or a reason to refuse it. The reason appears in the tooltip while dragging:

```tsx
<GanttChart
  validateChange={({ type, task, previous, tasks }) =>
    isRoomFree(task) || "The room is taken"
  }
/>
```

It runs on every step of a drag, so it has to be quick. It cannot wait for a server.

## Arrange the whole plan

`chart.current.arrange()` moves all tasks that break a link. With `arrange("earliest")`, linked tasks also move forward, so that no time is lost. Locked tasks stay where they are.
