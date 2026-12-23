# Questions and problems

Short answers to what goes wrong most often.

## The chart is unstyled

The stylesheet is missing. Add `import "react-modern-gantt/styles.css"` once in your app.

## Changes jump back

The chart shows the data you pass. Store the new data in `onTasksChange`, or use `useGanttState`. Also check that the initial list is not created again on every render.

## A task is one day too long or too short

Look at your end dates. `"2026-03-06"` includes 6 March. If your data means the start of that day, set `endDateMode="exclusive"`.

## Nothing happens when I drag

Check `editMode`, `allowTaskMove` and `locked` on the task. In views from weeks up, a very short move is less than one day and snaps back.

## Lines are missing

Set `showDependencyLinks`. Lines appear only if both tasks exist and neither of them is in a folded group.

## How many tasks are possible

Set `maxHeight` for long plans. Then only visible rows are drawn. Without a fixed height, every row is on the page, and several hundred tasks become slow.

## Can I hide the toolbar, the list or the dates

Yes, all of them: `toolbar={false}`, `taskListPosition="hidden"` and `timelineHeaderPosition="hidden"`.

## Something else

Open an [issue on GitHub](https://github.com/MikaStiebitz/React-Modern-Gantt/issues). A link from the playground helps, because it contains your settings.
