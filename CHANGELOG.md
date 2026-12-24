# Changelog

## 1.1.0

Everything new is switched off until you set it. Charts from 1.0 look and behave as before, apart from the additional keys below.

### Added

- Working days: `calendar` with working days, holidays and extra days. It applies to dragging, keyboard, scheduling, lag, durations and the critical path.
- Limits: `minDate` and `maxDate` for the chart or for single tasks, and `deadline` with a flag that turns red.
- Rules: `canEditTask` for every task and action, and `validateChange` with a reason that appears while dragging.
- Languages: `texts` for every word in the chart and for screen readers. German, English, Spanish and French are in `react-modern-gantt/locales`.
- `dateFormats` for the header, tooltip and columns.
- Selection: `selectionMode`, `selectedTaskIds`, `defaultSelectedTaskIds`, `onSelectionChange`, and `onTaskContextMenu`.
- `allowRename`, `progressStep`, and `shortcuts` for your own keys.
- `filterTask`, `sortTasks`, `hideEmptyGroups`, `renderGroup`, `allowListResize`.
- `linkShape`, `getLinkColor`, and `"slack"` and `"deadline"` as columns and tooltip rows.
- `arrange()` on the ref, and the operation `arrange_tasks` for agents.
- `useGanttState` takes `historyLimit`, `autoSchedule` and `calendar`.
- `tuning` for zoom limits, bar width, scroll speed and similar numbers.
- `/core` exports `createWorkCalendar`, `schedulePlan`, `getSlack` and more.

### Improved

- The keyboard now does everything the pointer can do: change the start (Alt, Shift and arrows), progress (plus and minus), group (Alt and arrow up or down), and create a task (N).
- Scheduling handles every task once, in the order of the links. Plans with thousands of links are much faster.
- Changing the progress no longer moves other tasks.
- Escape reports the tasks it deselects to `onTaskSelect`.

## 1.0.0

The core was rewritten. Every position now comes from a single time scale instead of separate pixel calculations.

### Fixed

- Bars, grid, header, today line and links no longer drift apart, in any view and with any month length or clock change.
- Infinite scroll works in both directions, keeps every date in place and stays fast.
- Dragging and resizing move by whole steps and never change the length of a task by accident.
- Names stay inside their bars.
- In the hour and minute view, dates, bars, tooltip and data always agree. Tasks snap to round times.
- Links run behind the bars, so they no longer cover names or resize handles.
- Linking two tasks that touch no longer creates the link in the wrong direction.
- Group icons are sanitized. Before, markup from `icon` was inserted as it was.

### Added

- Dependencies: `allowDependencyEdit`, `autoSchedule`, link types and lag, `showCriticalPath`, `showBaselines`.
- Layout: `layout="tree"`, `taskListPosition`, `columns`, `toolbar`, `toolbarPosition`, `timelineHeaderPosition`, `taskLabels`, `density`.
- Themes: `theme` with `glass`, `aurora`, `minimal`, `soft`, `contrast`, `blueprint` or your own tokens, and `colorMode`.
- Editing: `onTasksChange`, `allowRegroup`, `onTaskCreate`, `onTaskDelete`, `snap`, moving several tasks, keyboard control.
- Touch: swiping always scrolls. Hold a task, or tap it first, to move it. The layout adapts to the width of the chart.
- A second view with `secondStep`, and steps down to seconds.
- `tooltip` for own rows, and more data for `renderTooltip`.
- `includeToday` for exports.
- `allowZoom`, `markers`, `milestone`, `locked`, dates as strings.
- `useGanttState` with undo and redo.
- `react-modern-gantt/templates`, `/agent` and `/core`.

### Changed

- The stylesheet is also available as `react-modern-gantt/styles.css`. The old path `react-modern-gantt/dist/index.css` still works.
- Exported images use the background of the theme.
- Today is highlighted in the header. The word "Today" on the line only appears when you set `todayLabel`.
- `html2canvas` and `jspdf` are optional peer dependencies and are no longer installed for you.
- `typescript` is no longer a peer dependency.
- Colour helper classes such as `bg-blue-500` only apply inside a chart, so they do not collide with Tailwind.
- `TaskService` and `CollisionService` are deprecated. Use `react-modern-gantt/core`.
