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
| `allowRename`         | `false` | Renaming with a double click or F2                  |
| `allowDependencyEdit` | `false` | Creating and removing links                         |

A single task is protected with `locked: true`. For finer rules, limits and working days, see [Working days and rules](/docs/planning-rules).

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

The progress moves in steps of one percent. `progressStep={10}` makes it easier to hit round numbers.

A move never changes the length of a task, and resizing never moves the other end.

## Several tasks at once

Hold Ctrl or Cmd and click to select more than one task. They move together, by pointer and by keyboard.

`selectionMode="single"` allows only one, `"none"` turns selecting off. To control the selection yourself, for example for a panel with details, pass `selectedTaskIds` and `onSelectionChange`:

```tsx
const [selected, setSelected] = useState<string[]>([]);

<GanttChart selectedTaskIds={selected} onSelectionChange={setSelected} />;
```

## A menu for tasks

`onTaskContextMenu(event, task, group)` runs on a right click and on the menu key. Call `event.preventDefault()` and open your own menu.

## Cancel and undo

Escape cancels a drag. `useGanttState` offers `undo`, `redo`, `canUndo` and `canRedo`. One gesture is one step, even if it pushed ten other tasks.

## Refuse a change afterwards

To stop a change while it happens, use [`validateChange`](/docs/planning-rules). You also hold the data, so you can refuse a change by not storing it. The chart then goes back to your data:

```tsx
<GanttChart
  tasks={tasks}
  onTasksChange={(next) => {
    if (isAllowed(next)) setTasks(next);
    else setTasks([...tasks]);
  }}
/>
```
