import type React from "react";
import type { Locale } from "date-fns";
import type { EndDateMode } from "../core/normalize";
import type { GanttLayout, GanttTaskLabels } from "../core/layout";
import type { SnapOption } from "../core/snap";
import type { WeekStart } from "../core/timeScale";
import type { GanttThemeName, GanttThemeTokens } from "../themes";
import type {
  DateInput,
  DependencyLink,
  GanttStyles,
  Task,
  TaskGroup,
  TaskGroupInput,
} from "./core";
import type { ViewMode } from "./enums";

/** Which part of a bar is being dragged. */
export type TaskDragType =
  | "move"
  | "resize-left"
  | "resize-right"
  | "progress"
  | "link-start"
  | "link-end";

/** A view mode, as enum member or as plain string. */
export type ViewModeInput = ViewMode | `${ViewMode}`;

/** Drawn as a vertical line, or as a shaded range when `endDate` is set. */
export interface GanttMarker {
  id?: string;
  date: DateInput;
  endDate?: DateInput;
  label?: string;
  /** Any CSS colour. */
  color?: string;
}

/**
 * A part of the toolbar: one of the built-in controls, or any React node.
 * `"spacer"` pushes everything after it to the other side.
 */
export type GanttToolbarItem =
  | "title"
  | "spacer"
  | "viewModes"
  | "today"
  | "navigation"
  | "zoom"
  | "fit"
  | React.ReactElement;

export interface GanttColumnDefinition {
  id: string;
  header: React.ReactNode;
  /** In pixels. Default: 90 */
  width?: number;
  align?: "left" | "right" | "center";
  /** `task` is null in rows that stand for a whole group. */
  render: (props: { task: Task | null; group: TaskGroup }) => React.ReactNode;
}

/** An extra column of the list: a built-in one, or your own. */
export type GanttColumn =
  | "start"
  | "end"
  | "duration"
  | "progress"
  | "predecessors"
  | GanttColumnDefinition;

export interface TaskListRenderProps {
  tasks: TaskGroup[];
  headerLabel?: string;
  onGroupClick?: (group: TaskGroup) => void;
  viewMode: ViewMode;
}

export interface TaskRenderProps {
  task: Task;
  leftPx: number;
  widthPx: number;
  topPx: number;
  isHovered: boolean;
  isDragging: boolean;
  editMode: boolean;
  showProgress?: boolean;
}

export interface TooltipRenderProps {
  task: Task;
  group?: TaskGroup;
  position: { x: number; y: number };
  dragType: "move" | "resize-left" | "resize-right" | null;
  startDate: Date;
  endDate: Date;
  viewMode: ViewMode;
  /** Start, end and length as text, as precise as the current view. */
  start: string;
  end: string;
  duration: string;
  /** Tasks that keep a dragged task from moving further. */
  heldBy: Task[];
  /** The rows of the built-in tooltip, to put into your own frame. */
  rows: React.ReactNode;
}

/** An own row in the tooltip. Nothing is shown when `render` returns null. */
export interface GanttTooltipRow {
  id: string;
  label: string;
  render: (props: { task: Task; group?: TaskGroup }) => React.ReactNode;
}

export type GanttTooltipItem =
  | "group"
  | "start"
  | "end"
  | "duration"
  | "progress"
  | "predecessors"
  | GanttTooltipRow;

export interface ViewModeSelectorRenderProps {
  activeMode: ViewMode;
  onChange: (mode: ViewMode) => void;
  darkMode: boolean;
  availableModes?: ViewMode[];
}

export interface HeaderRenderProps {
  title: string;
  darkMode: boolean;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  showViewModeSelector: boolean;
}

export interface TimelineHeaderRenderProps {
  timeUnits: Date[];
  currentUnitIndex: number;
  viewMode: ViewMode;
  locale: string | Locale;
  unitWidth: number;
}

export interface TaskColorProps {
  task: Task;
  isHovered: boolean;
  isDragging: boolean;
}

// Component props
export interface GanttChartProps {
  /**
   * Task groups to show. Dates can be `Date` objects, ISO strings or timestamps.
   */
  tasks: TaskGroupInput[];
  /** First visible date. Derived from the tasks when omitted. */
  startDate?: DateInput;
  /** Last visible date. Derived from the tasks when omitted. */
  endDate?: DateInput;
  title?: string;
  /** The date that counts as "now". Default: the current time, updated every minute. */
  currentDate?: DateInput;
  showCurrentDateMarker?: boolean;
  /** Text on the line for today. Without it, the date itself is highlighted. */
  todayLabel?: string;
  editMode?: boolean; // Global master switch for all editing (default: true)
  allowProgressEdit?: boolean; // Allow progress bar editing (default: true, requires editMode=true)
  allowTaskResize?: boolean; // Allow task resizing (default: true, requires editMode=true)
  allowTaskMove?: boolean; // Allow task movement (default: true, requires editMode=true)
  headerLabel?: string;
  showProgress?: boolean;
  darkMode?: boolean;
  locale?: string | Locale;
  styles?: GanttStyles;
  /**
   * A built-in theme (`"glass"`, `"aurora"`, `"minimal"`, `"soft"`, `"contrast"`,
   * `"blueprint"`), or an object with your own design tokens.
   */
  theme?: GanttThemeName | Partial<GanttThemeTokens>;
  /** Light, dark, or following the system setting. Overrides `darkMode`. */
  colorMode?: "light" | "dark" | "system";
  viewMode?: ViewModeInput;

