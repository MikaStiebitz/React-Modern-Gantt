# Languages and formats

Translate the chart, change single words, and write dates the way your readers expect.

```example languages

```

## Translations

Two props belong together. `locale` comes from `date-fns` and names months and weekdays, `texts` has all other words, including those for screen readers.

```tsx
import { de } from "date-fns/locale";
import { germanTexts } from "react-modern-gantt/locales";

<GanttChart locale={de} texts={germanTexts} />;
```

Available are `englishTexts`, `germanTexts`, `spanishTexts` and `frenchTexts`.

## Single words

You only write down what you want to change:

```tsx
<GanttChart
  texts={{
    resources: "Crew",
    viewModes: { day: "Daily" },
    days: (count) => `${count}d`,
  }}
/>
```

The type `GanttTexts` lists every entry. For another language, write an object of this type. TypeScript then tells you what is missing.

## Dates and times

`dateFormats` takes patterns of `date-fns`, or functions that receive the date:

```tsx
<GanttChart
  dateFormats={{
    date: "dd.MM.yyyy",
    time: "h:mm a",
    columns: { week: (date) => `Sprint ${getSprint(date)}` },
    bands: { day: "MMMM yy" },
  }}
/>
```

| Entry             | Where                        | Default            |
| ----------------- | ---------------------------- | ------------------ |
| `date`            | Tooltip and screen readers   | `"EEE d MMM yyyy"` |
| `shortDate`       | Columns of the list          | `"d MMM"`          |
| `time`            | Everywhere with a time       | `"HH:mm"`          |
| `timeWithSeconds` | Where seconds matter         | `"HH:mm:ss"`       |
| `columns`         | Lower row of dates, per view |                    |
| `bands`           | Upper row of dates, per view |                    |

If a format needs more space than a column has, some columns stay without a label.
