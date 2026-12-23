# Quick start

A chart needs a list of groups, and every group has a list of tasks. This is a complete, editable plan.

```example quick-start

```

Drag a bar, pull one of its ends, or select it and press the arrow keys. **App** depends on **Screens**, so it moves as soon as the two would overlap.

## Who holds the data

`useGanttState` holds the tasks and remembers every step for undo and redo. `chartProps` contains `tasks` and `onTasksChange`.

If your data lives somewhere else, pass both yourself. You always get the complete new list:

```tsx
const [tasks, setTasks] = useState(initial);

<GanttChart tasks={tasks} onTasksChange={setTasks} />;
```

To save single changes on a server, add `onTaskUpdate`. It is called once for every task that changed, including tasks that were pushed:

```tsx
<GanttChart
  {...gantt.chartProps}
  onTaskUpdate={(groupId, task) => saveTask(groupId, task)}
/>
```

## Keep the list stable

Create the initial list outside of the component, or keep it in state. A new array on every render counts as new data and replaces what people have just changed.

## Continue

- [Tasks and groups](/docs/data) explains dates, milestones and your own fields.
- [Templates](/docs/templates) gives you a finished arrangement to start from.
- [Playground](/playground) shows every option and writes the code for it.