  // Updated ViewMode configuration
  viewModes?: ViewModeInput[] | false; // Array of allowed modes, or false to hide selector

  // Timeline header configuration
  showTimelineHeader?: boolean; // Show the hierarchical header (month/year in week view). Default: true

  smoothDragging?: boolean;
  movementThreshold?: number;
  animationSpeed?: number;
  minuteStep?: number; // For minute view granularity (e.g., 5, 10, 15 minutes)
  /** Seconds per column in the second view. Default: 5 */
  secondStep?: number;

  // Infinite scroll feature
  infiniteScroll?: boolean; // Enable automatic timeline extension
  onTimelineExtend?: (
    direction: "left" | "right",
    newStartDate: Date,
    newEndDate: Date,
  ) => void;

  // Focus mode - automatically scroll to show "now" when switching view modes
  focusMode?: boolean; // Default: true

  // Dependency visualization - draws SVG arrows between tasks linked via task.dependencies[]
  showDependencyLinks?: boolean; // Default: false
  /**
   * Explicit dependency links or "auto" to derive them automatically.
   *
   * - `DependencyLink[]` — array of `{ from: taskId, to: taskId }` pairs.
   *   Merged with any `task.dependencies[]` already set on individual tasks.
   * - `"auto"` — each TaskGroup's tasks are chained chronologically
   *   (end of task[n] → start of task[n+1], sorted by startDate).
   *   Also falls back to `task.dependencies[]` on individual tasks.
   */
  dependencyLinks?: DependencyLink[] | "auto";

  // Custom rendering functions
  renderTaskList?: (props: TaskListRenderProps) => React.ReactNode;
  renderTask?: (props: TaskRenderProps) => React.ReactNode;
  renderTooltip?: (props: TooltipRenderProps) => React.ReactNode;
  renderViewModeSelector?: (
    props: ViewModeSelectorRenderProps,
  ) => React.ReactNode;
  renderHeader?: (props: HeaderRenderProps) => React.ReactNode;
  renderTimelineHeader?: (props: TimelineHeaderRenderProps) => React.ReactNode;
  getTaskColor?: (props: TaskColorProps) => {
    backgroundColor: string;
    borderColor?: string;
    textColor?: string;
  };

  // Event handlers
  /** Called once per changed task. */
  onTaskUpdate?: (groupId: string, updatedTask: Task) => void;
  /**
   * Called with the complete new data after every change, so that
   * `<GanttChart tasks={tasks} onTasksChange={setTasks} />` is all you need.
   */
  onTasksChange?: (tasks: TaskGroup[]) => void;
  /** Called after a task was dropped into another group (see `allowRegroup`). */
  onTaskRegroup?: (task: Task, fromGroupId: string, toGroupId: string) => void;
  /** Called when a range was drawn on an empty row. Enables drawing. */
  onTaskCreate?: (
    groupId: string,
    range: { startDate: Date; endDate: Date },
  ) => void;
  /** Called when Delete is pressed on a task. Enables deleting. */
  onTaskDelete?: (task: Task, group: TaskGroup) => void;
  onDependencyCreate?: (link: DependencyLink) => void;
  onDependencyDelete?: (link: DependencyLink) => void;
  /** Called with the visible time range after scrolling, zooming or resizing. */
  onVisibleRangeChange?: (range: { start: Date; end: Date }) => void;
  onTaskClick?: (task: Task, group: TaskGroup) => void;
  onTaskSelect?: (task: Task, isSelected: boolean) => void;
  onTaskDoubleClick?: (task: Task) => void;
  onGroupClick?: (group: TaskGroup) => void;
  onViewModeChange?: (viewMode: ViewMode) => void;

