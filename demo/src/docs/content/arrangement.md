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

`columns` adds columns next to the names. Ready to use: `"start"`, `"end"`, `"duration"`, `"progress"`, `"predecessors"`, `"slack"` and `"deadline"`. Your own column needs an `id`, a `header` and a `render` function. In group rows, `task` is not set.

`taskListWidth` sets the width. With `allowListResize`, people can pull the edge of the list or move it with the arrow keys. `onTaskListWidthChange` tells you the result, so that you can store it.

## Filter and sort

```example filter

```

`filterTask` hides tasks and `sortTasks` changes their order within a group. Both only affect what is shown. Your data keeps every task in its place, and links to hidden tasks still count. `hideEmptyGroups` leaves out groups without a match.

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

## Fine-tuning

`tuning` changes the numbers behind the behaviour. The defaults suit almost every chart.

| Entry                          | Default    | Meaning                                                   |
| ------------------------------ | ---------- | --------------------------------------------------------- |
| `minUnitWidth`, `maxUnitWidth` | `6`, `800` | Narrowest and widest column when zooming                  |
| `zoomStep`                     | `1.25`     | Factor of one click on zoom                               |
| `minBarWidth`                  | `8`        | Bars never get narrower than this                         |
| `virtualizeFrom`               | `200`      | From this many tasks on, only visible ones are drawn      |
| `holdDelay`                    | `280`      | Milliseconds until a finger picks up a task               |
| `edgeSize`                     | `48`       | Distance from the edge where dragging starts to scroll    |
| `edgeSpeed`                    | `1100`     | Scroll speed at the very edge, in pixels per second       |

## Long plans

`maxHeight` limits the height. The dates then stay visible while the rows scroll, and only visible rows are drawn, so plans with thousands of tasks stay fast.
