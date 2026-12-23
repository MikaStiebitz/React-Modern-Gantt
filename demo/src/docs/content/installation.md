# Installation

Add the package, import one stylesheet, and the chart is ready.

```bash
npm install react-modern-gantt
```

Import the stylesheet once, for example in the entry file of your app:

```tsx
import "react-modern-gantt/styles.css";
```

Without it, the chart has no layout at all. If your chart looks like a list of plain text, this import is missing.

## What you need

| Package              | Version      | Needed for                |
| -------------------- | ------------ | ------------------------- |
| `react`, `react-dom` | 17, 18 or 19 | Everything                |
| `html2canvas`        | 1.4 or newer | Image and PDF export only |
| `jspdf`              | 4 or newer   | PDF export only           |

Types are included. You do not need a separate `@types` package.

## Next.js and other server rendering

The chart can be rendered on the server. In the Next.js app directory it has to be inside a client component, because it reacts to the pointer:

```tsx
"use client";

import { GanttChart, useGanttState } from "react-modern-gantt";
import "react-modern-gantt/styles.css";
```

The server and the browser may be in different time zones. Write dates without a time (`"2026-03-02"`), and set `currentDate` if the position of the line for today has to be the same in both.

## Next to Tailwind and other CSS

All class names of the library start with `rmg-` and all variables with `--rmg-`. Nothing outside the chart is styled, so it works next to Tailwind, Bootstrap or your own CSS.
