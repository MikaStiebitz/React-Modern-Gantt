import type { DependencyType } from "../types/core";
import type { ViewMode } from "../types/enums";

/** Every word the chart shows or reads out. */
export interface GanttTexts {
  // Around the chart
  title: string;
  resources: string;
  today: string;
  noTasks: string;
  noMatches: string;
  viewMode: string;
  viewModes: Record<ViewMode, string>;
  earlier: string;
  later: string;
  zoomIn: string;
  zoomOut: string;
  showEverything: string;
  resizeList: string;

  // Dates in the header, when `dateFormats` does not set them
  week: (week: number) => string;
  quarter: (quarter: number) => string;

  // Fields of a task, in the tooltip and as column headers
  group: string;
  date: string;
  start: string;
  end: string;
  duration: string;
  progress: string;
  done: string;
  predecessors: string;
  slack: string;
  deadline: string;

  // Lengths of time
  days: (days: number) => string;
  workingDays: (days: number) => string;
  hours: (hours: number) => string;
  minutes: (minutes: number) => string;
  seconds: (seconds: number) => string;

  // Tasks and groups
  unnamedTask: string;
  unnamedGroup: string;
  taskCount: (count: number) => string;
  expand: (group: string) => string;
  collapse: (group: string) => string;
  groupProgress: (group: string, percent: number) => string;
  /** One sentence for screen readers. */
  describeTask: (task: {
    name: string;
    /** The same as `end` for a single day. */
    start: string;
    end: string;
    percent?: number;
    isMilestone: boolean;
    isLate: boolean;
  }) => string;

  // While editing
  moving: string;
  changingStart: string;
  changingEnd: string;
  progressHandle: string;
  heldBack: (names: string[]) => string;
  notAllowed: string;
  outsideLimits: (name: string) => string;
  deleted: (name: string) => string;
  rename: (name: string) => string;

  // Links
  linkHints: Record<DependencyType, (from: string, to: string) => string>;
  linkBefore: string;
  linkAfter: string;
  linkCircle: string;
  linkSelectFirst: string;
  linkCreated: (from: string, to: string) => string;
  linkRemoved: string;
  linkLabel: (from: string, to: string) => string;
  removeLink: (from: string, to: string) => string;

  /** Read out for a focused task. The keys come from `shortcuts`. */
  keyboardHelp: (keys: {
    move: string[];
    resize: string[];
    link: string[];
    rename: string[];
  }) => string;
}

/** Own words for some of the texts. The rest stays as it is. */
export type GanttTextsInput = Partial<
  Omit<GanttTexts, "viewModes" | "linkHints">
> & {
  viewModes?: Partial<GanttTexts["viewModes"]>;
  linkHints?: Partial<GanttTexts["linkHints"]>;
};
