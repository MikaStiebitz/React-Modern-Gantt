# Mobile and accessibility

The chart adapts to the width it gets, not to the window. It works with touch, mouse and keyboard.

## On a phone

- The list becomes narrower on its own and never takes more than about half of the chart.
- Swiping always scrolls, also across tasks. Nothing moves by accident.
- To move a task, hold it for a moment and then drag. Or tap it first: a selected task follows the finger right away, and its ends can be pulled.
- For the most space, use `taskListPosition="inline"` and a short toolbar such as `["title", "spacer", "zoom"]`.

```tsx
<GanttChart
  tasks={tasks}
  taskListPosition={isPhone ? "inline" : "left"}
  toolbar={isPhone ? ["title", "spacer", "zoom"] : undefined}
/>
```

## Keyboard

| Key                           | Does                                      |
| ----------------------------- | ----------------------------------------- |
| Tab                           | Moves to the chart, and from task to task |
| Arrow up, arrow down          | Previous or next task                     |
| Arrow left, arrow right       | Moves the task by one step                |
| Shift and arrow left or right | Changes the end of the task               |
| Alt, Shift and arrow          | Changes the start of the task             |
| Alt and arrow up or down      | Moves the task to another group           |
| Plus, minus                   | Changes the progress                      |
| N                             | Creates a task after this one             |
| F2                            | Renames the task                          |
| L                             | Links the selected task to this one       |
| Enter or space                | Selects the task                          |
| Ctrl or Cmd and Enter         | Adds the task to the selection            |
| Ctrl or Cmd and A             | Selects all tasks                         |
| Delete                        | Removes the task, or a focused link       |
| Ctrl or Cmd and Delete        | Removes all selected tasks                |
| Escape                        | Cancels a drag or clears the selection    |

Keys only work for what the chart allows, so N does nothing without `onTaskCreate`.

### Your own keys

`shortcuts` changes single keys or turns them off. `Mod` is Ctrl, or Cmd on a Mac. `shortcuts={false}` turns off all of them.

```tsx
<GanttChart
  shortcuts={{
    delete: "Mod+Backspace",
    moveLater: ["ArrowRight", "d"],
    rename: false,
  }}
/>
```

The names of the actions are `select`, `selectMore`, `selectAll`, `clearSelection`, `previousTask`, `nextTask`, `moveEarlier`, `moveLater`, `startEarlier`, `startLater`, `endEarlier`, `endLater`, `progressLess`, `progressMore`, `groupAbove`, `groupBelow`, `create`, `rename`, `link`, `delete` and `deleteSelected`.

## Screen readers

Every task has a name with its dates, progress and whether it is locked. Changes are announced, for example the new dates after a move.

## Motion

If the system asks for less motion, transitions are switched off. `animationSpeed={0}` does the same for everyone.
