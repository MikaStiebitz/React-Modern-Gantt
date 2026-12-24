import { GANTT_THEME_NAMES, type GanttChartProps } from "react-modern-gantt";

type Key = keyof GanttChartProps;
interface Base {
  prop: Key;
  label: string;
  hint?: string;
}
export type Option =
  | (Base & { kind: "switch"; default: boolean })
  | (Base & {
      kind: "select";
      default: string;
      /** The value in the address, its label, and the value of the prop. */
      values: readonly { id: string; label: string; value: unknown }[];
    });

const list = (...values: [string, string][]) =>
  values.map(([id, label]) => ({ id, label, value: id as unknown }));

export const OPTION_GROUPS: { title: string; options: Option[] }[] = [
  {
    title: "Look",
    options: [
      {
        kind: "select",
        prop: "theme",
        label: "Theme",
        default: "default",
        values: GANTT_THEME_NAMES.map((id) => ({
          id,
          label: id[0].toUpperCase() + id.slice(1),
          value: id,
        })),
      },
      {
        kind: "select",
        prop: "density",
        label: "Density",
        default: "comfortable",
        values: list(
          ["compact", "Compact"],
          ["comfortable", "Comfortable"],
          ["spacious", "Spacious"],
        ),
      },
      {
        kind: "select",
        prop: "taskLabels",
        label: "Task names",
        default: "inside",
        values: list(
          ["inside", "Inside the bar"],
          ["above", "Above the bar"],
          ["outside", "Next to the bar"],
          ["none", "Hidden"],
        ),
      },
      {
        kind: "switch",
        prop: "showProgress",
        label: "Progress",
        default: false,
      },
      {
        kind: "switch",
        prop: "highlightWeekends",
        label: "Shade weekends",
        default: true,
      },
      {
        kind: "switch",
        prop: "showCurrentDateMarker",
        label: "Line for today",
        default: true,
      },
      {
        kind: "select",
        prop: "todayLabel",
        label: "Text on that line",
        default: "none",
        values: [
          { id: "none", label: "None, highlight the date", value: undefined },
          { id: "today", label: "Today", value: "Today" },
        ],
      },
      {
        kind: "select",
        prop: "tooltip",
        label: "Tooltip",
        default: "standard",
        values: [
          { id: "standard", label: "Dates and duration", value: undefined },
          {
            id: "all",
            label: "All details",
            value: [
              "group",
              "start",
              "end",
              "duration",
              "progress",
              "predecessors",
              "slack",
              "deadline",
            ],
          },
          { id: "none", label: "None", value: false },
        ],
      },
    ],
  },
  {
    title: "Arrangement",
    options: [
      {
        kind: "select",
        prop: "layout",
        label: "Rows",
        default: "packed",
        values: list(
          ["packed", "Tasks share rows"],
          ["stacked", "One row per task"],
          ["tree", "Table with folding groups"],
        ),
      },
      {
        kind: "select",
        prop: "taskListPosition",
        label: "List",
        default: "left",
        values: list(
          ["left", "Left"],
          ["right", "Right"],
          ["inline", "Inside the timeline"],
          ["hidden", "Hidden"],
        ),
      },
      {
        kind: "select",
        prop: "columns",
        label: "Columns",
        default: "none",
        values: [
          { id: "none", label: "None", value: [] },
          { id: "dates", label: "Start and end", value: ["start", "end"] },
          {
            id: "work",
            label: "Duration and progress",
            value: ["duration", "progress"],
          },
          {
            id: "all",
            label: "All",
            value: ["start", "end", "duration", "progress", "predecessors"],
          },
          { id: "slack", label: "Slack", value: ["slack"] },
        ],
      },
      {
        kind: "switch",
        prop: "allowListResize",
        label: "Resize the list",
        hint: "Pull its edge",
        default: false,
      },
      {
        kind: "select",
        prop: "toolbar",
        label: "Toolbar",
        default: "standard",
        values: [
          {
            id: "standard",
            label: "Title and views",
            value: ["title", "spacer", "viewModes"],
          },
          {
            id: "all",
            label: "All controls",
            value: [
              "title",
              "spacer",
              "navigation",
              "today",
              "zoom",
              "fit",
              "viewModes",
            ],
          },
          { id: "none", label: "Hidden", value: false },
        ],
      },
      {
        kind: "select",
        prop: "toolbarPosition",
        label: "Toolbar position",
        default: "top",
        values: list(["top", "Top"], ["bottom", "Bottom"]),
      },
      {
        kind: "select",
        prop: "timelineHeaderPosition",
        label: "Dates",
        default: "top",
        values: list(
          ["top", "Top"],
          ["bottom", "Bottom"],
          ["hidden", "Hidden"],
        ),
      },
    ],
  },
  {
    title: "Dependencies",
    options: [
      {
        kind: "switch",
        prop: "showDependencyLinks",
        label: "Show links",
        default: false,
      },
      {
        kind: "switch",
        prop: "allowDependencyEdit",
        label: "Create and remove links",
        hint: "Drag from a dot, click a line",
        default: false,
      },
      {
        kind: "select",
        prop: "autoSchedule",
        label: "When a task moves",
        default: "off",
        values: [
          { id: "off", label: "Only that task moves", value: false },
          { id: "push", label: "Push what overlaps", value: "push" },
          { id: "chain", label: "Move the whole chain", value: "chain" },
        ],
      },
      {
        kind: "select",
        prop: "linkShape",
        label: "Corners of the lines",
        default: "rounded",
        values: list(
          ["rounded", "Rounded"],
          ["square", "Square"],
          ["curved", "Curved"],
        ),
      },
      {
        kind: "switch",
        prop: "showCriticalPath",
        label: "Critical path",
        default: false,
      },
      {
        kind: "switch",
        prop: "showBaselines",
        label: "Original plan",
        default: false,
      },
    ],
  },
  {
    title: "Editing",
    options: [
      {
        kind: "switch",
        prop: "editMode",
        label: "Editing",
        hint: "Off makes everything read-only",
        default: true,
      },
      {
        kind: "switch",
        prop: "allowTaskMove",
        label: "Move tasks",
        default: true,
      },
      {
        kind: "switch",
        prop: "allowTaskResize",
        label: "Resize tasks",
        default: true,
      },
      {
        kind: "switch",
        prop: "allowProgressEdit",
        label: "Change progress",
        default: true,
      },
      {
        kind: "switch",
        prop: "allowRegroup",
        label: "Move to other groups",
        default: false,
      },
      {
        kind: "switch",
        prop: "allowRename",
        label: "Rename tasks",
        hint: "Double click or F2",
        default: false,
      },
      {
        kind: "select",
        prop: "selectionMode",
        label: "Selecting",
        default: "multiple",
        values: list(
          ["multiple", "Several, with Ctrl or Cmd"],
          ["single", "One task"],
          ["none", "Off"],
        ),
      },
      {
        kind: "select",
        prop: "snap",
        label: "Steps",
        default: "auto",
        values: [
          { id: "auto", label: "Automatic", value: "auto" },
          { id: "day", label: "Days", value: { unit: "day", step: 1 } },
          { id: "week", label: "Weeks", value: { unit: "week", step: 1 } },
          { id: "hour", label: "Hours", value: { unit: "hour", step: 1 } },
          {
            id: "quarter-hour",
            label: "15 minutes",
            value: { unit: "minute", step: 15 },
          },
          {
            id: "second",
            label: "Seconds",
            value: { unit: "second", step: 1 },
          },
          { id: "none", label: "None", value: "none" },
        ],
      },
    ],
  },
  {
    title: "Time",
    options: [
      {
        kind: "select",
        prop: "viewMode",
        label: "View",
        default: "month",
        values: list(
          ["second", "Seconds"],
          ["minute", "Minutes"],
          ["hour", "Hours"],
          ["day", "Days"],
          ["week", "Weeks"],
          ["month", "Months"],
          ["quarter", "Quarters"],
          ["year", "Years"],
        ),
      },
      {
        kind: "select",
        prop: "calendar",
        label: "Working days",
        default: "all",
        values: [
          { id: "all", label: "Every day", value: undefined },
          { id: "week", label: "Monday to Friday", value: {} },
          {
            id: "six",
            label: "Monday to Saturday",
            value: { workingDays: [1, 2, 3, 4, 5, 6] },
          },
        ],
      },
      {
        kind: "switch",
        prop: "infiniteScroll",
        label: "Endless scrolling",
        default: false,
      },
      {
        kind: "switch",
        prop: "allowZoom",
        label: "Zoom with the wheel",
        hint: "Hold Ctrl or Cmd",
        default: false,
      },
    ],
  },
];

export const OPTIONS = OPTION_GROUPS.flatMap(({ options }) => options);
