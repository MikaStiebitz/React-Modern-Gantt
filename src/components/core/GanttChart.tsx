import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { isWeekend } from "date-fns";
import { DAY_MS, toDate } from "../../core/dates";
import { resolveNudge } from "../../core/drag";
import {
  DEFAULT_ROW_HEIGHT,
  LABEL_HEIGHT,
  layoutGroup,
  type GanttLayout,
  type GroupLayout,
} from "../../core/layout";
import {
  resolveLinks,
  routeLink,
  withDependency,
  withoutDependency,
  type ResolvedLink,
} from "../../core/links";
import {
  DEFAULT_UNIT_WIDTH,
  getBaseRange,
  getTaskRange,
} from "../../core/range";
import { getTaskSpan } from "../../core/normalize";
import {
  createsCycle,
  getCriticalPath,
  pushDependents,
} from "../../core/schedule";
import { EXACT, getStepMs, resolveSnap } from "../../core/snap";
import { createTimeScale, type WeekStart } from "../../core/timeScale";
import {
  getListInsets,
  prefersReducedMotion,
  useInstanceId,
  useIsomorphicLayoutEffect,
  useLatest,
  useNow,
  useSystemDarkMode,
} from "../../hooks/internal";
import {
  applyChange,
  replaceTask,
  useTaskData,
  type ScheduleOptions,
  type TaskChange,
} from "../../hooks/useTaskData";
import { useTaskDrag, type DragPreview } from "../../hooks/useTaskDrag";
import { useTimeline } from "../../hooks/useTimeline";
import { useVerticalWindow } from "../../hooks/useVerticalWindow";
import { ExportService } from "../../services/ExportService";
import { getPaperColor } from "../../services/exportImage";
import { themeToCssVariables } from "../../themes";
import {
  ViewMode,
  type DependencyLink,
  type DependencyType,
  type ExportOptions,
  type GanttChartProps,
  type GanttChartRef,
  type GanttToolbarItem,
  type Task,
  type TaskGroup,
} from "../../types";
import { describeTask, hasBands, resolveLocale } from "../../utils/format";
import GanttRow from "../task/GanttRow";
import { resolveColumns } from "../task/columns";
import TaskList from "../task/TaskList";
import { DependencyLinks, MarkerLine, TimelineHeader } from "../timeline";
import { Tooltip, ViewModeSelector } from "../ui";
import { STANDARD_VIEW_MODES } from "../ui/ViewModeSelector";
import Toolbar from "./Toolbar";

const NO_TASKS: GanttChartProps["tasks"] = [];
const DEFAULT_TOOLBAR: readonly GanttToolbarItem[] = [
  "title",
  "spacer",
  "viewModes",
];
const ROW_HEIGHTS = { compact: 34, comfortable: 40, spacious: 52 };
const MIN_UNIT_WIDTH = 6;
const MAX_UNIT_WIDTH = 800;
/** From this many tasks on, only the visible ones are in the DOM. */
const VIRTUALIZE_FROM = 200;
/** Says what a link would do before it is created. */
const LINK_HINTS: Record<DependencyType, (a: string, b: string) => string> = {
  FS: (a, b) => `${b} starts after ${a}`,
  SS: (a, b) => `${b} starts together with ${a}, or later`,
  FF: (a, b) => `${b} ends together with ${a}, or later`,
  SF: (a, b) => `${b} ends after ${a} starts`,
};
/** Snap steps wider than this are bridged by following the pointer. */
const SMOOTH_FROM = 24;

const classNames = (...names: (string | false | null | undefined)[]) =>
  names.filter(Boolean).join(" ");

const px = (value: number | string) =>
  typeof value === "number" ? `${value}px` : value;

/**
 * Interactive Gantt chart.
 *
 * Time and pixels are converted by one `TimeScale` (see `core/timeScale.ts`).
 * Everything below draws what that scale says and keeps no positions itself.
 */
