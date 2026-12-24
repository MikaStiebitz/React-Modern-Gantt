import { useMemo, type RefObject } from "react";
import {
  layoutGroup,
  type GroupLayout,
  type LayoutOptions,
} from "../core/layout";
import type { Task, TaskGroup } from "../types/core";
import { useVerticalWindow } from "./useVerticalWindow";

interface UseRowsOptions {
  /** The data as it is saved. Decides what is visible, and in which order. */
  groups: TaskGroup[];
  /** The data to draw. Differs from `groups` while something is dragged. */
  shown: TaskGroup[];
  filterTask?: (task: Task, group: TaskGroup) => boolean;
  sortTasks?: (a: Task, b: Task) => number;
  hideEmptyGroups: boolean;
  collapsedGroups: readonly string[];
  layout: Omit<LayoutOptions, "collapsed">;
  scrollRef: RefObject<HTMLElement | null>;
  /** Render only the rows that are in view. */
  isWindowed: boolean;
}

/**
 * Turns the data into rows: filters and sorts tasks and places their bars.
 *
 * The order comes from the saved data. A bar that is being dragged therefore
 * never jumps to another row or disappears because of its preliminary dates.
 */
export function useRows(options: UseRowsOptions) {
  const { groups, shown, filterTask, sortTasks, hideEmptyGroups } = options;
  const { collapsedGroups, scrollRef, isWindowed } = options;

  const view = useMemo(() => {
    const positions = new Map<string, Map<string, number>>();
    const visible = new Set<string>();
    const empty = new Set<string>();
    groups.forEach((group) => {
      let tasks = group.tasks;
      if (filterTask) tasks = tasks.filter((task) => filterTask(task, group));
      if (sortTasks) tasks = [...tasks].sort(sortTasks);
      if (tasks.length === 0) empty.add(group.id);
      if (!filterTask && !sortTasks) return;
      tasks.forEach(({ id }) => visible.add(id));
      positions.set(group.id, new Map(tasks.map(({ id }, i) => [id, i])));
    });
    return {
      positions,
      visible,
      empty,
      isChanged: Boolean(filterTask || sortTasks),
      // Groups without a change keep their object, and with it their row.
      cache: new WeakMap<TaskGroup, TaskGroup>(),
    };
  }, [groups, filterTask, sortTasks]);

  const rows = useMemo(() => {
    const kept = hideEmptyGroups
      ? shown.filter(({ id, tasks }) => tasks.length > 0 && !view.empty.has(id))
      : shown;
    if (!view.isChanged) return kept;
    return kept.map((group) => {
      const cached = view.cache.get(group);
      if (cached) return cached;
      const order = view.positions.get(group.id);
      // A task from another group is dropped at the end.
      const place = ({ id }: Task) => order?.get(id) ?? Infinity;
      const tasks = group.tasks.filter(({ id }) => view.visible.has(id));
      const indexed = tasks.map((task, i) => ({ task, at: place(task), i }));
      indexed.sort((a, b) => (a.at === b.at ? a.i - b.i : a.at - b.at));
      const next = { ...group, tasks: indexed.map(({ task }) => task) };
      view.cache.set(group, next);
      return next;
    });
  }, [shown, view, hideEmptyGroups]);

  const { scale, layout, rowHeight, endDateMode, labels } = options.layout;
  const { laneHeader, minBarWidth } = options.layout;
  const layoutCache = useMemo(
    () => ({
      options: {
        scale,
        layout,
        rowHeight,
        endDateMode,
        labels,
        laneHeader,
        minBarWidth,
      },
      entries: new WeakMap<TaskGroup, GroupLayout>(),
    }),
    [scale, layout, rowHeight, endDateMode, labels, laneHeader, minBarWidth],
  );
  const layouts = useMemo(
    () =>
      rows.map((group) => {
        const collapsed =
          layoutCache.options.layout === "tree" &&
          collapsedGroups.includes(group.id);
        const cached = layoutCache.entries.get(group);
        if (cached && cached.collapsed === collapsed) return cached;
        const next = layoutGroup(group, { ...layoutCache.options, collapsed });
        layoutCache.entries.set(group, next);
        return next;
      }),
    [rows, layoutCache, collapsedGroups],
  );

  const rowWindow = useVerticalWindow(scrollRef, isWindowed);
  const isRowVisible = useMemo(() => {
    if (!rowWindow) return undefined;
    let top = 0;
    const visible = layouts.map(({ height }) => {
      const isShown = top + height >= rowWindow.from && top <= rowWindow.to;
      top += height;
      return isShown;
    });
    return (index: number) => visible[index];
  }, [layouts, rowWindow]);

  return { rows, layouts, isRowVisible };
}
