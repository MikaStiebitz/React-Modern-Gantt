import React from "react";
import type { Locale } from "date-fns";
import {
  getBarHeight,
  type GanttTaskLabels,
  type GroupLayout,
} from "../../core/layout";
import type { DragPreview } from "../../hooks/useTaskDrag";
import type { Task, TaskDragType, TaskGroup, TaskItemProps } from "../../types";
import { describeTask } from "../../utils/format";
import GroupToggle from "./GroupToggle";
import TaskItem from "./TaskItem";

export interface GanttRowProps {
  layout: GroupLayout;
  /** Set only on the row that shows the dragged task. */
  preview: DragPreview | null;
  /** Range that is being drawn in this row. */
  draw: { x: number; width: number } | null;
  /** Pixel range to render, or null for everything. */
  visible: { from: number; to: number } | null;
  isTree: boolean;
  isDropTarget: boolean;
  rowHeight: number;
  hoveredTaskId: string | null;
  selected: ReadonlySet<string>;
  critical: ReadonlySet<string> | null;
  editMode: boolean;
  allowProgressEdit: boolean;
  allowTaskResize: boolean;
  allowTaskMove: boolean;
  showProgress: boolean;
  allowLinking: boolean;
  /** Ids of the tasks with a link at their end. */
  linked: ReadonlySet<string>;
  showBaselines: boolean;
  labels: GanttTaskLabels;
  /** Shows the name of the group in the row itself. */
  showName: boolean;
  onGroupClick?: (group: TaskGroup) => void;
  onToggleGroup?: (group: TaskGroup) => void;
  instanceId: string;
  className?: string;
  itemClassName?: string;
  locale?: Locale;
  getTaskColor?: TaskItemProps["getTaskColor"];
  renderTask?: TaskItemProps["renderTask"];
  onDragStart: (
    event: React.PointerEvent,
    task: Task,
    groupId: string,
    type: TaskDragType,
  ) => void;
  onDrawStart?: (event: React.PointerEvent, groupId: string) => void;
  onHover: (event: React.SyntheticEvent | null, task: Task | null) => void;
  onClick: (event: React.MouseEvent, task: Task, group: TaskGroup) => void;
  onDoubleClick?: (event: React.MouseEvent, task: Task) => void;
  onKeyDown: (event: React.KeyboardEvent, task: Task, group: TaskGroup) => void;
}

