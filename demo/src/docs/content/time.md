# Views, scrolling and zoom

Eight views from seconds to years, without a fixed beginning or end if you like.

```example endless

```

## Views

`viewMode` is `"second"`, `"minute"`, `"hour"`, `"day"`, `"week"`, `"month"`, `"quarter"` or `"year"`. `viewModes` decides which of them people can choose. Set it to `false` to hide the switch.

In the minute view, `minuteStep` sets how many minutes one column has. In the second view, `secondStep` does the same for seconds. Both are 5 if you do not set them.

The dates, the bars, the tooltip and your data always show the same time. In views with whole days, an end date includes its day. As soon as a task has a time, both ends are exact.

## Visible range

The chart shows all tasks with some space around them. Set `startDate` and `endDate` for a fixed range.

With `infiniteScroll`, new columns are added on both sides while people scroll. What is on the screen does not move, and columns far away are removed again.

`onVisibleRangeChange` tells you what is visible, for example to load tasks from a server:

```tsx
<GanttChart
  infiniteScroll
  onVisibleRangeChange={({ start, end }) => load(start, end)}
/>
```

## Zoom

With `allowZoom`, Ctrl or Cmd and the mouse wheel change the width of the columns. The date below the pointer stays where it is. The toolbar entries `"zoom"` and `"fit"` do the same with buttons.

`unitWidth` sets the width of one column at normal zoom.

## Today and other dates

Today is highlighted in the dates, with a line through the chart. `todayLabel="Today"` adds a small text to the line, `showCurrentDateMarker={false}` removes it.

`markers` adds your own lines and areas:

```tsx
<GanttChart
  markers={[
    { date: "2026-03-13", label: "Code freeze" },
    { date: "2026-04-03", endDate: "2026-04-06", label: "Easter" },
  ]}
/>
```

## Languages

Pass a locale from `date-fns`. It decides the names of months and the first day of the week.

```tsx
import { de } from "date-fns/locale";

<GanttChart locale={de} />;
```

`weekStartsOn` sets the first day of the week by hand, from `0` for Sunday to `6` for Saturday.
