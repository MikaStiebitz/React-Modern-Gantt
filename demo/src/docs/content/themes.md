# Themes

Choose one of seven themes, or set your own colours, corners and font. All of them have a light and a dark version.

```tsx
<GanttChart theme="glass" colorMode="system" />
```

| Theme       | Character                                           |
| ----------- | --------------------------------------------------- |
| `default`   | Solid bars, the finished part is darker             |
| `glass`     | Milky, frosted glass without a colour of its own    |
| `aurora`    | The same glass with coloured light behind it        |
| `minimal`   | No frame and no grid, colour only as a dot          |
| `soft`      | Pastel bars with fully rounded ends                 |
| `contrast`  | Strong outlines, for small screens and bright rooms |
| `blueprint` | Technical drawing with a fine grid                  |

You can compare them on the [templates page](/templates).

`glass` softens what lies behind the chart, so it looks best on a photo, a pattern or a tinted page. On a plain white page it is a light, milky grey. Task colours only tint the bars a little.

## Your own theme

Pass an object instead of a name. Everything you leave out keeps its default.

```example own-theme

```

The names are `bgColor`, `surfaceColor`, `textColor`, `mutedTextColor`, `borderColor`, `gridColor`, `weekendColor`, `accentColor`, `markerColor`, `highlightColor`, `taskColor`, `taskTextColor`, `dependencyColor`, `criticalColor`, `tooltipBgColor`, `tooltipTextColor`, `fontFamily`, `borderRadius` and `taskRadius`.

## With CSS

The same values are CSS variables. This is useful if your app already has design tokens:

```css
.my-plan .rmg-gantt-chart {
  --rmg-task-color: var(--brand);
  --rmg-font-family: inherit;
  --rmg-task-border-radius: 4px;
}
```

## Light and dark

`colorMode` is `"light"`, `"dark"` or `"system"`. If your app has its own switch, pass its value.

## Colours of single tasks

Set `color` on a task, or calculate it:

```tsx
<GanttChart
  getTaskColor={({ task }) => ({
    backgroundColor: task.percent === 100 ? "#15803d" : "#0b6272",
  })}
/>
```
