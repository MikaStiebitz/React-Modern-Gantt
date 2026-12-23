# Editing

People can move, resize, create, regroup and delete tasks. You decide which of it is possible.

```example editing

```

Try it: drag **Copy** to Ben, draw a new task on an empty part of a row, or select a task and press Delete.

## What can be edited

| Prop                  | Default | Allows                                              |
| --------------------- | ------- | --------------------------------------------------- |
| `editMode`            | `true`  | Editing at all. With `false` the chart is read-only |
| `allowTaskMove`       | `true`  | Moving tasks                                        |
| `allowTaskResize`     | `true`  | Pulling both ends of a task                         |
| `allowProgressEdit`   | `true`  | Dragging the progress, with `showProgress`          |
| `allowRegroup`        | `false` | Dropping tasks into another group                   |
| `onTaskCreate`        | none    | Drawing a task on an empty row                      |
| `onTaskDelete`        | none    | Deleting the focused task with the Delete key       |
| `allowDependencyEdit` | `false` | Creating and removing links                         |

A single task is protected with `locked: true`.

## Steps

Tasks move in whole days in the day view and all longer views. In the hour and minute view they move in minutes. Set your own steps with `snap`:

```tsx
<GanttChart snap={{ unit: "week", step: 1 }} />
<GanttChart snap={{ unit: "minute", step: 15 }} />
<GanttChart snap="none" />
```

A move never changes the length of a task, and resizing never moves the other end.

## Several tasks at once

Hold Ctrl or Cmd and click to select more than one task. They move together, by pointer and by keyboard.

## Cancel and undo

Escape cancels a drag. `useGanttState` offers `undo`, `redo`, `canUndo` and `canRedo`. One gesture is one step, even if it pushed ten other tasks.

## Check changes before they count

You hold the data, so you can refuse a change by not storing it. The chart then goes back to your data:

```tsx
<GanttChart
  tasks={tasks}
  onTasksChange={(next) => {
    if (isAllowed(next)) setTasks(next);
    else setTasks([...tasks]);
  }}
/>
```
