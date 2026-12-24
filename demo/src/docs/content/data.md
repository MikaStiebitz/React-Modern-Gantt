# Tasks and groups

The chart takes a list of groups. Dates can be `Date` objects, text or timestamps.

```tsx
const tasks = [
  {
    id: "design",
    name: "Design",
    description: "Two people",
    icon: "◆",
    tasks: [
      {
        id: "screens",
        name: "Screens",
        startDate: "2026-03-02",
        endDate: "2026-03-06",
        percent: 40,
        color: "#0b6272",
        dependencies: ["sketch"],
      },
    ],
  },
];
```

## Fields of a task

| Field                  | Type                     | Meaning                                                            |
| ---------------------- | ------------------------ | ------------------------------------------------------------------ |
| `id`                   | `string`                 | Unique in the whole chart, not only in its group                   |
| `name`                 | `string`                 | Shown in the bar                                                   |
| `startDate`, `endDate` | date                     | See below                                                          |
| `percent`              | `number`                 | Progress from 0 to 100, visible with `showProgress`                |
| `color`                | `string`                 | Any CSS colour. The text switches between dark and light by itself |
| `dependencies`         | `string[]`               | Tasks that come first, see [Dependencies](/docs/dependencies)      |
| `milestone`            | `boolean`                | Drawn as a diamond at `startDate`                                  |
| `locked`               | `boolean`                | Cannot be moved, resized or pushed                                 |
| `minDate`, `maxDate`   | date                     | Limits for moving and resizing                                     |
| `deadline`             | date                     | Marked with a flag, red once it is missed                          |
| `baseline`             | `{ startDate, endDate }` | The original plan, visible with `showBaselines`                    |

You can add fields of your own. They stay on the task and are passed to every callback and render function.

## Fields of a group

`id`, `name`, `tasks`, and optionally `description` and `icon`. The icon can be a character or SVG markup. Markup is cleaned before it is shown: only drawing elements are kept, never scripts.

## What an end date means

A date without a time includes that whole day. Monday to Friday is five days:

```tsx
{ startDate: "2026-03-02", endDate: "2026-03-06" } // 5 days
```

A date with a time is exact. This task lasts 90 minutes:

```tsx
{ startDate: "2026-03-02T09:00", endDate: "2026-03-02T10:30" }
```

If your data ends at midnight of the following day, as in many calendars, set `endDateMode="exclusive"`.

## Time zones

Text without a time zone is a local date: `"2026-03-02"` is 2 March for everyone. Moving a task by one day keeps its time of day, also when the clocks change.