  // Visual customization
  fontSize?: string;
  rowHeight?: number;
  /**
   * Place every task on its own row inside its group instead of packing
   * non-overlapping tasks onto shared rows. Rows follow the order of `group.tasks`.
   * Default: false
   */
  stackTasks?: boolean;
  /**
   * How tasks are arranged: `"packed"` (default), `"stacked"` (same as
   * `stackTasks`) or `"tree"` with collapsible groups and task names on the left.
   */
  layout?: GanttLayout;
  /**
   * Controls above the chart, in this order.
   * Default: `["title", "spacer", "viewModes"]`. `false` hides the toolbar.
   */
  toolbar?: readonly GanttToolbarItem[] | false;
  toolbarPosition?: "top" | "bottom";
  /**
   * Where the groups are listed. `"inline"` writes their names into the
   * timeline, which leaves the full width to the bars. Default: `"left"`
   */
  taskListPosition?: "left" | "right" | "inline" | "hidden";
  /** Extra columns of the list, next to the name. */
  columns?: readonly GanttColumn[];
  /** Where the dates are shown. Default: `"top"` */
  timelineHeaderPosition?: "top" | "bottom" | "hidden";
  /** Where task names go. Default: `"inside"` the bar. */
  taskLabels?: GanttTaskLabels;
  /** Sets the row height. `rowHeight` wins. Default: `"comfortable"` */
  density?: "compact" | "comfortable" | "spacious";
  /** Ids of the collapsed groups in the tree layout, if you control them. */
  collapsedGroups?: string[];
  defaultCollapsedGroups?: string[];
  onCollapsedGroupsChange?: (groupIds: string[]) => void;
  /** Snap step in minutes for dragging. Shorthand for `snap`. */
  timeStep?: number;
  /**
   * Step that moved and resized tasks snap to. `"auto"` follows the view mode:
   * whole days from the day view up, below that round times that get finer the
   * further people zoom in. `"none"` turns snapping off.
   */
  snap?: SnapOption;
  /** Whether an `endDate` at midnight includes that day. Default: `"auto"`. */
  endDateMode?: EndDateMode;
  /** First day of the week, 0 = Sunday. Default: from `locale`, otherwise Monday. */
  weekStartsOn?: WeekStart;
  /** Width of one column in pixels. */
  unitWidth?: number;
  /** Lets people zoom with Ctrl/Cmd + mouse wheel. Default: false */
  allowZoom?: boolean;
  /** Lets people drag tasks into another group. Default: false */
  allowRegroup?: boolean;
  /**
   * Lets people connect tasks by dragging from the dot at either end of a bar,
   * and remove links by clicking them. The end leads to the next task, the
   * start comes from the one before. Needs `showDependencyLinks`. Default: false
   */
  allowDependencyEdit?: boolean;
  /**
   * What happens to linked tasks when a task moves:
   * - `false`: nothing (default)
   * - `"push"` or `true`: tasks that would break a link are moved later
   * - `"chain"`: all following tasks move along and keep their distance
   */
  autoSchedule?: boolean | "push" | "chain";
  /** Draws `task.baseline` below each bar to compare plan and reality. Default: false */
  showBaselines?: boolean;
  /** Highlights the chain of tasks that decides the end date. Default: false */
  showCriticalPath?: boolean;
  /** Shades Saturday and Sunday in the hour, day and week view. Default: true */
  highlightWeekends?: boolean;
  /** Extra vertical lines or shaded ranges, such as deadlines and holidays. */
  markers?: GanttMarker[];
  /** Width of the list on the left. Default: 168 (260 in the tree layout) */
  taskListWidth?: number | string;
  /**
   * Rows of the tooltip, in this order, or `false` for no tooltip. Use
   * `renderTooltip` to replace it. Default: start, end, duration and, with
   * `showProgress`, the progress
   */
  tooltip?: false | readonly GanttTooltipItem[];
  /** Shown instead of the rows when there are no groups. */
  emptyState?: React.ReactNode;
  maxHeight?: string | number; // Max height for the chart body (enables vertical scrolling with sticky headers)
}
export interface TaskRowProps {
  taskGroup: TaskGroup;
  startDate: Date;
  endDate: Date;
  totalMonths: number;
  monthWidth: number;
  editMode?: boolean; // Global master switch
  allowProgressEdit?: boolean; // Allow progress editing
  allowTaskResize?: boolean; // Allow task resizing
  allowTaskMove?: boolean; // Allow task movement
  showProgress?: boolean;
  className?: string;
  tooltipClassName?: string;
  smoothDragging?: boolean;
  movementThreshold?: number;
  animationSpeed?: number;
  onTaskUpdate?: (groupId: string, updatedTask: Task) => void;
  onTaskClick?: (task: Task, group: TaskGroup) => void;
  onTaskSelect?: (task: Task, isSelected: boolean) => void;
  onAutoScrollChange?: (isScrolling: boolean) => void;
  viewMode?: ViewMode;
  /** Place every task on its own row instead of packing non-overlapping tasks together */
  stackTasks?: boolean;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;

  // NEW: Infinite scroll support
  infiniteScroll?: boolean;
  onTimelineExtend?: (direction: "left" | "right") => void;

