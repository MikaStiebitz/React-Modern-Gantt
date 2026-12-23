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
| Enter or space                | Selects the task                          |
| Ctrl or Cmd and Enter         | Adds the task to the selection            |
| Delete                        | Removes the task, or a focused link       |
| Escape                        | Cancels a drag or clears the selection    |

## Screen readers

Every task has a name with its dates, progress and whether it is locked. Changes are announced, for example the new dates after a move.

## Motion

If the system asks for less motion, transitions are switched off. `animationSpeed={0}` does the same for everyone.
