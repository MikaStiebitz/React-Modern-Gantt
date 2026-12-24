import React, { useRef, useState } from "react";
import type { GanttTaskLabels } from "../../core/layout";
import type { TaskDragType, TaskItemProps } from "../../types";
import { resolveTexts } from "../../utils/format";

/** Rough width of a label: enough to decide whether it fits into the bar. */
const labelFits = (name: string, width: number) =>
  width >= Math.min(name.length, 24) * 7 + 20;

/** Extra class for the name, or null when there is no room to show it. */
function getNameClass(
  labels: GanttTaskLabels,
  name: string,
  width: number,
): string | null {
  if (labels === "none") return null;
  if (labels === "above" || labelFits(name, width)) return "";
  if (labels === "outside") return "rmg-task-item-name-outside";
  // A few pixels would only fit the dots. The tooltip has the name.
  return width < 34 ? null : "rmg-task-item-name-tight";
}

/**
 * One task bar, or a diamond for milestones.
 *
 * It is positioned entirely by its props and never measures itself, so bars
 * stay on the grid no matter what the page around them does.
 */
const TaskItem: React.FC<TaskItemProps> = ({
  task,
  leftPx,
  widthPx,
  topPx,
  heightPx,
  isHovered,
  isDragging,
  isSelected = false,
  isSelectable = true,
  isCritical = false,
  isLate = false,
  allowLinking = false,
  hasOutgoingLink = false,
  crowded,
  labels = "inside",
  editMode,
  allowProgressEdit = true,
  allowTaskResize = true,
  allowTaskMove = true,
  showProgress = false,
  instanceId,
  className = "",
  ariaLabel,
  texts: ownTexts,
  getTaskColor,
  renderTask,
  onPointerDown,
  onMouseDown,
  onMouseEnter,
  onMouseLeave,
  onClick,
  onDoubleClick,
  onContextMenu,
  onKeyDown,
  onFocus,
  onBlur,
  onProgressUpdate,
}) => {
  const barRef = useRef<HTMLDivElement>(null);
  // Only used without a chart around it; the chart passes the live percentage.
  const [draftPercent, setDraftPercent] = useState<number | null>(null);

  if (!task || !task.id) return null;
  const texts = resolveTexts(ownTexts);

  const canEdit = editMode && !task.locked;
  const canMove = canEdit && allowTaskMove;
  const canResize = canEdit && allowTaskResize && !task.milestone;
  const canEditProgress =
    canEdit && allowProgressEdit && showProgress && !task.milestone;
  const percent = draftPercent ?? Math.min(100, Math.max(0, task.percent ?? 0));

  const start = (type: TaskDragType) => (event: React.PointerEvent) => {
    event.stopPropagation();
    onPointerDown?.(event, task, type);
  };

  const legacyStart =
    (type: "move" | "resize-left" | "resize-right") =>
    (event: React.MouseEvent) => {
      event.stopPropagation();
      onMouseDown?.(event, task, type);
    };

  const startProgress = (event: React.PointerEvent) => {
    event.stopPropagation();
    if (onPointerDown) {
      onPointerDown(event, task, "progress");
      return;
    }
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || !onProgressUpdate) return;
    const { pointerId } = event;
    const percentAt = (clientX: number) =>
      Math.round(
        Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * 100,
      );
    const move = (next: PointerEvent) => {
      if (next.pointerId === pointerId)
        setDraftPercent(percentAt(next.clientX));
    };
    const stop = (next: PointerEvent) => {
      if (next.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      setDraftPercent(null);
      if (next.type === "pointerup") {
        onProgressUpdate(task, percentAt(next.clientX));
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const colors = getTaskColor?.({ task, isHovered, isDragging });
  const color = colors?.backgroundColor ?? task.color;

  const shared = {
    ref: barRef,
    role: "button",
    tabIndex: 0,
    "aria-label": ariaLabel ?? task.name,
    "aria-pressed": onClick && isSelectable ? isSelected : undefined,
    "aria-describedby": canEdit ? `${instanceId}-help` : undefined,
    onPointerDown: canMove && onPointerDown ? start("move") : undefined,
    onMouseDown: canMove && onMouseDown ? legacyStart("move") : undefined,
    onMouseEnter: (event: React.MouseEvent) => onMouseEnter?.(event, task),
    onMouseLeave: () => onMouseLeave?.(),
    onClick: (event: React.MouseEvent) => onClick?.(event, task),
    onDoubleClick: (event: React.MouseEvent) => onDoubleClick?.(event, task),
    onContextMenu: (event: React.MouseEvent) => onContextMenu?.(event, task),
    onKeyDown: (event: React.KeyboardEvent) => onKeyDown?.(event, task),
    onFocus: (event: React.FocusEvent) => onFocus?.(event, task),
    onBlur: () => onBlur?.(),
    "data-testid": `task-${task.id}`,
    "data-task-id": task.id,
    "data-instance-id": instanceId,
    "data-dragging": isDragging ? "true" : "false",
    "data-movable": canMove ? "true" : undefined,
    "data-rmg-component": "task",
  };
  const position: React.CSSProperties = {
    left: `${leftPx}px`,
    top: `${topPx}px`,
    width: `${widthPx}px`,
    height: heightPx === undefined ? undefined : `${heightPx}px`,
  };

  if (renderTask) {
    return (
      <div
        {...shared}
        className={`rmg-task-item-custom ${className}`}
        style={{ position: "absolute", ...position }}
      >
        {renderTask({
          task,
          leftPx,
          widthPx,
          topPx,
          isHovered,
          isDragging,
          editMode,
          showProgress,
        })}
      </div>
    );
  }

  const style = {
    ...position,
    ...(color ? { "--rmg-bar-color": color } : null),
    ...(colors
      ? {
          backgroundColor: colors.backgroundColor,
          color: colors.textColor,
          borderColor: colors.borderColor,
        }
      : null),
  } as React.CSSProperties;

  const classes = [
    task.milestone ? "rmg-milestone" : "rmg-task-item",
    isDragging && !task.milestone && "rmg-task-item-dragging",
    isDragging && task.milestone && "rmg-milestone-dragging",
    isSelected && "rmg-task-selected",
    isCritical && "rmg-task-critical",
    isLate && "rmg-task-late",
    hasOutgoingLink && "rmg-task-linked",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  // Otherwise the dot would lie on the neighbour and look like one of its own.
  const dotInside = (side: "start" | "end") =>
    crowded?.[side] && !task.milestone && widthPx >= 64
      ? "rmg-link-dot-inside"
      : "";
  const linkDots = allowLinking && canEdit && onPointerDown && (
    <>
      <span
        className={`rmg-link-dot rmg-link-dot-start ${dotInside("start")}`}
        onPointerDown={start("link-start")}
        title={texts.linkBefore}
        data-rmg-handle="link-start"
      />
      <span
        className={`rmg-link-dot rmg-link-dot-end ${dotInside("end")}`}
        onPointerDown={start("link-end")}
        title={texts.linkAfter}
        data-rmg-handle="link-end"
      />
    </>
  );

  // The dot sits on the edge of the finished part, but clear of other handles.
  // It moves to the lower edge where it would cover the name or a short bar.
  const isDotCentred = labels !== "inside" && widthPx >= 72;
  const dotInset = (side: "start" | "end") =>
    dotInside(side) && isDotCentred ? 40 : Math.min(16, widthPx / 2);

  const nameClass = getNameClass(labels, task.name || "", widthPx);

  if (task.milestone) {
    return (
      <div {...shared} className={classes} style={style}>
        <span className="rmg-milestone-shape" />
        {labels !== "none" && (
          <span className="rmg-milestone-name">{task.name}</span>
        )}
        {linkDots}
      </div>
    );
  }

  return (
    <div {...shared} className={classes} style={style}>
      {showProgress && (
        <div className="rmg-progress-bar" data-rmg-component="progress-bar">
          <div
            className="rmg-progress-fill"
            style={{ width: `${percent}%` }}
            data-rmg-component="progress-fill"
          />
        </div>
      )}

      {nameClass !== null && (
        <div className={`rmg-task-item-name ${nameClass}`}>
          {task.name || texts.unnamedTask}
        </div>
      )}

      {canResize && (
        <>
          <div
            className="rmg-resize-handle rmg-resize-handle-left"
            onPointerDown={onPointerDown && start("resize-left")}
            onMouseDown={onMouseDown && legacyStart("resize-left")}
            data-rmg-component="resize-handle"
            data-rmg-handle="left"
          />
          <div
            className="rmg-resize-handle rmg-resize-handle-right"
            onPointerDown={onPointerDown && start("resize-right")}
            onMouseDown={onMouseDown && legacyStart("resize-right")}
            data-rmg-component="resize-handle"
            data-rmg-handle="right"
          />
        </>
      )}

      {canEditProgress && (
        <div
          className={`rmg-progress-handle ${
            isDotCentred ? "rmg-progress-handle-centred" : ""
          }`}
          style={{
            left: `clamp(${dotInset("start")}px, ${percent}%, calc(100% - ${dotInset("end")}px))`,
          }}
          onPointerDown={startProgress}
          onMouseDown={(event) => event.stopPropagation()}
          title={texts.progressHandle}
          data-rmg-component="progress-handle"
        />
      )}
      {linkDots}
    </div>
  );
};

export default TaskItem;
