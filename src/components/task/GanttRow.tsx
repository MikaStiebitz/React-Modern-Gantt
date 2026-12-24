import React from "react";
import {
  getBarHeight,
  type GanttTaskLabels,
  type GroupLayout,
  type TaskBox,
} from "../../core/layout";
import type { DragPreview } from "../../hooks/useTaskDrag";
import type { GanttTexts } from "../../locales/types";
import type {
  GroupRenderProps,
  Task,
  TaskDragType,
  TaskEditAction,
  TaskGroup,
  TaskItemProps,
} from "../../types";
import { describeTask, type FormatOptions } from "../../utils/format";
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
  /** Null when tasks cannot be selected. */
  selected: ReadonlySet<string> | null;
  critical: ReadonlySet<string> | null;
  editMode: boolean;
  /** What people can do with a task. */
  can: (task: Task, group: TaskGroup, action: TaskEditAction) => boolean;
  showProgress: boolean;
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
  describeOptions: FormatOptions;
  texts: GanttTexts;
  renderGroup?: (props: GroupRenderProps) => React.ReactNode;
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
  onContextMenu?: (
    event: React.MouseEvent,
    task: Task,
    group: TaskGroup,
  ) => void;
  onKeyDown: (event: React.KeyboardEvent, task: Task, group: TaskGroup) => void;
}

/** Space that a link dot needs next to a bar. */
const DOT_SPACE = 26;

/** Is there another bar right before or after this one? */
function getCrowded(box: TaskBox, boxes: TaskBox[]) {
  const end = box.x + box.width;
  const row = boxes.filter((other) => other !== box && other.row === box.row);
  return {
    start: row.some(
      ({ x, width }) => x < box.x && x + width > box.x - DOT_SPACE,
    ),
    end: row.some(({ x }) => x > box.x && x < end + DOT_SPACE),
  };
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
  can,
  showProgress,
  linked,
  showBaselines,
  labels,
  showName,
  onGroupClick,
  onToggleGroup,
  instanceId,
  className = "",
  itemClassName,
  describeOptions,
  texts,
  renderGroup,
  getTaskColor,
  renderTask,
  onDragStart,
  onDrawStart,
  onHover,
  onClick,
  onDoubleClick,
  onContextMenu,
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
                texts={texts}
              />
            )}
            {renderGroup ? (
              renderGroup({ group, isCollapsed: layout.collapsed })
            ) : onGroupClick ? (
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
            {group.description && !renderGroup && (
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
          title={texts.groupProgress(group.name, summary.percent)}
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

      {shown.map(
        ({ task, deadline, top, height: barHeight }) =>
          deadline && (
            <div
              key={task.id}
              className="rmg-deadline"
              data-late={deadline.isLate ? "true" : undefined}
              style={{
                left: `${deadline.x}px`,
                top: `${top - 3}px`,
                height: `${barHeight + 6}px`,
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
        const allows = (action: TaskEditAction) =>
          editMode && can(box.task, group, action);
        const allowLinking = allows("link");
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
            isSelected={selected?.has(box.task.id)}
            isSelectable={selected !== null}
            isCritical={critical?.has(box.task.id)}
            editMode={editMode}
            allowProgressEdit={allows("progress")}
            allowTaskResize={allows("resize")}
            allowTaskMove={allows("move") || allows("regroup")}
            isLate={box.deadline?.isLate}
            texts={texts}
            showProgress={showProgress}
            allowLinking={allowLinking}
            crowded={allowLinking ? getCrowded(box, boxes) : undefined}
            hasOutgoingLink={linked.has(box.task.id)}
            labels={labels}
            instanceId={instanceId}
            className={itemClassName}
            ariaLabel={describeTask(box.task, describeOptions)}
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
            onContextMenu={
              onContextMenu &&
              ((event, task) => onContextMenu(event, task, group))
            }
            onKeyDown={(event, task) => onKeyDown(event, task, group)}
          />
        );
      })}
    </div>
  );
};

export default React.memo(GanttRow);
