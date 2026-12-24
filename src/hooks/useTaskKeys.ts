import type React from "react";
import { addDays } from "date-fns";
import type { WorkCalendar } from "../core/calendar";
import { resolveNudge, type DateDragType } from "../core/drag";
import type { ResolvedLink } from "../core/links";
import { getTaskLimits, type DateLimits } from "../core/limits";
import { getTaskSpan, toEndDate, type EndDateMode } from "../core/normalize";
import { addSteps, EXACT, type SnapStep } from "../core/snap";
import type { GanttTexts } from "../locales/types";
import type { TaskEditAction } from "../types/components";
import type { Task, TaskGroup } from "../types/core";
import { findAction, type ResolvedShortcuts } from "../utils/shortcuts";
import type { Selection } from "./useSelection";
import type { useEditing } from "./useEditing";

interface UseTaskKeysOptions {
  shortcuts: ResolvedShortcuts;
  /** The groups in the order they are shown. */
  rows: TaskGroup[];
  gridRef: React.RefObject<HTMLElement | null>;
  editing: ReturnType<typeof useEditing>;
  selection: Selection;
  /** Selected tasks that may move along with another one. */
  movableIds: string[];
  links: ResolvedLink[];
  can: (task: Task, group: TaskGroup, action: TaskEditAction) => boolean;
  snap: SnapStep;
  endDateMode: EndDateMode;
  calendar: WorkCalendar | null;
  limits: DateLimits;
  progressStep: number;
  texts: GanttTexts;
  onActivate: (task: Task, group: TaskGroup, additive: boolean) => void;
  onCreate?: (
    groupId: string,
    range: { startDate: Date; endDate: Date },
  ) => void;
  onRename: (task: Task) => void;
  /** The task below the pointer is gone, and with it its tooltip. */
  onHide: () => void;
}

const EDGES: Record<string, [DateDragType, 1 | -1]> = {
  moveEarlier: ["move", -1],
  moveLater: ["move", 1],
  startEarlier: ["resize-left", -1],
  startLater: ["resize-left", 1],
  endEarlier: ["resize-right", -1],
  endLater: ["resize-right", 1],
};

