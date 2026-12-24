/** Anything the chart accepts as a date. Date-only strings mean local midnight. */
export type DateInput = Date | string | number;

export interface Task {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;
  /** Any CSS colour. */
  color?: string;
  /** Completion from 0 to 100. */
  percent?: number;
  /**
   * Predecessors of this task. A plain id means "starts after it has finished".
   * Other links use the notation of common planning tools: `"design:SS"` starts
   * together, `"design:FF"` finishes together, `"design:FS+2"` starts two days
   * after `design` has finished.
   */
  dependencies?: string[];
  /** Draws a diamond at `startDate` instead of a bar. */
  milestone?: boolean;
  /** The original plan, shown by `showBaselines`. */
  baseline?: { startDate: Date; endDate: Date };
  /** Excludes this task from dragging, resizing and progress editing. */
  locked?: boolean;
  /** The task cannot start before this date. */
  minDate?: Date;
  /** The task has to end by this date. A date without a time includes the day. */
  maxDate?: Date;
  /** Marked in the chart. Unlike `maxDate`, it may be missed. */
  deadline?: Date;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom fields are part of the public contract
  [key: string]: any;
}

export interface TaskGroup {
  id: string;
  name: string;
  description?: string;
  /** Plain text such as an emoji, or SVG markup. Unsafe markup is dropped. */
  icon?: string;
  tasks: Task[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom fields are part of the public contract
  [key: string]: any;
}

/** A task as you may pass it in: dates can also be ISO strings or timestamps. */
export interface TaskInput extends Omit<
  Task,
  "startDate" | "endDate" | "baseline" | "minDate" | "maxDate" | "deadline"
> {
  id: string;
  name: string;
  startDate: DateInput;
  /** Optional for milestones, which fall back to `startDate`. */
  endDate?: DateInput;
  baseline?: { startDate: DateInput; endDate: DateInput };
  minDate?: DateInput;
  maxDate?: DateInput;
  deadline?: DateInput;
}

export interface TaskGroupInput extends Omit<TaskGroup, "tasks"> {
  id: string;
  name: string;
  tasks: TaskInput[];
}

/**
 * Which ends of two tasks are tied together, named "from-to":
 * F = finish, S = start. `"FS"` is the usual "first this, then that".
 */
export type DependencyType = "FS" | "SS" | "FF" | "SF";

/** A dependency between two tasks, identified by task ID. */
export interface DependencyLink {
  from: string;
  to: string;
  /** Default: `"FS"` */
  type?: DependencyType;
  /** Days to wait. Negative values allow an overlap. Default: 0 */
  lag?: number;
}

export interface GanttStyles {
  container?: string;
  title?: string;
  header?: string;
  taskList?: string;
  timeline?: string;
  todayMarker?: string;
  taskRow?: string;
  taskItem?: string;
  tooltip?: string;
}
