import type { Task, TaskGroup } from "../types/core";
import { isLate, toLimitEnd } from "./limits";
import { getTaskSpan, type EndDateMode } from "./normalize";
import type { TimeScale } from "./timeScale";

/**
 * - `"packed"`: tasks that do not overlap share a row.
 * - `"stacked"`: every task has its own row.
 * - `"tree"`: like stacked, with a collapsible summary row per group and the
 *   task names in the list on the left.
 */
export type GanttLayout = "packed" | "stacked" | "tree";

/**
 * Where the name of a task goes. `"inside"` is the default; `"above"` puts it
 * over a slim bar, `"outside"` next to the bar when it does not fit.
 */
export type GanttTaskLabels = "inside" | "above" | "outside" | "none";

/** Space for names above the bars. */
export const LABEL_HEIGHT = 18;
/** Height of a group name that is shown inside the timeline. */
export const LANE_HEADER_HEIGHT = 32;
export const DEFAULT_ROW_HEIGHT = 40;
/** Space above and below the rows of a group (packed and stacked layout). */
export const GROUP_PADDING = 10;
/** Gap between a bar and the edge of its row. */
const BAR_INSET = 4;
/** Bars never get narrower than this, so short tasks stay clickable. */
export const MIN_BAR_WIDTH = 8;

export interface TaskBox {
  task: Task;
  row: number;
  x: number;
  width: number;
  /** Relative to the top of the group. */
  top: number;
  height: number;
  /** Where the task was planned to be. */
  baseline: { x: number; width: number } | null;
  /** The end of the last day that is still in time. */
  deadline: { x: number; isLate: boolean } | null;
}

export interface GroupLayout {
  group: TaskGroup;
  boxes: TaskBox[];
  rowCount: number;
  height: number;
  /** Where the first row starts. */
  bodyTop: number;
  collapsed: boolean;
  /** Extent of all tasks in the group, or null when it is empty. */
  summary: { x: number; width: number; percent: number } | null;
}

export interface LayoutOptions {
  scale: TimeScale;
  layout?: GanttLayout;
  rowHeight?: number;
  endDateMode?: EndDateMode;
  collapsed?: boolean;
  /** Default: `"inside"` */
  labels?: GanttTaskLabels;
  /** Leaves room for the name of the group above its first row. */
  laneHeader?: boolean;
  /** Bars never get narrower than this. Default: 8 */
  minBarWidth?: number;
}

export function getBarHeight(
  rowHeight: number,
  labels: GanttTaskLabels = "inside",
): number {
  const space = rowHeight - 2 * BAR_INSET;
  return labels === "above"
    ? Math.min(14, Math.max(8, space - LABEL_HEIGHT))
    : Math.max(8, space);
}

export function getGroupHeight(
  rowCount: number,
  rowHeight = DEFAULT_ROW_HEIGHT,
): number {
  return Math.max(1, rowCount) * rowHeight + 2 * GROUP_PADDING;
}

function getSummary(boxes: Omit<TaskBox, "row" | "top">[]) {
  if (boxes.length === 0) return null;
  let left = Infinity;
  let right = -Infinity;
  let total = 0;
  let done = 0;
  for (const { x, width, task } of boxes) {
    left = Math.min(left, x);
    right = Math.max(right, x + width);
    // Long tasks weigh more than short ones.
    total += width;
    done += width * Math.min(100, Math.max(0, task.percent ?? 0));
  }
  return { x: left, width: right - left, percent: Math.round(done / total) };
}

export function layoutGroup(
  group: TaskGroup,
  {
    scale,
    layout = "packed",
    rowHeight = DEFAULT_ROW_HEIGHT,
    endDateMode = "auto",
    collapsed = false,
    labels = "inside",
    laneHeader = false,
    minBarWidth = MIN_BAR_WIDTH,
  }: LayoutOptions,
): GroupLayout {
  const height = getBarHeight(rowHeight, labels);
  const bars = group.tasks.map((task) => {
    const span = getTaskSpan(task, endDateMode);
    const x = scale.dateToX(span.start);
    const exact = scale.dateToX(span.end) - x;
    let baseline: TaskBox["baseline"] = null;
    if (task.baseline) {
      const plan = getTaskSpan(task.baseline, endDateMode);
      const planX = scale.dateToX(plan.start);
      baseline = { x: planX, width: scale.dateToX(plan.end) - planX };
    }
    const deadline = task.deadline
      ? {
          x: scale.dateToX(toLimitEnd(task.deadline, endDateMode)),
          isLate: isLate(task, span, endDateMode),
        }
      : null;
    const width = Math.max(minBarWidth, exact);
    return { task, x, width, height, baseline, deadline };
  });

  const isTree = layout === "tree";
  const header = laneHeader && !isTree ? LANE_HEADER_HEIGHT : 0;
  const firstRowTop = isTree ? rowHeight : GROUP_PADDING + header;
  const inset =
    labels === "above"
      ? (rowHeight - height - LABEL_HEIGHT) / 2 + LABEL_HEIGHT
      : (rowHeight - height) / 2;
  const boxes: TaskBox[] = [];
  let rowCount: number;

  if (layout === "packed") {
    // Right edge of the last bar in every row.
    const rowEnds: number[] = [];
    [...bars]
      .sort((a, b) => a.x - b.x)
      .forEach((bar) => {
        let row = rowEnds.findIndex((end) => end <= bar.x + 0.5);
        if (row === -1) row = rowEnds.length;
        // A name above its bar must not run into the next one.
        const room =
          labels === "above"
            ? Math.max(bar.width, String(bar.task.name).length * 7 + 12)
            : bar.width;
        rowEnds[row] = bar.x + room;
        const top = firstRowTop + row * rowHeight + inset;
        boxes.push({ ...bar, row, top });
      });
    rowCount = rowEnds.length;
  } else {
    bars.forEach((bar, row) => {
      boxes.push({ ...bar, row, top: firstRowTop + row * rowHeight + inset });
    });
    rowCount = bars.length;
  }

  const hidden = isTree && collapsed;
  return {
    group,
    boxes: hidden ? [] : boxes,
    rowCount,
    height: isTree
      ? rowHeight * (1 + (hidden ? 0 : rowCount))
      : getGroupHeight(rowCount, rowHeight) + header,
    bodyTop: firstRowTop,
    collapsed: hidden,
    summary: getSummary(bars),
  };
}