/** Everything the pointer can do with a task, done with the keyboard. */
export function useTaskKeys(options: UseTaskKeysOptions) {
  const { editing, selection, can, snap, endDateMode, texts } = options;

  const nudge = (
    task: Task,
    group: TaskGroup,
    type: DateDragType,
    direction: 1 | -1,
  ) => {
    const isMove = type === "move";
    if (!can(task, group, isMove ? "move" : "resize")) return;
    if (!isMove && task.milestone) return;
    const { task: next, ...shift } = resolveNudge(
      task,
      type,
      direction,
      snap,
      endDateMode,
      {
        calendar: options.calendar,
        limits: getTaskLimits(task, options.limits, endDateMode),
      },
    );
    if (next === task) return;
    editing.save(isMove ? "move" : "resize", {
      task: next,
      from: group.id,
      together: {
        ids: selection.ids.has(task.id) ? options.movableIds : [],
        ...shift,
        steps: isMove ? shift.steps : 0,
      },
    });
  };

  const changeProgress = (task: Task, group: TaskGroup, sign: 1 | -1) => {
    if (!can(task, group, "progress") || task.milestone) return;
    const old = task.percent ?? 0;
    // Steps of one percent would take a hundred key presses.
    const step = options.progressStep > 1 ? options.progressStep : 5;
    const percent = Math.min(100, Math.max(0, old + sign * step));
    if (percent === old) return;
    editing.save("progress", { task: { ...task, percent }, from: group.id });
  };

  const changeGroup = (task: Task, group: TaskGroup, offset: 1 | -1) => {
    if (!can(task, group, "regroup")) return;
    const index = options.rows.findIndex(({ id }) => id === group.id);
    const target = options.rows[index + offset];
    if (!target) return;
    const isSaved = editing.save("regroup", {
      task,
      from: group.id,
      to: target.id,
    });
    if (!isSaved) return;
    // The bar is a new element in the other row.
    window.setTimeout(() => focusTask(task.id), 0);
  };

  const create = (task: Task, group: TaskGroup) => {
    if (!options.onCreate) return;
    const { end } = getTaskSpan(task, endDateMode);
    const startDate = options.calendar?.nextWorkingTime(end) ?? end;
    const next =
      snap === EXACT ? addDays(startDate, 1) : addSteps(startDate, 1, snap);
    options.onCreate(group.id, {
      startDate,
      endDate: toEndDate(startDate, next, endDateMode),
    });
  };

  /** Links the selected task to the focused one, or unlinks them. */
  const toggleLink = (task: Task, group: TaskGroup) => {
    if (!can(task, group, "link")) return;
    const from = [...selection.ids].find((id) => id !== task.id);
    if (!from) {
      editing.announce(texts.linkSelectFirst);
      return;
    }
    const link = { from, to: task.id, type: "FS" as const };
    const existing = options.links.find(
      (other) => other.from === from && other.to === task.id,
    );
    if (existing) editing.removeLink(existing);
    else if (editing.isLinkAllowed(link)) editing.createLink(link);
    else editing.announce(texts.linkCircle);
  };

  const getBars = () => [
    ...(options.gridRef.current?.querySelectorAll<HTMLElement>(
      "[data-task-id]",
    ) ?? []),
  ];
  const focusTask = (id: string) =>
    getBars()
      .find((bar) => bar.dataset.taskId === id)
      ?.focus();

  /** Returns false when the key means nothing here. */
  const run = (
    action: ReturnType<typeof findAction>,
    event: React.KeyboardEvent,
    task: Task,
    group: TaskGroup,
  ): boolean => {
    switch (action) {
      case "select":
      case "selectMore":
        options.onActivate(task, group, action === "selectMore");
        return true;
      case "selectAll":
        selection.set(
          options.rows.flatMap(({ tasks }) => tasks.map(({ id }) => id)),
        );
        return true;
      case "clearSelection":
        options.onHide();
        selection.set([]);
        // Dialogs around the chart may want to close with the same key.
        return false;
      case "previousTask":
      case "nextTask": {
        const bars = getBars();
        const index = bars.indexOf(event.currentTarget as HTMLElement);
        const next = bars[index + (action === "nextTask" ? 1 : -1)];
        next?.focus();
        return Boolean(next);
      }
      case "progressLess":
      case "progressMore":
        changeProgress(task, group, action === "progressMore" ? 1 : -1);
        return can(task, group, "progress");
      case "groupAbove":
      case "groupBelow":
        changeGroup(task, group, action === "groupBelow" ? 1 : -1);
        return can(task, group, "regroup");
      case "create":
        create(task, group);
        return Boolean(options.onCreate);
      case "rename":
        if (!can(task, group, "rename")) return false;
        options.onRename(task);
        return true;
      case "link":
        toggleLink(task, group);
        return can(task, group, "link");
      case "delete":
      case "deleteSelected": {
        const gone = editing.deleteTasks(
          action === "delete" ? [task.id] : selection.ids,
        );
        if (gone.length === 0) return false;
        options.onHide();
        selection.set([...selection.ids].filter((id) => !gone.includes(id)));
        return true;
      }
      default: {
        const edge = action && EDGES[action];
        if (!edge) return false;
        nudge(task, group, ...edge);
        return can(task, group, edge[0] === "move" ? "move" : "resize");
      }
    }
  };

  const handleKeyDown = (
    event: React.KeyboardEvent,
    task: Task,
    group: TaskGroup,
  ) => {
    // Own elements inside a bar handle their keys themselves.
    if (event.target !== event.currentTarget) return;
    const action = findAction(event, options.shortcuts);
    if (action && run(action, event, task, group)) event.preventDefault();
  };

  return { handleKeyDown, focusTask };
}
