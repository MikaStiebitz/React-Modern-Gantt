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

Everything snaps. From the day view up, tasks move in whole days. In shorter views they snap to round times, and the steps get finer the further people zoom in:

| View    | Automatic step |
| ------- | -------------- |
| Hours   | 15 minutes     |
| Minutes | 1 minute       |
| Seconds | 1 second       |

A task that starts at 9:07 snaps to 9:15, not to 9:22. While dragging, two lines and the highlighted dates show exactly what will be saved.

Set your own steps with `snap`:

```tsx
<GanttChart snap={{ unit: "week", step: 1 }} />
<GanttChart snap={{ unit: "minute", step: 15 }} />
<GanttChart snap={{ unit: "second", step: 10 }} />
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
