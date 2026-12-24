import React, {
  forwardRef,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { createWorkCalendar } from "../../core/calendar";
import { DAY_MS, toDate } from "../../core/dates";
import {
  DEFAULT_ROW_HEIGHT,
  LABEL_HEIGHT,
  MIN_BAR_WIDTH,
  type GanttLayout,
} from "../../core/layout";
import { getTaskLimits } from "../../core/limits";
import { resolveLinks } from "../../core/links";
import { getTaskSpan, toEndDate } from "../../core/normalize";
import { DEFAULT_UNIT_WIDTH, getBaseRange } from "../../core/range";
import { getCriticalPath, getSlack } from "../../core/schedule";
import { EXACT, getStepMs, resolveSnap } from "../../core/snap";
import type { WeekStart } from "../../core/timeScale";
import {
  prefersReducedMotion,
  useInstanceId,
  useLatest,
  useNow,
  useStable,
  useSystemDarkMode,
} from "../../hooks/internal";
import { useChartHandle, type ExportState } from "../../hooks/useChartHandle";
import { useDragDetails } from "../../hooks/useDragDetails";
import { getRulesFor, useEditing } from "../../hooks/useEditing";
import { useRows } from "../../hooks/useRows";
import { useSelection } from "../../hooks/useSelection";
import {
  applyChange,
  findTask,
  useTaskData,
  type ChangeRules,
  type TaskChange,
} from "../../hooks/useTaskData";
import { useTaskDrag, type DragPreview } from "../../hooks/useTaskDrag";
import { useTaskKeys } from "../../hooks/useTaskKeys";
import { useTimeline } from "../../hooks/useTimeline";
import { useTooltipPosition } from "../../hooks/useTooltipPosition";
import { useZoom } from "../../hooks/useZoom";
import { themeToCssVariables } from "../../themes";
import {
  ViewMode,
  type GanttChartProps,
  type GanttChartRef,
  type GanttToolbarItem,
  type Task,
  type TaskEditAction,
  type TaskGroup,
} from "../../types";
import { hasBands, resolveLocale, resolveTexts } from "../../utils/format";
import { resolveShortcuts } from "../../utils/shortcuts";
import GanttRow from "../task/GanttRow";
import ListResizer from "../task/ListResizer";
import RenameField from "../task/RenameField";
import { resolveColumns } from "../task/columns";
import TaskList from "../task/TaskList";
import {
  DependencyLinks,
  FreeTime,
  LinkPreview,
  MarkerLine,
  Markers,
  TimelineHeader,
} from "../timeline";
import { Tooltip, ViewModeSelector } from "../ui";
import { STANDARD_VIEW_MODES } from "../ui/ViewModeSelector";
import Toolbar from "./Toolbar";

const NO_TASKS: GanttChartProps["tasks"] = [];
const NO_TUNING: NonNullable<GanttChartProps["tuning"]> = {};
const DEFAULT_TOOLBAR: readonly GanttToolbarItem[] = [
  "title",
  "spacer",
  "viewModes",
];
const ROW_HEIGHTS = { compact: 34, comfortable: 40, spacious: 52 };
/** Snap steps wider than this are bridged by following the pointer. */
const SMOOTH_FROM = 24;

const classNames = (...names: (string | false | null | undefined)[]) =>
  names.filter(Boolean).join(" ");

const px = (value: number | string) =>
  typeof value === "number" ? `${value}px` : value;

const getChangeType = (preview: DragPreview) =>
  preview.type === "progress"
    ? "progress"
    : preview.type !== "move"
      ? "resize"
      : preview.toGroupId === preview.fromGroupId
        ? "move"
        : "regroup";

const later = (a: Date | null, b: Date) => (a && a > b ? a : b);
const earlier = (a: Date | null, b: Date) => (a && a < b ? a : b);

/** Selected tasks that may move along with another one. */
const getMovable = (
  groups: TaskGroup[],
  ids: ReadonlySet<string>,
  can: (task: Task, group: TaskGroup, action: TaskEditAction) => boolean,
) =>
  groups.flatMap((group) =>
    group.tasks
      .filter((task) => ids.has(task.id) && can(task, group, "move"))
      .map(({ id }) => id),
  );

/**
 * Interactive Gantt chart.
 *
 * Time and pixels are converted by one `TimeScale` (see `core/timeScale.ts`).
 * Everything below draws what that scale says and keeps no positions itself.
 * This component only connects the parts: `useEditing` changes data, `useRows`
 * decides what is shown where, `useTaskDrag` and `useTaskKeys` take the input.
 */
export const GanttChart = forwardRef<GanttChartRef, GanttChartProps>(
  (props, ref) => {
    const {
      tasks: tasksProp = NO_TASKS,
      startDate,
      endDate,
      currentDate,
      showCurrentDateMarker = true,
      todayLabel,
      editMode = true,
      allowProgressEdit = true,
      allowTaskResize = true,
      allowTaskMove = true,
      showProgress = false,
      progressStep = 1,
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
      calendar: calendarProp,
      minDate,
      maxDate,
      texts: textsProp,
      dateFormats: dateFormatsProp,
      canEditTask,
      validateChange,
      allowRename = false,
      shortcuts: shortcutsProp,
      selectionMode = "multiple",
      selectedTaskIds,
      defaultSelectedTaskIds,
      onSelectionChange,
      onTaskContextMenu,
      filterTask,
      sortTasks,
      hideEmptyGroups = false,
      renderGroup,
      allowListResize = false,
      onTaskListWidthChange,
      linkShape,
      getLinkColor,
      tuning = NO_TUNING,
    } = props;
    const {
      minUnitWidth = 6,
      maxUnitWidth = 800,
      zoomStep = 1.25,
      minBarWidth = MIN_BAR_WIDTH,
      virtualizeFrom = 200,
      holdDelay = 280,
      edgeSize = 48,
      edgeSpeed = 1_100,
    } = tuning;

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

    const texts = useMemo(() => resolveTexts(textsProp), [textsProp]);
    const { title = texts.title, headerLabel = texts.resources } = props;
    const dateFormats = useStable(dateFormatsProp);
    const calendarOptions = useStable(calendarProp);
    const calendar = useMemo(
      () => (calendarOptions ? createWorkCalendar(calendarOptions) : null),
      [calendarOptions],
    );
    const ownShortcuts = useStable(shortcutsProp || undefined);
    const shortcuts = useMemo(
      () => resolveShortcuts(shortcutsProp === false ? false : ownShortcuts),
      [shortcutsProp, ownShortcuts],
    );

    // ---- State ------------------------------------------------------------

    const [groups, setGroups] = useTaskData(tasksProp);
    const [activeMode, setActiveMode] = useState(viewMode as ViewMode);
    const [zoom, setZoom] = useState(1);
    const [isAutoScrolling, setIsAutoScrolling] = useState(false);
    const [exporting, setExporting] = useState<ExportState>(null);
    const isExporting = exporting !== null;
    const [ownCollapsed, setOwnCollapsed] = useState<string[]>(
      defaultCollapsedGroups ?? [],
    );
    const [renamed, setRenamed] = useState<string | null>(null);
    const [hover, setHover] = useState<{
      taskId: string;
      x: number;
      y: number;
    } | null>(null);
    const selection = useSelection({
      groups,
      mode: selectionMode,
      controlled: selectedTaskIds,
      initial: defaultSelectedTaskIds,
      onChange: onSelectionChange,
      onTaskSelect,
    });

    const [lastModeProp, setLastModeProp] = useState(viewMode);
    if (lastModeProp !== viewMode) {
      setLastModeProp(viewMode);
      setActiveMode(viewMode as ViewMode);
      setZoom(1);
    }
    // The width people chose counts until the parent sets another one.
    const [ownListWidth, setOwnListWidth] = useState<number | null>(null);
    const [lastListWidth, setLastListWidth] = useState(taskListWidth);
    if (lastListWidth !== taskListWidth) {
      setLastListWidth(taskListWidth);
      setOwnListWidth(null);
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
      unitWidth: Math.max(minUnitWidth, defaultUnitWidth * zoom),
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

    // ---- Rules ------------------------------------------------------------

    const wantsSlack =
      Boolean(columnsProp?.includes("slack")) ||
      (Array.isArray(tooltip) && tooltip.includes("slack"));
    const needsLinks =
      showDependencyLinks ||
      Boolean(autoSchedule) ||
      showCriticalPath ||
      wantsSlack;
    const links = useMemo(
      () => (needsLinks ? resolveLinks(groups, dependencyLinks) : []),
      [groups, dependencyLinks, needsLinks],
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
    const rules = useMemo(
      (): ChangeRules => ({
        schedule: autoSchedule
          ? { mode: autoSchedule === "chain" ? "chain" : "push", links }
          : null,
        endDateMode,
        calendar,
      }),
      [autoSchedule, links, endDateMode, calendar],
    );

    const minTime = toDate(minDate)?.getTime() ?? null;
    const maxTime = toDate(maxDate)?.getTime() ?? null;
    /** Limits for all tasks. Those of a single task come on top. */
    const limits = useMemo(
      () =>
        getTaskLimits(
          {
            minDate: minTime === null ? undefined : new Date(minTime),
            maxDate: maxTime === null ? undefined : new Date(maxTime),
          },
          null,
          endDateMode,
        ),
      [minTime, maxTime, endDateMode],
    );

    const canLink = editMode && showDependencyLinks && allowDependencyEdit;
    const mayLink = useCallback(
      (task: Task, group: TaskGroup) =>
        canLink && (canEditTask?.(task, group, "link") ?? true),
      [canLink, canEditTask],
    );
    const canDelete = Boolean(onTaskDelete);
    const can = useCallback(
      (task: Task, group: TaskGroup, action: TaskEditAction) => {
        const isAllowed = {
          move: allowTaskMove,
          resize: allowTaskResize,
          progress: allowProgressEdit && showProgress,
          regroup: allowRegroup && allowTaskMove,
          link: canLink,
          rename: allowRename,
          delete: canDelete,
        }[action];
        return (
          editMode &&
          isAllowed &&
          !task.locked &&
          (canEditTask?.(task, group, action) ?? true)
        );
      },
      [
        editMode,
        allowTaskMove,
        allowTaskResize,
        allowProgressEdit,
        showProgress,
        allowRegroup,
        canLink,
        allowRename,
        canDelete,
        canEditTask,
      ],
    );

    // ---- Changes ----------------------------------------------------------

    // The same words in the tooltip, in the list and for screen readers.
    const describeOptions = useMemo(
      () => ({
        endDateMode,
        viewMode: activeMode,
        locale: dateLocale,
        texts,
        dateFormats,
        calendar,
      }),
      [endDateMode, activeMode, dateLocale, texts, dateFormats, calendar],
    );
    const editing = useEditing({
      groups,
      setGroups,
      links,
      rules,
      limits,
      can,
      mayLink,
      texts,
      describeOptions,
      validateChange,
      onTaskUpdate,
      onTaskRegroup,
      onTasksChange,
      onTaskDelete,
      onDependencyCreate,
      onDependencyDelete,
    });
    const { getName } = editing;

    /** The part of a drawn range in which tasks are allowed, if any. */
    const clampRange = (range: { startDate: Date; endDate: Date }) => {
      const span = getTaskSpan(range, endDateMode);
      const from =
        limits.start && limits.start > span.start ? limits.start : span.start;
      const to = limits.end && limits.end < span.end ? limits.end : span.end;
      if (from >= to) return null;
      return {
        span: { start: from, end: to },
        startDate: from,
        endDate: toEndDate(from, to, endDateMode),
      };
    };
    const createTask = (
      groupId: string,
      range: { startDate: Date; endDate: Date },
    ) => {
      const allowed = clampRange(range);
      if (!allowed) return;
      const { startDate: from, endDate: to } = allowed;
      onTaskCreate?.(groupId, { startDate: from, endDate: to });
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

    /** Selected tasks move together with the one that is dragged. */
    const selectedIds = selection.ids;
    const movableIds = useMemo(
      () => getMovable(groups, selectedIds, can),
      [groups, selectedIds, can],
    );
    const toChange = useCallback(
      (change: DragPreview): TaskChange => ({
        task: change.task,
        from: change.fromGroupId,
        to: change.toGroupId,
        together: {
          ids: selectedIds.has(change.task.id) ? movableIds : [],
          steps: change.type === "move" ? change.steps : 0,
          snap: change.snap,
        },
      }),
      [selectedIds, movableIds],
    );
    const drag = useTaskDrag({
      gridRef,
      scrollRef,
      listRef,
      scale,
      snap,
      endDateMode,
      getRules: (task, groupId) => {
        const group = groups.find(({ id }) => id === groupId);
        const bounds = getTaskLimits(
          task,
          infiniteScroll
            ? limits
            : {
                start: later(limits.start, scale.start),
                end: earlier(limits.end, scale.end),
              },
          endDateMode,
        );
        return {
          calendar,
          limits: bounds,
          canMove: group !== undefined && can(task, group, "move"),
          canRegroup: group !== undefined && can(task, group, "regroup"),
        };
      },
      progressStep,
      minBarWidth,
      holdDelay,
      edgeSize,
      edgeSpeed,
      smooth: smoothDragging ?? isWideStep(),
      threshold: movementThreshold,
      onCommit: (change) =>
        editing.save(getChangeType(change), toChange(change)),
      onLink: editing.createLink,
      canLink: editing.isLinkAllowed,
      onDraw: (groupId, from, to) =>
        createTask(groupId, { startDate: from, endDate: to }),
      onAutoScroll: setIsAutoScrolling,
    });
    const { preview, draw, link: linkPreview } = drag;

    // While dragging, the chart shows what releasing the pointer would do.
    const result = useMemo(
      () =>
        preview &&
        applyChange(
          groups,
          toChange(preview),
          getRulesFor(getChangeType(preview), rules),
        ),
      [groups, preview, rules, toChange],
    );
    const shownGroups = result?.groups ?? groups;
    const dragged = preview && findTask(groups, preview.task.id)?.task;
    const problem =
      preview && dragged && result && preview.task !== dragged
        ? editing.getProblem(
            getChangeType(preview),
            dragged,
            preview.toGroupId,
            result,
          )
        : null;

    const critical = useMemo(
      () =>
        showCriticalPath
          ? new Set(
              getCriticalPath(shownGroups, { links, endDateMode, calendar }),
            )
          : null,
      [showCriticalPath, shownGroups, links, endDateMode, calendar],
    );
    const slack = useMemo(
      () =>
        wantsSlack
          ? getSlack(shownGroups, { links, endDateMode, calendar })
          : null,
      [wantsSlack, shownGroups, links, endDateMode, calendar],
    );

    // ---- Rows -------------------------------------------------------------

    const taskCount = useMemo(
      () => groups.reduce((sum, group) => sum + group.tasks.length, 0),
      [groups],
    );
    const virtualize = taskCount >= virtualizeFrom && !isExporting;
    const { rows, layouts, isRowVisible } = useRows({
      groups,
      shown: shownGroups,
      filterTask,
      sortTasks,
      hideEmptyGroups,
      collapsedGroups,
      layout: {
        scale,
        layout,
        rowHeight,
        endDateMode,
        labels: taskLabels,
        laneHeader: isInline,
        minBarWidth,
      },
      scrollRef,
      isWindowed: virtualize && maxHeight !== undefined,
    });

    const columns = useMemo(
      () => resolveColumns(columnsProp, { ...describeOptions, slack }),
      [columnsProp, describeOptions, slack],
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

    // ---- View mode and zoom -----------------------------------------------

    const availableModes = (
      Array.isArray(viewModes) ? viewModes : STANDARD_VIEW_MODES
    ) as ViewMode[];
    const showSelector = viewModes !== false && availableModes.length > 0;

    const setViewMode = (mode: ViewMode) => {
      setActiveMode(mode);
      onViewModeChange?.(mode);
    };
    const changeViewMode = (mode: ViewMode) => {
      if (mode === activeMode) return;
      setHover(null);
      setZoom(1);
      setViewMode(mode);
    };
    const { zoomBy, zoomToFit } = useZoom({
      timeline,
      scrollRef,
      listRef,
      groups,
      endDateMode,
      zoom,
      setZoom,
      unitWidth: unitWidthProp,
      viewMode: activeMode,
      availableModes: showSelector ? availableModes : [activeMode],
      setViewMode,
      minUnitWidth,
      maxUnitWidth,
      step: zoomStep,
      minuteStep,
      secondStep,
      weekStartsOn,
      allowWheel: allowZoom,
    });

    useChartHandle(ref, setExporting, {
      rootRef,
      scrollRef,
      layouts,
      isDark,
      now,
      zoomBy,
      zoomToFit,
      scrollToDate: timeline.scrollToDate,
      getVisibleRange: timeline.getVisibleRange,
      arrange: editing.arrange,
    });

    // ---- Interaction ------------------------------------------------------

    const activateTask = (task: Task, group: TaskGroup, additive: boolean) => {
      onTaskClick?.(task, group);
      selection.toggle(task, additive);
    };
    const startRename = (task: Task) => {
      setHover(null);
      setRenamed(task.id);
    };
    const { handleKeyDown, focusTask } = useTaskKeys({
      shortcuts,
      rows,
      gridRef,
      editing,
      selection,
      movableIds,
      links,
      can,
      snap,
      endDateMode,
      calendar,
      limits,
      progressStep,
      texts,
      onActivate: activateTask,
      onCreate: onTaskCreate && editMode ? createTask : undefined,
      onRename: startRename,
      onHide: () => setHover(null),
    });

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
      onTaskContextMenu,
      startRename,
      can,
      groups,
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
      onDoubleClick: (_event: React.MouseEvent, task: Task) => {
        const latest = handlersRef.current;
        latest.onTaskDoubleClick?.(task);
        const found = findTask(latest.groups, task.id);
        if (found && latest.can(task, found.group, "rename")) {
          latest.startRename(task);
        }
      },
      onKeyDown: (event: React.KeyboardEvent, task: Task, group: TaskGroup) =>
        handlersRef.current.handleKeyDown(event, task, group),
    }));
    const [handleContextMenu] = useState(
      () => (event: React.MouseEvent, task: Task, group: TaskGroup) => {
        const { onTaskContextMenu: open, can: isAllowed } = handlersRef.current;
        // Holding a finger on a task picks it up.
        const { pointerType } = event.nativeEvent as PointerEvent;
        if (pointerType === "touch" && isAllowed(task, group, "move")) return;
        open?.(event, task, group);
      },
    );

    const toggleGroup = (group: TaskGroup) => {
      const next = collapsedGroups.includes(group.id)
        ? collapsedGroups.filter((id) => id !== group.id)
        : [...collapsedGroups, group.id];
      setOwnCollapsed(next);
      onCollapsedGroupsChange?.(next);
    };

    // ---- Tooltip ----------------------------------------------------------

    const { placed, heldBy, guide } = useDragDetails({
      preview,
      hoveredTaskId: hover?.taskId ?? null,
      shownGroups,
      links,
      rules,
      scale,
    });
    const tooltipTask =
      tooltip === false || renamed !== null ? null : (placed?.task ?? null);
    const tooltipBox = useTooltipPosition(
      rootRef,
      (origin) => {
        const pointer = (preview ?? linkPreview)?.pointer;
        if (pointer) {
          return {
            x: pointer.clientX - origin.left,
            y: pointer.clientY - origin.top - 16,
            below: 44,
          };
        }
        return hover && { x: hover.x, y: hover.y, below: 40 };
      },
      [preview, linkPreview, hover, tooltipTask, problem],
    );

    // ---- Render -----------------------------------------------------------

    const bandsShown = showTimelineHeader && hasBands(activeMode);
    const columnsWidth = columns.reduce((sum, { width }) => sum + width, 0);
    const listWidth =
      ownListWidth ??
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
          todayLabel={todayLabel ?? texts.today}
          texts={texts}
          viewModes={
            !showSelector ? null : renderViewModeSelector ? (
              renderViewModeSelector(selector)
            ) : (
              <ViewModeSelector {...selector} texts={texts} />
            )
          }
          onToday={() => timeline.scrollToDate(now)}
          onPage={page}
          onZoom={zoomBy}
          onFit={zoomToFit}
        />
      );
    };

    return (
      <div
        ref={rootRef}
        className={classNames(
          "rmg-gantt-chart",
          isDark && "rmg-dark",
          (preview || linkPreview) && "rmg-is-dragging",
          linkPreview && "rmg-is-linking",
          problem !== null && "rmg-is-refused",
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
                tasks: rows,
                headerLabel,
                onGroupClick,
                viewMode: activeMode,
              })}
            </div>
          ) : (
            <TaskList
              listRef={listRef}
              showIcon
              tasks={rows}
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
              isVisible={isRowVisible}
              columns={columns}
              side={taskListPosition}
              texts={texts}
              renderGroup={renderGroup}
            >
              {allowListResize && !isExporting && (
                <ListResizer
                  listRef={listRef}
                  side={taskListPosition}
                  label={texts.resizeList}
                  onResize={(width) => {
                    setOwnListWidth(width);
                    onTaskListWidthChange?.(width);
                  }}
                />
              )}
            </TaskList>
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
                  options={describeOptions}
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
                <FreeTime
                  scale={scale}
                  units={units}
                  viewMode={activeMode}
                  showDays={highlightWeekends}
                  calendar={calendar}
                  limits={limits}
                />
                {guide && (
                  <div
                    className="rmg-drag-guide"
                    style={{ left: `${guide.x}px`, width: `${guide.width}px` }}
                  />
                )}
                {markers && <Markers markers={markers} scale={scale} />}

                {layouts.map((groupLayout, index) => {
                  const { group } = groupLayout;
                  const range =
                    draw?.groupId === group.id ? clampRange(draw)?.span : null;
                  const drawX = range ? scale.dateToX(range.start) : 0;
                  const drawn = range
                    ? { x: drawX, width: scale.dateToX(range.end) - drawX }
                    : null;
                  if (isRowVisible && !isRowVisible(index)) {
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
                      selected={selectionMode === "none" ? null : selectedIds}
                      critical={critical}
                      editMode={editMode}
                      can={can}
                      showProgress={showProgress}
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
                      texts={texts}
                      renderGroup={renderGroup}
                      getTaskColor={getTaskColor}
                      renderTask={renderTask}
                      onDragStart={drag.startDrag}
                      onDrawStart={
                        onTaskCreate && editMode ? drag.startDraw : undefined
                      }
                      onContextMenu={
                        onTaskContextMenu ? handleContextMenu : undefined
                      }
                      {...rowHandlers}
                    />
                  );
                })}

                {layouts.length === 0 && (
                  <div className="rmg-empty">
                    <div className="rmg-empty-content">
                      {groups.length > 0
                        ? texts.noMatches
                        : (emptyState ?? texts.noTasks)}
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
                    onRemove={canLink ? editing.removeLink : undefined}
                    shape={linkShape}
                    getColor={getLinkColor}
                    texts={texts}
                  />
                )}
                {linkPreview && (
                  <LinkPreview
                    preview={linkPreview}
                    layouts={layouts}
                    rowHeight={rowHeight}
                  />
                )}
                {renamed !== null && (
                  <RenameField
                    key={renamed}
                    taskId={renamed}
                    layouts={layouts}
                    label={texts.rename(getName(renamed))}
                    onSave={(name) => {
                      const found = findTask(groups, renamed);
                      if (!found) return;
                      editing.save("rename", {
                        task: { ...found.task, name },
                        from: found.group.id,
                      });
                    }}
                    onClose={(wasKeyboard) => {
                      setRenamed(null);
                      if (wasKeyboard) focusTask(renamed);
                    }}
                  />
                )}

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
            problem={problem}
            texts={texts}
            dateFormats={dateFormats}
            calendar={calendar}
            slack={slack?.get(tooltipTask.id)}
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
              ? texts.linkHints[linkPreview.link.type](
                  getName(linkPreview.link.from),
                  getName(linkPreview.link.to),
                )
              : texts.linkCircle}
          </div>
        )}

        {editMode && (
          <span id={`${instanceId}-help`} className="rmg-sr-only">
            {texts.keyboardHelp({
              move: allowTaskMove
                ? [...shortcuts.moveEarlier, ...shortcuts.moveLater]
                : [],
              resize: allowTaskResize
                ? [...shortcuts.endEarlier, ...shortcuts.endLater]
                : [],
              link: canLink ? [...shortcuts.link] : [],
              rename: allowRename ? [...shortcuts.rename] : [],
            })}
          </span>
        )}
        <span className="rmg-sr-only" aria-live="polite">
          {editing.announcement}
        </span>
      </div>
    );
  },
);

GanttChart.displayName = "GanttChart";

export default GanttChart;