/** All bars of one group. Purely a projection of its layout. */
const GanttRow: React.FC<GanttRowProps> = ({
  layout,
  preview,
  draw,
  visible,
  isTree,
  isDropTarget,
  rowHeight,
  hoveredTaskId,
  selected,
  critical,
  editMode,
  allowProgressEdit,
  allowTaskResize,
  allowTaskMove,
  showProgress,
  allowLinking,
  linked,
  showBaselines,
  labels,
  showName,
  onGroupClick,
  onToggleGroup,
  instanceId,
  className = "",
  itemClassName,
  locale,
  getTaskColor,
  renderTask,
  onDragStart,
  onDrawStart,
  onHover,
  onClick,
  onDoubleClick,
  onKeyDown,
}) => {
  const { group, boxes, height, summary } = layout;
  const draggedId = preview?.task.id;
  const shown = visible
    ? boxes.filter(
        (box) =>
          box.task.id === draggedId ||
          (box.x + box.width >= visible.from && box.x <= visible.to),
      )
    : boxes;
  const target = preview && boxes.find((box) => box.task.id === draggedId);

  return (
    <div
      className={`rmg-task-row ${className} ${
        isDropTarget ? "rmg-task-row-drop-target" : ""
      }`}
      style={{ height: `${height}px` }}
      onPointerDown={
        onDrawStart &&
        ((event) => {
          if (event.target === event.currentTarget) {
            onDrawStart(event, group.id);
          }
        })
      }
      data-drawable={onDrawStart ? "true" : undefined}
      data-drop-group={group.id}
      data-testid={`task-row-${group.id}`}
      data-rmg-component="task-row"
      data-group-id={group.id}
    >
      {showName && (
        <div className="rmg-lane-header">
          <div className="rmg-lane-label">
            {isTree && (
              <GroupToggle
                group={group}
                isCollapsed={layout.collapsed}
                onToggle={onToggleGroup}
              />
            )}
            {onGroupClick ? (
              <button
                type="button"
                className="rmg-lane-name"
                onClick={() => onGroupClick(group)}
              >
                {group.name}
              </button>
            ) : (
              <span className="rmg-lane-name">{group.name}</span>
            )}
            {group.description && (
              <span className="rmg-lane-description">{group.description}</span>
            )}
          </div>
        </div>
      )}

      {isTree && summary && (
        <div
          className="rmg-summary-bar"
          style={{
            left: `${summary.x}px`,
            width: `${summary.width}px`,
            top: `${showName ? rowHeight - 10 : rowHeight / 2 - 4}px`,
          }}
          title={`${group.name}: ${summary.percent}% complete`}
        >
          <div
            className="rmg-summary-fill"
            style={{ width: `${summary.percent}%` }}
          />
        </div>
      )}

      {showBaselines &&
        shown.map(
          ({ task, baseline, top, height: barHeight }) =>
            baseline && (
              <div
                key={task.id}
                className="rmg-baseline"
                style={{
                  left: `${baseline.x}px`,
                  width: `${baseline.width}px`,
                  top: `${top + barHeight - 1}px`,
                }}
              />
            ),
        )}

      {target && preview && preview.type !== "progress" && (
        <div
          className={`rmg-drop-slot ${target.task.milestone ? "rmg-drop-slot-milestone" : ""}`}
          style={{
            left: `${target.x}px`,
            top: `${target.top}px`,
            width: `${target.width}px`,
            height: `${target.height}px`,
          }}
        />
      )}

      {draw && (
        <div
          className="rmg-drop-slot rmg-draw-slot"
          style={{
            left: `${draw.x}px`,
            width: `${draw.width}px`,
            top: `${layout.bodyTop + 4}px`,
            height: `${getBarHeight(rowHeight)}px`,
          }}
        />
      )}

      {shown.map((box) => {
        const isDragging = box.task.id === draggedId;
        const isBarMoving =
          isDragging && preview !== null && preview.type !== "progress";
        return (
          <TaskItem
            key={box.task.id}
            task={box.task}
            leftPx={isBarMoving ? preview.x : box.x}
            widthPx={isBarMoving ? preview.width : box.width}
            topPx={box.top}
            heightPx={box.height}
            isHovered={hoveredTaskId === box.task.id}
            isDragging={isDragging}
            isSelected={selected.has(box.task.id)}
            isCritical={critical?.has(box.task.id)}
            editMode={editMode}
            allowProgressEdit={allowProgressEdit}
            allowTaskResize={allowTaskResize}
            allowTaskMove={allowTaskMove}
            showProgress={showProgress}
            allowLinking={allowLinking}
            hasOutgoingLink={linked.has(box.task.id)}
            labels={labels}
            instanceId={instanceId}
            className={itemClassName}
            ariaLabel={describeTask(box.task, locale)}
            getTaskColor={getTaskColor}
            renderTask={renderTask}
            onPointerDown={(event, task, type) =>
              onDragStart(event, task, group.id, type)
            }
            onMouseEnter={onHover}
            onMouseLeave={() => onHover(null, null)}
            onFocus={onHover}
            onBlur={() => onHover(null, null)}
            onClick={(event, task) => onClick(event, task, group)}
            onDoubleClick={onDoubleClick}
            onKeyDown={(event, task) => onKeyDown(event, task, group)}
          />
        );
      })}
    </div>
  );
};

export default React.memo(GanttRow);