export const GanttChart = forwardRef<GanttChartRef, GanttChartProps>(
  (props, ref) => {
    const {
      tasks: tasksProp = NO_TASKS,
      startDate,
      endDate,
      title = "Project Timeline",
      currentDate,
      showCurrentDateMarker = true,
      todayLabel,
      editMode = true,
      allowProgressEdit = true,
      allowTaskResize = true,
      allowTaskMove = true,
      headerLabel = "Resources",
      showProgress = false,
      darkMode = false,
      colorMode,
      theme = "default",
      locale,
      styles = {},
      viewMode = ViewMode.MONTH,
      viewModes,
      showTimelineHeader = true,
      smoothDragging,
      movementThreshold = 3,
      animationSpeed = 0.25,
      minuteStep = 5,
      secondStep = 5,
      infiniteScroll = false,
      onTimelineExtend,
      focusMode = true,
      showDependencyLinks = false,
      dependencyLinks,
      renderTaskList,
      renderTask,
      tooltip,
      renderTooltip,
      renderViewModeSelector,
      renderHeader,
      renderTimelineHeader,
      getTaskColor,
      onTaskUpdate,
      onTasksChange,
      onTaskRegroup,
      onTaskCreate,
      onTaskDelete,
      onDependencyCreate,
      onDependencyDelete,
      onVisibleRangeChange,
      onTaskClick,
      onTaskSelect,
      onTaskDoubleClick,
      onGroupClick,
      onViewModeChange,
      fontSize,
      density = "comfortable",
      rowHeight = ROW_HEIGHTS[density] ?? DEFAULT_ROW_HEIGHT,
      toolbar = DEFAULT_TOOLBAR,
      toolbarPosition = "top",
      taskListPosition = "left",
      columns: columnsProp,
      timelineHeaderPosition = "top",
      taskLabels = "inside",
      stackTasks = false,
      layout: layoutProp,
      collapsedGroups: controlledCollapsed,
      defaultCollapsedGroups,
      onCollapsedGroupsChange,
      timeStep,
      snap: snapProp,
      endDateMode = "auto",
      weekStartsOn: weekStartsOnProp,
      unitWidth: unitWidthProp,
      allowZoom = false,
      allowRegroup = false,
      allowDependencyEdit = false,
      autoSchedule = false,
      showBaselines = false,
      showCriticalPath = false,
      highlightWeekends = true,
      markers,
      taskListWidth,
      emptyState,
      maxHeight,
    } = props;

    const rootRef = useRef<HTMLDivElement>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const gridRef = useRef<HTMLDivElement>(null);
    const instanceId = useInstanceId();

    const systemDark = useSystemDarkMode(colorMode === "system");
    const isDark = colorMode ? colorMode === "dark" || systemDark : darkMode;
    const layout: GanttLayout =
      layoutProp ?? (stackTasks ? "stacked" : "packed");
    const isTree = layout === "tree";
    const isInline = taskListPosition === "inline";
    const hasList = taskListPosition === "left" || taskListPosition === "right";
    const dateLocale = resolveLocale(locale);
    const weekStartsOn = (weekStartsOnProp ??
      dateLocale?.options?.weekStartsOn ??
      1) as WeekStart;

    // ---- State ------------------------------------------------------------

    const [groups, setGroups] = useTaskData(tasksProp);
    const [activeMode, setActiveMode] = useState(viewMode as ViewMode);
    const [zoom, setZoom] = useState(1);
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    const [isAutoScrolling, setIsAutoScrolling] = useState(false);
    const [exporting, setExporting] = useState<{
      includeToday?: boolean;
    } | null>(null);
    const isExporting = exporting !== null;
    const [announcement, setAnnouncement] = useState("");
    const [ownCollapsed, setOwnCollapsed] = useState<string[]>(
      defaultCollapsedGroups ?? [],
    );
    const [hover, setHover] = useState<{
      taskId: string;
      x: number;
      y: number;
    } | null>(null);

    const [lastModeProp, setLastModeProp] = useState(viewMode);
    if (lastModeProp !== viewMode) {
      setLastModeProp(viewMode);
      setActiveMode(viewMode as ViewMode);
      setZoom(1);
    }

    const collapsedGroups = controlledCollapsed ?? ownCollapsed;

    // ---- Time scale -------------------------------------------------------

    const start = startDate === undefined ? null : toDate(startDate);
    const end = endDate === undefined ? null : toDate(endDate);
    const startTime = start?.getTime() ?? null;
    const endTime = end?.getTime() ?? null;
    const now = useNow(
      currentDate === undefined ? null : toDate(currentDate),
      activeMode === ViewMode.SECOND ? 1_000 : 60_000,
    );
    // Only an empty chart depends on the current time.
    const emptyAnchor = groups.some((group) => group.tasks.length > 0)
      ? 0
      : now.getTime();

    const baseRange = useMemo(
      () =>
        getBaseRange(groups, {
          startDate: startTime === null ? null : new Date(startTime),
          endDate: endTime === null ? null : new Date(endTime),
          now: new Date(emptyAnchor),
          viewMode: activeMode,
          minuteStep,
          secondStep,
          weekStartsOn,
          endDateMode,
        }),
      [
        groups,
        startTime,
        endTime,
        emptyAnchor,
        activeMode,
        minuteStep,
        secondStep,
        weekStartsOn,
        endDateMode,
      ],
    );

    const defaultUnitWidth = unitWidthProp ?? DEFAULT_UNIT_WIDTH[activeMode];
    const timeline = useTimeline({
      scrollRef,
      listRef,
      viewMode: activeMode,
      baseRange,
      controlledStart: startTime,
      controlledEnd: endTime,
      unitWidth: Math.max(MIN_UNIT_WIDTH, defaultUnitWidth * zoom),
      stretch:
        !infiniteScroll &&
        endTime !== null &&
        unitWidthProp === undefined &&
        zoom === 1,
      minuteStep,
      secondStep,
      weekStartsOn,
      infinite: infiniteScroll,
      now,
      focusNow: focusMode,
      renderAll: isExporting,
      onExtend: onTimelineExtend,
      onVisibleRangeChange,
    });
    const { scale, visible } = timeline;

    // ---- Links ------------------------------------------------------------

    const links = useMemo(
      () =>
        showDependencyLinks || autoSchedule || showCriticalPath
          ? resolveLinks(groups, dependencyLinks)
          : [],
      [
        groups,
        dependencyLinks,
        showDependencyLinks,
        autoSchedule,
        showCriticalPath,
      ],
    );
    const linked = useMemo(
      () =>
        new Set(
          showDependencyLinks
            ? links
                .filter(({ type }) => type.startsWith("F"))
                .map(({ from }) => from)
            : [],
        ),
      [showDependencyLinks, links],
    );
    const schedule = useMemo(
      (): ScheduleOptions | null =>
        autoSchedule
          ? {
              mode: autoSchedule === "chain" ? "chain" : "push",
              links,
              endDateMode,
            }
          : null,
      [autoSchedule, links, endDateMode],
    );

    // ---- Changes ----------------------------------------------------------

    // The same words in the tooltip and for screen readers.
    const describeOptions = useMemo(
      () => ({ endDateMode, viewMode: activeMode, locale: dateLocale }),
      [endDateMode, activeMode, dateLocale],
    );

    const commit = (change: TaskChange, rules = schedule) => {
      const { from, to = from } = change;
      const result = applyChange(groups, change, rules, endDateMode);
      setGroups(result.groups);
      setAnnouncement(describeTask(result.task, describeOptions));
      if (from === to) onTaskUpdate?.(from, result.task);
      else onTaskRegroup?.(result.task, from, to);
      result.others.forEach(({ groupId, task }) =>
        onTaskUpdate?.(groupId, task),
      );
      onTasksChange?.(result.groups);
    };

    const findTask = (id: string) => {
      for (const group of groups) {
        const task = group.tasks.find((other) => other.id === id);
        if (task) return { group, task };
      }
      return null;
    };
    const getName = (id: string) => findTask(id)?.task.name ?? id;

    const createLink = (link: DependencyLink) => {
      const target = findTask(link.to);
      if (!target) return;
      const { from, to, type = "FS", lag = 0 } = link;
      const others = links.filter((old) => old.from !== from || old.to !== to);
      commit(
        { task: withDependency(target.task, link), from: target.group.id },
        // The new link counts right away.
        schedule && {
          ...schedule,
          links: [...others, { from, to, type, lag }],
        },
      );
      setAnnouncement(`${getName(link.from)} linked to ${target.task.name}`);
      onDependencyCreate?.(link);
    };

    const removeLink = (link: ResolvedLink) => {
      const target = findTask(link.to);
      const next = target && withoutDependency(target.task, link.from);
      // Links from the `dependencyLinks` prop belong to the parent component.
      if (
        target &&
        next &&
        next.dependencies?.length !== target.task.dependencies?.length
      ) {
        const result = replaceTask(groups, next, target.group.id);
        setGroups(result);
        onTaskUpdate?.(target.group.id, next);
        onTasksChange?.(result);
      }
      setAnnouncement("Link removed");
      onDependencyDelete?.(link);
    };

    const { unitWidth } = scale;
    const snap = useMemo(
      () =>
        resolveSnap(snapProp, activeMode, {
          minuteStep,
          secondStep,
          timeStep,
          unitWidth,
        }),
      [snapProp, activeMode, minuteStep, secondStep, timeStep, unitWidth],
    );
    // Between two wide steps the bar follows the pointer. Narrow ones feel
    // smooth anyway, and there the bar shows exactly what the tooltip says.
    const isWideStep = () => {
      const from = scale.start;
      const stepMs = getStepMs(snap) ?? snap.step * DAY_MS;
      const width = scale.dateToX(new Date(from.getTime() + stepMs));
      return snap === EXACT || width > SMOOTH_FROM;
    };
    const canLink = editMode && showDependencyLinks && allowDependencyEdit;
    const isLinkAllowed = (link: DependencyLink) =>
      !createsCycle(
        link,
        links.filter(({ from, to }) => from !== link.from || to !== link.to),
      );

    /** Selected tasks move together with the one that is dragged. */
    const toChange = useCallback(
      (change: DragPreview): TaskChange => ({
        task: change.task,
        from: change.fromGroupId,
        to: change.toGroupId,
        together: {
          ids: selected.has(change.task.id) ? selected : [],
          steps: change.type === "move" ? change.steps : 0,
          snap: change.snap,
        },
      }),
      [selected],
    );
    const drag = useTaskDrag({
      gridRef,
      scrollRef,
      listRef,
      scale,
      snap,
      endDateMode,
      bounds: infiniteScroll ? null : scale,
      smooth: smoothDragging ?? isWideStep(),
      threshold: movementThreshold,
      allowRegroup,
      onCommit: (change) => commit(toChange(change)),
      onLink: createLink,
      canLink: (link) => isLinkAllowed(link),
      onDraw: (groupId, from, to) =>
        onTaskCreate?.(groupId, { startDate: from, endDate: to }),
      onAutoScroll: setIsAutoScrolling,
    });
    const { preview, draw, link: linkPreview } = drag;

    // While dragging, the chart shows what releasing the pointer would do.
    const shownGroups = useMemo(
      () =>
        preview
          ? applyChange(
              groups,
              toChange(preview),
              preview.type === "progress" ? null : schedule,
              endDateMode,
            ).groups
          : groups,
      [groups, preview, schedule, toChange, endDateMode],
    );

    const critical = useMemo(
      () =>
        showCriticalPath
          ? new Set(getCriticalPath(shownGroups, { links, endDateMode }))
          : null,
      [showCriticalPath, shownGroups, links, endDateMode],
    );

    // ---- Layout -----------------------------------------------------------

    // Groups that did not change keep their layout object, and with it their
    // rendered row.
    const layoutCache = useMemo(
      () => ({
        options: {
          scale,
          layout,
          rowHeight,
          endDateMode,
          labels: taskLabels,
          laneHeader: isInline,
        },
        entries: new WeakMap<TaskGroup, GroupLayout>(),
      }),
      [scale, layout, rowHeight, endDateMode, taskLabels, isInline],
    );
    const layouts = useMemo(
      () =>
        shownGroups.map((group) => {
          const collapsed = isTree && collapsedGroups.includes(group.id);
          const cached = layoutCache.entries.get(group);
          if (cached && cached.collapsed === collapsed) return cached;
          const next = layoutGroup(group, {
            ...layoutCache.options,
            collapsed,
          });
          layoutCache.entries.set(group, next);
          return next;
        }),
      [shownGroups, layoutCache, isTree, collapsedGroups],
    );

    const taskCount = useMemo(
      () => groups.reduce((sum, group) => sum + group.tasks.length, 0),
      [groups],
    );
    const virtualize = taskCount >= VIRTUALIZE_FROM && !isExporting;
    const rowWindow = useVerticalWindow(
      scrollRef,
      virtualize && maxHeight !== undefined,
    );
    const rowIsVisible = useMemo(() => {
      if (!rowWindow) return undefined;
      let top = 0;
      const shown = layouts.map(({ height }) => {
        const isShown = top + height >= rowWindow.from && top <= rowWindow.to;
        top += height;
        return isShown;
      });
      return (index: number) => shown[index];
    }, [layouts, rowWindow]);

    const columns = useMemo(
      () => resolveColumns(columnsProp, describeOptions),
      [columnsProp, describeOptions],
    );

    const units = useMemo(
      () => scale.unitsBetween(visible.from, visible.to),
      [scale, visible],
    );
    const todayX = scale.dateToX(now);
    const todayIndex =
      now >= scale.start && now < scale.end
        ? Math.floor(todayX / scale.unitWidth)
        : -1;

    const weekends = useMemo(() => {
      if (!highlightWeekends) return [];
      if (activeMode === ViewMode.DAY) {
        return units
          .filter((unit) => isWeekend(unit.start))
          .map(({ x, width }) => ({ x, width }));
      }
      if (activeMode !== ViewMode.HOUR && activeMode !== ViewMode.WEEK) {
        return [];
      }
      const first = units[0];
      const last = units[units.length - 1];
      if (!first) return [];
      const days = createTimeScale({
        viewMode: ViewMode.DAY,
        start: first.start,
        end: last.end,
        unitWidth: 1,
      });
      return days
        .unitsBetween(0, days.width)
        .filter((day) => isWeekend(day.start))
        .map((day) => {
          const x = scale.dateToX(day.start);
          return { x, width: scale.dateToX(day.end) - x };
        });
    }, [highlightWeekends, activeMode, units, scale]);

    // ---- View mode and zoom -----------------------------------------------

    const availableModes = (
      Array.isArray(viewModes) ? viewModes : STANDARD_VIEW_MODES
    ) as ViewMode[];
    const showSelector = viewModes !== false && availableModes.length > 0;

    const changeViewMode = (mode: ViewMode) => {
      if (mode === activeMode) return;
      setHover(null);
      setZoom(1);
      setActiveMode(mode);
      onViewModeChange?.(mode);
    };

    const zoomTo = (next: number, anchor?: number) => {
      const smallest = MIN_UNIT_WIDTH / defaultUnitWidth;
      const largest = MAX_UNIT_WIDTH / defaultUnitWidth;
      timeline.setZoomAnchor(anchor ?? timeline.getViewportWidth() / 2);
      setZoom(Math.min(largest, Math.max(smallest, next)));
    };

    const zoomToFit = () => {
      const width = timeline.getViewportWidth();
      const range = getTaskRange(groups, endDateMode);
      if (!range || width <= 0) return;
      // The finest view whose columns stay readable.
      const candidates = (showSelector ? availableModes : [activeMode]).map(
        (mode) => {
          const { unitCount } = createTimeScale({
            viewMode: mode,
            ...range,
            unitWidth: 1,
            minuteStep,
            secondStep,
            weekStartsOn,
          });
          return { mode, unitWidth: width / (unitCount + 1) };
        },
      );
      const best =
        candidates.find(
          ({ mode, unitWidth }) => unitWidth >= DEFAULT_UNIT_WIDTH[mode] * 0.55,
        ) ?? candidates[candidates.length - 1];
      const base = unitWidthProp ?? DEFAULT_UNIT_WIDTH[best.mode];
      if (best.mode !== activeMode) {
        setActiveMode(best.mode);
        onViewModeChange?.(best.mode);
      }
      setZoom(Math.min(MAX_UNIT_WIDTH, best.unitWidth) / base);
      const middle = (range.start.getTime() + range.end.getTime()) / 2;
      // After the new scale has been rendered.
      window.setTimeout(
        () => latestRef.current.scrollToDate(new Date(middle), false),
        0,
      );
    };

    const latestRef = useLatest({
      zoom,
      zoomTo,
      zoomToFit,
      layouts,
      isDark,
      scrollToDate: timeline.scrollToDate,
      now,
    });

    useEffect(() => {
      const element = scrollRef.current;
      if (!element || !allowZoom) return;
      const onWheel = (event: WheelEvent) => {
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        const rect = element.getBoundingClientRect();
        const list = getListInsets(element, listRef.current).left;
        const factor = Math.exp(-event.deltaY * 0.0025);
        latestRef.current.zoomTo(
          latestRef.current.zoom * factor,
          Math.max(0, event.clientX - rect.left - list),
        );
      };
      // React registers wheel listeners as passive, which cannot stop the page zoom.
      element.addEventListener("wheel", onWheel, { passive: false });
      return () => element.removeEventListener("wheel", onWheel);
    }, [allowZoom, latestRef]);

    // ---- Imperative API ---------------------------------------------------

    useImperativeHandle(ref, (): GanttChartRef => {
      /** Renders every column and task for the duration of an export. */
      const withFullChart = async <T,>(
        run: (element: HTMLElement) => Promise<T>,
        fallback: T,
        options: ExportOptions = {},
      ): Promise<T> => {
        const element = rootRef.current;
        if (!element) return fallback;
        flushSync(() => setExporting({ includeToday: options.includeToday }));
        try {
          return await run(element);
        } finally {
          setExporting(null);
        }
      };
      const withBackground = <T extends { backgroundColor?: string }>(
        options?: T,
      ) => ({
        ...options,
        backgroundColor:
          options?.backgroundColor ??
          getPaperColor(rootRef.current, latestRef.current.isDark),
      });

      return {
        exportChart: (options) =>
          withFullChart(
            (element) => ExportService.export(element, withBackground(options)),
            { success: false, error: "Container element not available" },
            options,
          ),
        getDataUrl: (format, options) =>
          withFullChart<string | null>(
            (element) =>
              ExportService.getDataUrl(
                element,
                format,
                withBackground(options),
              ),
            null,
            options,
          ),
        getBlob: (format, options) =>
          withFullChart<Blob | null>(
            (element) =>
              ExportService.getBlob(element, format, withBackground(options)),
            null,
            options,
          ),
        copyToClipboard: (options) =>
          withFullChart(
            (element) =>
              ExportService.copyToClipboard(element, withBackground(options)),
            false,
            options,
          ),
        getContainerElement: () => rootRef.current,
        scrollToDate: (date) => {
          const target = toDate(date);
          if (target) latestRef.current.scrollToDate(target);
        },
        scrollToToday: () =>
          latestRef.current.scrollToDate(latestRef.current.now),
        scrollToTask: (taskId) => {
          let top = 0;
          for (const group of latestRef.current.layouts) {
            const box = group.boxes.find(({ task }) => task.id === taskId);
            if (box) {
              const { startDate: from, endDate: to } = box.task;
              const middle = (from.getTime() + to.getTime()) / 2;
              latestRef.current.scrollToDate(new Date(middle));
              const element = scrollRef.current;
              if (element) {
                element.scrollTop = Math.max(
                  0,
                  top + box.top - element.clientHeight / 2,
                );
              }
              return;
            }
            top += group.height;
          }
        },
        zoomIn: () => latestRef.current.zoomTo(latestRef.current.zoom * 1.25),
        zoomOut: () => latestRef.current.zoomTo(latestRef.current.zoom / 1.25),
        resetZoom: () => latestRef.current.zoomTo(1),
        zoomToFit: () => latestRef.current.zoomToFit(),
        getVisibleRange: timeline.getVisibleRange,
      };
    }, [latestRef, timeline.getVisibleRange]);

    // ---- Interaction ------------------------------------------------------

    const selectTask = (task: Task, additive: boolean) => {
      const isSelected = !selected.has(task.id);
      const next = new Set(additive ? selected : []);
      if (isSelected) next.add(task.id);
      else next.delete(task.id);
      setSelected(next);

      groups.forEach((group) =>
        group.tasks.forEach((other) => {
          if (other.id !== task.id && selected.has(other.id) && !additive) {
            onTaskSelect?.(other, false);
          }
        }),
      );
      onTaskSelect?.(task, isSelected);
    };

    const activateTask = (task: Task, group: TaskGroup, additive: boolean) => {
      onTaskClick?.(task, group);
      selectTask(task, additive);
    };

    const nudge = (
      task: Task,
      group: TaskGroup,
      event: React.KeyboardEvent,
    ) => {
      const type = event.shiftKey ? "resize-right" : "move";
      const allowed = event.shiftKey ? allowTaskResize : allowTaskMove;
      if (!editMode || !allowed || task.locked) return;
      if (event.shiftKey && task.milestone) return;
      const { task: next, ...shift } = resolveNudge(
        task,
        type,
        event.key === "ArrowRight" ? 1 : -1,
        snap,
        endDateMode,
      );
      if (next === task) return;
      event.preventDefault();
      commit({
        task: next,
        from: group.id,
        together: {
          ids: selected.has(task.id) ? selected : [],
          ...shift,
          steps: type === "move" ? shift.steps : 0,
        },
      });
    };

    /** Keyboard: links the selected tasks to the focused one, or unlinks them. */
    const toggleLinks = (task: Task) => {
      if (!canLink || task.locked) return;
      const from = [...selected].find((id) => id !== task.id);
      if (!from) {
        setAnnouncement("Select the task that comes first, then press L here");
        return;
      }
      const existing = links.find((l) => l.from === from && l.to === task.id);
      if (existing) removeLink(existing);
      else if (isLinkAllowed({ from, to: task.id })) {
        createLink({ from, to: task.id, type: "FS" });
      } else setAnnouncement("This link would close a circle");
    };

    const deleteTask = (task: Task, group: TaskGroup) => {
      if (!onTaskDelete || !editMode || task.locked) return;
      const next = groups.map((other) =>
        other.id === group.id
          ? { ...other, tasks: other.tasks.filter(({ id }) => id !== task.id) }
          : other,
      );
      setGroups(next);
      setHover(null);
      setAnnouncement(`${task.name} deleted`);
      onTaskDelete(task, group);
      onTasksChange?.(next);
    };

    const focusNeighbour = (event: React.KeyboardEvent, offset: number) => {
      const bars = [
        ...(gridRef.current?.querySelectorAll<HTMLElement>("[data-task-id]") ??
          []),
      ];
      const index = bars.indexOf(event.currentTarget as HTMLElement);
      const next = bars[index + offset];
      if (!next) return;
      event.preventDefault();
      next.focus();
    };

    const handleKeyDown = (
      event: React.KeyboardEvent,
      task: Task,
      group: TaskGroup,
    ) => {
      switch (event.key) {
        case "Enter":
        case " ":
          event.preventDefault();
          activateTask(task, group, event.ctrlKey || event.metaKey);
          break;
        case "ArrowLeft":
        case "ArrowRight":
          nudge(task, group, event);
          break;
        case "ArrowDown":
          focusNeighbour(event, 1);
          break;
        case "ArrowUp":
          focusNeighbour(event, -1);
          break;
        case "Delete":
        case "Backspace":
          deleteTask(task, group);
          break;
        case "l":
        case "L":
          if (!event.ctrlKey && !event.metaKey && !event.altKey) {
            toggleLinks(task);
          }
          break;
        case "Escape":
          setHover(null);
          setSelected(new Set());
          break;
      }
    };

    const handleHover = (
      event: React.SyntheticEvent | null,
      task: Task | null,
    ) => {
      const root = rootRef.current;
      if (!event || !task || !root) {
        setHover(null);
        return;
      }
      const bar = event.currentTarget.getBoundingClientRect();
      const origin = root.getBoundingClientRect();
      const pointer =
        event.type === "focus"
          ? bar.left + Math.min(bar.width / 2, 120)
          : (event as React.MouseEvent).clientX;
      setHover({
        taskId: task.id,
        x: pointer - origin.left,
        // The name above a slim bar stays readable.
        y: bar.top - origin.top - (taskLabels === "above" ? LABEL_HEIGHT : 0),
      });
    };

    // The row callbacks above change on every render. Stable wrappers keep the
    // rows that are not affected by a drag from rendering again.
    const handlersRef = useLatest({
      activateTask,
      handleKeyDown,
      handleHover,
      onTaskDoubleClick,
      wasDragged: drag.wasDragged,
    });
    const [rowHandlers] = useState(() => ({
      onHover: (event: React.SyntheticEvent | null, task: Task | null) =>
        handlersRef.current.handleHover(event, task),
      onClick: (event: React.MouseEvent, task: Task, group: TaskGroup) => {
        if (handlersRef.current.wasDragged()) return;
        handlersRef.current.activateTask(
          task,
          group,
          event.ctrlKey || event.metaKey,
        );
      },
      onDoubleClick: (_event: React.MouseEvent, task: Task) =>
        handlersRef.current.onTaskDoubleClick?.(task),
      onKeyDown: (event: React.KeyboardEvent, task: Task, group: TaskGroup) =>
        handlersRef.current.handleKeyDown(event, task, group),
    }));

    const toggleGroup = (group: TaskGroup) => {
      const next = collapsedGroups.includes(group.id)
        ? collapsedGroups.filter((id) => id !== group.id)
        : [...collapsedGroups, group.id];
      setOwnCollapsed(next);
      onCollapsedGroupsChange?.(next);
    };

    // ---- Tooltip ----------------------------------------------------------

    const [tooltipBox, setTooltipBox] = useState({ left: 0, top: 0 });
    // While dragging, the task as it would be saved, after all rules.
    const placed = useMemo(() => {
      const id = preview?.task.id ?? hover?.taskId;
      if (id === undefined) return null;
      for (const group of shownGroups) {
        const task = group.tasks.find((other) => other.id === id);
        if (task) return { group, task };
      }
      return null;
    }, [preview, hover, shownGroups]);
    const tooltipTask = tooltip === false ? null : (placed?.task ?? null);

    /** Predecessors that push a dragged task back. */
    const heldBy = useMemo(() => {
      if (!preview || !placed || !schedule || preview.type === "progress") {
        return [];
      }
      const wanted = getTaskSpan(preview.task, endDateMode);
      const actual = getTaskSpan(placed.task, endDateMode);
      if (wanted.start.getTime() === actual.start.getTime()) return [];
      const moved = replaceTask(shownGroups, preview.task, placed.group.id);
      const all = moved.flatMap(({ tasks }) => tasks);
      return links
        .filter(
          (link) =>
            link.to === preview.task.id &&
            pushDependents(moved, link.to, { links: [link], endDateMode })
              .length > 0,
        )
        .flatMap(({ from }) => all.find(({ id }) => id === from) ?? []);
    }, [preview, placed, schedule, shownGroups, links, endDateMode]);

    /** Where the dragged task would be saved, drawn through the whole chart. */
    const guide = useMemo(() => {
      if (!preview || !placed || preview.type === "progress") return null;
      const span = getTaskSpan(placed.task, endDateMode);
      const x = scale.dateToX(span.start);
      return { x, width: scale.dateToX(span.end) - x };
    }, [preview, placed, scale, endDateMode]);
    useIsomorphicLayoutEffect(() => {
      const root = rootRef.current;
      const dragged = preview ?? linkPreview;
      if (!root || (!dragged && !hover)) return;
      const origin = root.getBoundingClientRect();
      const x = dragged ? dragged.pointer.clientX - origin.left : hover!.x;
      const y = dragged ? dragged.pointer.clientY - origin.top - 16 : hover!.y;
      const element = root.querySelector<HTMLElement>(":scope > .rmg-tooltip");
      const width = element?.offsetWidth ?? 0;
      const height = element?.offsetHeight ?? 0;
      const above = origin.top + y - height - 8;
      const left = Math.max(
        8,
        Math.min(origin.width - width - 8, x - width / 2),
      );
      const top = above > 8 ? y - height - 8 : y + (dragged ? 44 : 40);
      setTooltipBox((old) =>
        old.left === left && old.top === top ? old : { left, top },
      );
    }, [preview, linkPreview, hover, tooltipTask]);

    // ---- Render -----------------------------------------------------------

    const bandsShown = showTimelineHeader && hasBands(activeMode);
    const columnsWidth = columns.reduce((sum, { width }) => sum + width, 0);
    const listWidth =
      taskListWidth ??
      (columnsWidth > 0 ? (isTree ? 210 : 160) + columnsWidth : undefined);
    const rootStyle = {
      fontSize,
      "--gantt-unit-width": `${scale.unitWidth}px`,
      "--rmg-row-height": `${rowHeight}px`,
      "--rmg-header-rows": bandsShown ? 2 : 1,
      ...(listWidth === undefined
        ? null
        : { "--rmg-task-list-width": px(listWidth) }),
      "--rmg-animation-speed": Math.max(0, Math.min(1, animationSpeed)),
      ...(typeof theme === "object" ? themeToCssVariables(theme) : null),
    } as React.CSSProperties;

    const renderChartHeader = () => {
      if (renderHeader) {
        return renderHeader({
          title,
          darkMode: isDark,
          viewMode: activeMode,
          onViewModeChange: changeViewMode,
          showViewModeSelector: showSelector,
        });
      }
      if (!toolbar || toolbar.length === 0) return null;
      if (toolbar === DEFAULT_TOOLBAR && !title && !showSelector) return null;
      const selector = {
        activeMode,
        onChange: changeViewMode,
        darkMode: isDark,
        availableModes,
      };
      const page = (direction: -1 | 1) => {
        const range = timeline.getVisibleRange();
        if (!range) return;
        const span = range.end.getTime() - range.start.getTime();
        const middle = range.start.getTime() + span / 2;
        timeline.scrollToDate(new Date(middle + direction * span * 0.75));
      };
      return (
        <Toolbar
          items={toolbar}
          title={title}
          className={styles.header}
          titleClassName={styles.title}
          todayLabel={todayLabel ?? "Today"}
          viewModes={
            !showSelector ? null : renderViewModeSelector ? (
              renderViewModeSelector(selector)
            ) : (
              <ViewModeSelector {...selector} />
            )
          }
          onToday={() => timeline.scrollToDate(now)}
          onPage={page}
          onZoom={(factor) => zoomTo(zoom * factor)}
          onFit={zoomToFit}
        />
      );
    };

    const renderLinkPreview = () => {
      if (!linkPreview) return null;
      let top = 0;
      for (const { boxes, height } of layouts) {
        const box = boxes.find(({ task }) => task.id === linkPreview.from);
        if (box) {
          const isEnd = linkPreview.fromSide === "end";
          const points = routeLink(
            {
              x: isEnd ? box.x + box.width : box.x,
              y: top + box.top + box.height / 2,
              side: linkPreview.fromSide,
            },
            {
              x: linkPreview.x,
              y: linkPreview.y,
              side: linkPreview.link?.type[1] === "F" ? "end" : "start",
            },
            rowHeight,
          );
          const isInvalid = linkPreview.link && !linkPreview.isAllowed;
          return (
            <svg className="rmg-dependency-links rmg-link-preview" aria-hidden>
              <polyline
                points={points.join(" ")}
                className={isInvalid ? "rmg-link-invalid" : undefined}
              />
              <circle cx={linkPreview.x} cy={linkPreview.y} r="4" />
            </svg>
          );
        }
        top += height;
      }
      return null;
    };

    const renderMarkers = () =>
      markers?.map((marker, index) => {
        const from = toDate(marker.date);
        if (!from) return null;
        const to = marker.endDate ? toDate(marker.endDate) : null;
        const x = scale.dateToX(from);
        const style = marker.color
          ? ({ "--rmg-marker-color": marker.color } as React.CSSProperties)
          : undefined;
        return to ? (
          <div
            key={marker.id ?? index}
            className="rmg-marker-range"
            style={{
              ...style,
              left: `${x}px`,
              width: `${scale.dateToX(to) - x}px`,
            }}
          >
            {marker.label && (
              <span className="rmg-marker-range-label">{marker.label}</span>
            )}
          </div>
        ) : (
          <MarkerLine
            key={marker.id ?? index}
            x={x}
            label={marker.label}
            className="rmg-today-marker rmg-marker"
            style={style}
          />
        );
      });

    return (
      <div
        ref={rootRef}
        className={classNames(
          "rmg-gantt-chart",
          isDark && "rmg-dark",
          (preview || linkPreview) && "rmg-is-dragging",
          linkPreview && "rmg-is-linking",
          isExporting && "rmg-exporting",
          prefersReducedMotion() && "rmg-reduced-motion",
          styles.container,
        )}
        style={rootStyle}
        data-testid="gantt-chart"
        data-rmg-component="gantt-chart"
        data-rmg-theme={typeof theme === "string" ? theme : "custom"}
        data-view-mode={activeMode}
        data-layout={layout}
        data-task-list={taskListPosition}
        data-timeline-header={timelineHeaderPosition}
        data-toolbar={toolbarPosition}
        data-task-labels={taskLabels}
      >
        {toolbarPosition === "top" && renderChartHeader()}

        <div
          ref={scrollRef}
          className={classNames(
            "rmg-container",
            isAutoScrolling && "rmg-auto-scrolling",
          )}
          data-rmg-component="container"
          style={
            maxHeight === undefined ? undefined : { maxHeight: px(maxHeight) }
          }
        >
          {!hasList ? null : renderTaskList ? (
            <div
              ref={listRef}
              className="rmg-task-list-custom"
              data-side={taskListPosition}
            >
              {renderTaskList({
                tasks: shownGroups,
                headerLabel,
                onGroupClick,
                viewMode: activeMode,
              })}
            </div>
          ) : (
            <TaskList
              listRef={listRef}
              showIcon
              tasks={shownGroups}
              layouts={layouts}
              layout={layout}
              rowHeight={rowHeight}
              headerLabel={headerLabel}
              onGroupClick={onGroupClick}
              onTaskClick={(task) =>
                timeline.scrollToDate(
                  new Date(
                    (task.startDate.getTime() + task.endDate.getTime()) / 2,
                  ),
                )
              }
              collapsedGroups={collapsedGroups}
              onToggleGroup={toggleGroup}
              className={styles.taskList}
              viewMode={activeMode}
              showTimelineHeader={showTimelineHeader}
              hasBands={bandsShown}
              isVisible={rowIsVisible}
              columns={columns}
              side={taskListPosition}
            />
          )}

          <div
            className="rmg-timeline-container"
            data-rmg-component="timeline-container"
          >
            <div
              className="rmg-timeline-content"
              style={{ width: `${scale.width}px` }}
              data-rmg-component="timeline-content"
            >
              {timelineHeaderPosition ===
              "hidden" ? null : renderTimelineHeader ? (
                renderTimelineHeader({
                  timeUnits: scale
                    .unitsBetween(0, scale.width)
                    .map((unit) => unit.start),
                  currentUnitIndex: todayIndex,
                  viewMode: activeMode,
                  locale: locale ?? "default",
                  unitWidth: scale.unitWidth,
                })
              ) : (
                <TimelineHeader
                  units={units}
                  width={scale.width}
                  unitWidth={scale.unitWidth}
                  viewMode={activeMode}
                  currentIndex={
                    exporting?.includeToday === false ? -1 : todayIndex
                  }
                  highlight={guide}
                  locale={dateLocale}
                  showBands={bandsShown}
                  className={styles.timeline}
                />
              )}

              <div
                ref={gridRef}
                className="rmg-timeline-grid"
                data-rmg-component="timeline-grid"
                data-view-mode={activeMode}
              >
                {weekends.map(({ x, width }) => (
                  <div
                    key={x}
                    className="rmg-weekend"
                    style={{ left: `${x}px`, width: `${width}px` }}
                  />
                ))}
                {guide && (
                  <div
                    className="rmg-drag-guide"
                    style={{ left: `${guide.x}px`, width: `${guide.width}px` }}
                  />
                )}
                {renderMarkers()}

                {layouts.map((groupLayout, index) => {
                  const { group } = groupLayout;
                  const isDrawing = draw?.groupId === group.id;
                  let drawn = null;
                  if (draw && isDrawing) {
                    const range = getTaskRange(
                      [{ ...group, tasks: [{ id: "", name: "", ...draw }] }],
                      endDateMode,
                    )!;
                    const x = scale.dateToX(range.start);
                    drawn = { x, width: scale.dateToX(range.end) - x };
                  }
                  if (rowIsVisible && !rowIsVisible(index)) {
                    return (
                      <div
                        key={group.id}
                        className="rmg-task-row"
                        style={{ height: `${groupLayout.height}px` }}
                        data-drop-group={group.id}
                      />
                    );
                  }
                  return (
                    <GanttRow
                      key={group.id}
                      layout={groupLayout}
                      preview={preview?.toGroupId === group.id ? preview : null}
                      draw={drawn}
                      visible={virtualize ? visible : null}
                      isTree={isTree}
                      isDropTarget={
                        preview !== null &&
                        preview.toGroupId === group.id &&
                        preview.toGroupId !== preview.fromGroupId
                      }
                      rowHeight={rowHeight}
                      hoveredTaskId={
                        hover && group.tasks.some((t) => t.id === hover.taskId)
                          ? hover.taskId
                          : null
                      }
                      selected={selected}
                      critical={critical}
                      editMode={editMode}
                      allowProgressEdit={allowProgressEdit}
                      allowTaskResize={allowTaskResize}
                      allowTaskMove={allowTaskMove}
                      showProgress={showProgress}
                      allowLinking={canLink}
                      linked={linked}
                      showBaselines={showBaselines}
                      labels={taskLabels}
                      showName={isInline}
                      onGroupClick={isInline ? onGroupClick : undefined}
                      onToggleGroup={isInline ? toggleGroup : undefined}
                      instanceId={instanceId}
                      className={styles.taskRow}
                      itemClassName={styles.taskItem}
                      describeOptions={describeOptions}
                      getTaskColor={getTaskColor}
                      renderTask={renderTask}
                      onDragStart={drag.startDrag}
                      onDrawStart={
                        onTaskCreate && editMode ? drag.startDraw : undefined
                      }
                      {...rowHandlers}
                    />
                  );
                })}

                {layouts.length === 0 && (
                  <div className="rmg-empty">
                    <div className="rmg-empty-content">
                      {emptyState ?? "No tasks yet"}
                    </div>
                  </div>
                )}

                {showDependencyLinks && (
                  <DependencyLinks
                    links={links}
                    layouts={layouts}
                    rowHeight={rowHeight}
                    critical={critical}
                    activeTaskId={preview?.task.id ?? hover?.taskId ?? null}
                    instanceId={instanceId}
                    getName={getName}
                    onRemove={canLink ? removeLink : undefined}
                  />
                )}
                {renderLinkPreview()}

                {(exporting?.includeToday ?? showCurrentDateMarker) &&
                  todayIndex >= 0 && (
                    <MarkerLine
                      x={todayX}
                      label={todayLabel}
                      className={classNames(
                        "rmg-today-marker",
                        styles.todayMarker,
                      )}
                      testId="today-marker"
                    />
                  )}
              </div>
            </div>
          </div>
        </div>

        {toolbarPosition === "bottom" && renderChartHeader()}

        {tooltipTask && !linkPreview && (
          <Tooltip
            task={tooltipTask}
            position={{ x: tooltipBox.left, y: tooltipBox.top }}
            dragType={
              preview && preview.type !== "progress" ? preview.type : null
            }
            showProgress={showProgress}
            className={styles.tooltip}
            viewMode={activeMode}
            group={placed?.group}
            endDateMode={endDateMode}
            items={tooltip || undefined}
            heldBy={heldBy}
            getTaskName={getName}
            locale={locale}
            renderTooltip={renderTooltip}
          />
        )}

        {linkPreview?.link && (
          <div
            className={classNames(
              "rmg-tooltip rmg-link-hint",
              !linkPreview.isAllowed && "rmg-link-hint-invalid",
            )}
            style={{ left: `${tooltipBox.left}px`, top: `${tooltipBox.top}px` }}
          >
            {linkPreview.isAllowed
              ? LINK_HINTS[linkPreview.link.type](
                  getName(linkPreview.link.from),
                  getName(linkPreview.link.to),
                )
              : "This link would close a circle"}
          </div>
        )}

        {editMode && (
          <span id={`${instanceId}-help`} className="rmg-sr-only">
            Arrow left and right move the task. Shift with arrow left and right
            changes its end.
            {canLink &&
              " Select a task, then press L on another one to link or unlink them."}
          </span>
        )}
        <span className="rmg-sr-only" aria-live="polite">
          {announcement}
        </span>
      </div>
    );
  },
);

GanttChart.displayName = "GanttChart";

export default GanttChart;
