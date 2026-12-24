# Working on this repository

## Structure

- `src/core/` has all date, position and scheduling logic. No React, no DOM.
- `src/hooks/` connects it to React: `useTimeline` (range, scrolling, zoom), `useTaskDrag` (pointer gestures), `useTaskKeys` (keyboard), `useTaskData` (data and what follows from a change), `useEditing` (rules, checks and callbacks), `useRows` (filter, order and layout).
- `src/components/` only draws what the core computed.
- `src/agent/`, `src/templates/` and `src/locales/` are separate entry points without React.
- `src/styles/gantt.css` is the only stylesheet. Themes are blocks of CSS variables at the end.
- `demo/` is the website. It imports the library from `src/`.

## Rules

- Convert between dates and pixels only with a `TimeScale` (`dateToX`, `xToDate`). Never add up unit widths or milliseconds elsewhere.
- Days are calendar days. Use `addDays`, not multiples of 24 hours. Tests run in Europe/Berlin, which has clock changes.
- Never animate `left` or `width` of a bar. It would lag behind the grid.
- The package supports React 17. Do not use newer APIs (`useId`, `useSyncExternalStore`, `use`) without a fallback, and keep the classic JSX runtime.
- Every visible or spoken word comes from `texts` (`src/locales/`). A new one has to be added to all languages.
- All edits go through `save` in `useEditing`, so that limits, `canEditTask` and `validateChange` always apply.
- Public props stay compatible. New behaviour is opt-in.
- Everything that works with a pointer also has to work with the keyboard.

## Commands

- `npm run check` runs types, lint, format, tests, build and package checks.
- `npm run test:compat` renders the built package with React 17, 18 and 19. Build first.
- `npm run start:demo` starts the website.
