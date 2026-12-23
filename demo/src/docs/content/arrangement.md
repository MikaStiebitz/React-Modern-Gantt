# Arrangement

Toolbar, list, columns and dates are separate parts. Move them, change their order, or leave them out.

```example columns

```

## Rows

| `layout`    | Result                                                                |
| ----------- | --------------------------------------------------------------------- |
| `"packed"`  | Tasks of a group share a row as long as they do not overlap (default) |
| `"stacked"` | Every task has its own row                                            |
| `"tree"`    | A table with task names on the left and groups that fold              |

## List and columns

`taskListPosition` is `"left"`, `"right"`, `"inline"` or `"hidden"`. With `"inline"`, group names are written above their rows inside the timeline, and the bars get the full width. That is a good choice for phones.

`columns` adds columns next to the names. Ready to use: `"start"`, `"end"`, `"duration"`, `"progress"` and `"predecessors"`. Your own column needs an `id`, a `header` and a `render` function. In group rows, `task` is not set.

## Toolbar

The toolbar is a list. Its order is the order on the screen:

```tsx
<GanttChart toolbar={["title", "today", "navigation", "spacer", "zoom", "fit", "viewModes"]} />
<GanttChart toolbar={["title", "spacer", <SaveButton key="save" />]} />
<GanttChart toolbar={false} />
```

`toolbarPosition="bottom"` puts it below the chart.

## Dates

`timelineHeaderPosition` is `"top"`, `"bottom"` or `"hidden"`. `showTimelineHeader={false}` removes only the upper row with months or years.

## Names and density

`taskLabels` puts names `"inside"` the bar, `"above"` it, `"outside"` next to it, or hides them with `"none"`. Names inside a bar are shortened when the bar is too narrow, and the tooltip has the full name.

`density` is `"compact"`, `"comfortable"` or `"spacious"`. For an exact height, set `rowHeight`.

## Long plans

`maxHeight` limits the height. The dates then stay visible while the rows scroll, and only visible rows are drawn, so plans with thousands of tasks stay fast.
