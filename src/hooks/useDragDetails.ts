import { useMemo } from "react";
import type { ResolvedLink } from "../core/links";
import { getTaskSpan } from "../core/normalize";
import { pushDependents } from "../core/schedule";
import type { TimeScale } from "../core/timeScale";
import type { Task, TaskGroup } from "../types/core";
import { findTask, replaceTask, type ChangeRules } from "./useTaskData";
import type { DragPreview } from "./useTaskDrag";

interface UseDragDetailsOptions {
  preview: DragPreview | null;
  hoveredTaskId: string | null;
  /** The data as releasing the pointer would leave it. */
  shownGroups: TaskGroup[];
  links: ResolvedLink[];
  rules: ChangeRules;
  scale: TimeScale;
}

/** What tooltip and header tell about the hovered or dragged task. */
export function useDragDetails(options: UseDragDetailsOptions) {
  const { preview, hoveredTaskId, shownGroups, links, rules, scale } = options;
  const { schedule, endDateMode, calendar } = rules;
  const taskId = preview?.task.id ?? hoveredTaskId;

  // While dragging, the task as it would be saved, after all rules.
  const placed = useMemo(
    () => (taskId === null ? null : findTask(shownGroups, taskId)),
    [taskId, shownGroups],
  );

  /** Predecessors that push a dragged task back. */
  const heldBy = useMemo((): Task[] => {
    if (!preview || !placed || !schedule || preview.type === "progress") {
      return [];
    }
    const wanted = getTaskSpan(preview.task, endDateMode);
    const actual = getTaskSpan(placed.task, endDateMode);
    if (wanted.start.getTime() === actual.start.getTime()) return [];
    const moved = replaceTask(shownGroups, preview.task, placed.group.id);
    return links
      .filter(
        (link) =>
          link.to === preview.task.id &&
          pushDependents(moved, link.to, {
            links: [link],
            endDateMode,
            calendar,
          }).length > 0,
      )
      .flatMap(({ from }) => findTask(moved, from)?.task ?? []);
  }, [preview, placed, schedule, shownGroups, links, endDateMode, calendar]);

  /** Where the dragged task would be saved, drawn through the whole chart. */
  const guide = useMemo(() => {
    if (!preview || !placed || preview.type === "progress") return null;
    const span = getTaskSpan(placed.task, endDateMode);
    const x = scale.dateToX(span.start);
    return { x, width: scale.dateToX(span.end) - x };
  }, [preview, placed, scale, endDateMode]);

  return { placed, heldBy, guide };
}