  // Custom render functions
  renderTask?: (props: TaskRenderProps) => React.ReactNode;
  renderTooltip?: (props: TooltipRenderProps) => React.ReactNode;
  getTaskColor?: (props: TaskColorProps) => {
    backgroundColor: string;
    borderColor?: string;
    textColor?: string;
  };
}

export interface TaskListProps {
  tasks: TaskGroup[];
  headerLabel?: string;
  showIcon?: boolean;
  showTaskCount?: boolean;
  showDescription?: boolean;
  rowHeight?: number;
  layout?: GanttLayout;
  collapsedGroups?: string[];
  onToggleGroup?: (group: TaskGroup) => void;
  onTaskClick?: (task: Task, group: TaskGroup) => void;
  className?: string;
  onGroupClick?: (group: TaskGroup) => void;
  viewMode?: ViewMode;
  /** Must match the GanttChart `stackTasks` setting so group heights line up */
  stackTasks?: boolean;
  showTimelineHeader?: boolean; // Pass through for styling adjustments
}

export interface TimelineProps {
  months: Date[];
  currentMonthIndex: number;
  locale?: string | Locale;
  className?: string;
  viewMode?: ViewMode;
  unitWidth?: number;
  showTimelineHeader?: boolean; // Show the hierarchical header (month/year). Default: true
}

export interface TaskItemProps {
  task: Task;
  leftPx: number;
  widthPx: number;
  topPx: number;
  isHovered: boolean;
  isDragging: boolean;
  editMode: boolean;
  allowProgressEdit?: boolean; // Allow progress editing
  allowTaskResize?: boolean; // Allow task resizing
  allowTaskMove?: boolean; // Allow task movement
  showProgress?: boolean;
  instanceId: string;
  className?: string;
  getTaskColor?: (props: TaskColorProps) => {
    backgroundColor: string;
    borderColor?: string;
    textColor?: string;
  };
  renderTask?: (props: TaskRenderProps) => React.ReactNode;
  /** Height of the bar in pixels. Default: `--rmg-task-height` */
  heightPx?: number;
  isSelected?: boolean;
  isCritical?: boolean;
  /** A link starts at the end of the bar, so names next to it keep clear. */
  hasOutgoingLink?: boolean;
  /** Where the name goes. Default: `"inside"` */
  labels?: GanttTaskLabels;
  /** Shows the dots that start a dependency link. */
  allowLinking?: boolean;
  /** Ends with another bar right next to them. The dots move inside there. */
  crowded?: { start: boolean; end: boolean };
  /** Text for screen readers. Default: the task name */
  ariaLabel?: string;
  /** Starts a drag. Covers mouse, touch and pen. */
  onPointerDown?: (
    event: React.PointerEvent,
    task: Task,
    type: TaskDragType,
  ) => void;
  onKeyDown?: (event: React.KeyboardEvent, task: Task) => void;
  onFocus?: (event: React.FocusEvent, task: Task) => void;
  onBlur?: () => void;
  onDoubleClick?: (event: React.MouseEvent, task: Task) => void;
  onMouseDown?: (
    event: React.MouseEvent,
    task: Task,
    type: "move" | "resize-left" | "resize-right",
  ) => void;
  onMouseEnter?: (event: React.MouseEvent, task: Task) => void;
  onMouseLeave?: () => void;
  onClick?: (event: React.MouseEvent, task: Task) => void;
  onProgressUpdate?: (task: Task, newPercent: number) => void;
}

export interface TooltipProps {
  task: Task;
  position: { x: number; y: number };
  dragType: "move" | "resize-left" | "resize-right" | null;
  taskId?: string;
  startDate?: Date;
  endDate?: Date;
  totalMonths?: number;
  monthWidth?: number;
  showProgress?: boolean;
  instanceId?: string;
  locale?: string | Locale;
  className?: string;
  viewMode?: ViewMode;
  group?: TaskGroup;
  endDateMode?: EndDateMode;
  /** Rows to show, in this order. */
  items?: readonly GanttTooltipItem[];
  heldBy?: Task[];
  getTaskName?: (taskId: string) => string;
  renderTooltip?: (props: TooltipRenderProps) => React.ReactNode;
}

export interface TodayMarkerProps {
  currentMonthIndex: number;
  height: number;
  label?: string;
  dayOfMonth?: number;
  className?: string;
  markerClass?: string;
  viewMode?: ViewMode;
  unitWidth?: number;
}

// Interaction states for custom hooks
export interface TaskInteraction {
  draggingTask: Task | null;
  dragType: "move" | "resize-left" | "resize-right" | null;
  dragStartX: number;
  hoveredTask: Task | null;
  tooltipPosition: { x: number; y: number };
  previewTask: Task | null;
}
