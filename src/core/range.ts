import type { TaskGroup } from "../types/core";
import { ViewMode } from "../types/enums";
import { getTaskSpan, type EndDateMode } from "./normalize";
import { addUnits, startOfUnit, type WeekStart } from "./timeScale";

export interface DateRange {
  start: Date;
  end: Date;
}

/** Columns a chart renders at most. Longer ranges slide along while scrolling. */
export const MAX_UNITS = 10_000;

export const DEFAULT_UNIT_WIDTH: Record<ViewMode, number> = {
  [ViewMode.SECOND]: 72,
  [ViewMode.MINUTE]: 60,
  [ViewMode.HOUR]: 80,
  [ViewMode.DAY]: 50,
  [ViewMode.WEEK]: 80,
  [ViewMode.MONTH]: 150,
  [ViewMode.QUARTER]: 180,
  [ViewMode.YEAR]: 200,
};

/** Empty columns before the first and after the last task. */
const PADDING: Record<ViewMode, number> = {
  [ViewMode.SECOND]: 3,
  [ViewMode.MINUTE]: 3,
  [ViewMode.HOUR]: 2,
  [ViewMode.DAY]: 2,
  [ViewMode.WEEK]: 1,
  [ViewMode.MONTH]: 0,
  [ViewMode.QUARTER]: 0,
  [ViewMode.YEAR]: 0,
};

/** Earliest start and latest end of all tasks, or null without tasks. */
export function getTaskRange(
  groups: readonly TaskGroup[],
  endDateMode?: EndDateMode,
): DateRange | null {
  let start = Infinity;
  let end = -Infinity;
  groups.forEach((group) =>
    group.tasks.forEach((task) => {
      const span = getTaskSpan(task, endDateMode);
      start = Math.min(start, span.start.getTime());
      end = Math.max(end, span.end.getTime());
    }),
  );
  return start === Infinity
    ? null
    : { start: new Date(start), end: new Date(end) };
}

interface BaseRangeOptions {
  startDate: Date | null;
  endDate: Date | null;
  now: Date;
  viewMode: ViewMode;
  minuteStep: number;
  secondStep?: number;
  weekStartsOn: WeekStart;
  endDateMode?: EndDateMode;
}

/** The range a chart shows before anyone scrolls. */
export function getBaseRange(
  groups: readonly TaskGroup[],
  options: BaseRangeOptions,
): DateRange {
  const { startDate, endDate, viewMode, minuteStep, secondStep, weekStartsOn } =
    options;
  const tasks = getTaskRange(groups, options.endDateMode);
  const pad = PADDING[viewMode] ?? 0;
  const anchor = tasks?.start ?? endDate ?? options.now;

  const start =
    startDate ??
    addUnits(
      startOfUnit(anchor, viewMode, minuteStep, weekStartsOn, secondStep),
      tasks ? -pad : -2,
      viewMode,
      minuteStep,
      secondStep,
    );
  const end =
    endDate ??
    addUnits(
      tasks && tasks.end > start ? tasks.end : start,
      tasks ? pad : 6,
      viewMode,
      minuteStep,
      secondStep,
    );
  return { start, end: end > start ? end : addUnits(start, 1, viewMode) };
}
