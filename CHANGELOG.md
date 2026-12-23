# Changelog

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
