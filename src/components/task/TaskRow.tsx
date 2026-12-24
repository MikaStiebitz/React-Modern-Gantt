import React, { useCallback, useMemo, useRef, useState } from "react";
import { layoutGroup } from "../../core/layout";
import { resolveSnap } from "../../core/snap";
import { createTimeScale } from "../../core/timeScale";
import { useInstanceId } from "../../hooks/internal";
import { englishTexts } from "../../locales/en";
import { replaceTask, useTaskData } from "../../hooks/useTaskData";
import { useTaskDrag, type DragPreview } from "../../hooks/useTaskDrag";
import {
  ViewMode,
  type Task,
  type TaskEditAction,
  type TaskGroup,
  type TaskRowProps,
} from "../../types";
import Tooltip from "../ui/Tooltip";
import GanttRow from "./GanttRow";

const NOTHING: ReadonlySet<string> = new Set();

/**
 * A single group row for custom layouts. `GanttChart` does not need it, but
 * both use the same scale, layout and drag code.
 */
const TaskRow: React.FC<TaskRowProps> = ({
  taskGroup,
  startDate,
  endDate,
  monthWidth,
  editMode = true,
  allowProgressEdit = true,
  allowTaskResize = true,
  allowTaskMove = true,
  showProgress = false,
  className = "",
  tooltipClassName = "",
  smoothDragging = true,
  movementThreshold = 3,
  onTaskUpdate,
  onTaskClick,
  onTaskSelect,
  onAutoScrollChange,
  viewMode = ViewMode.MONTH,
  stackTasks = false,
  scrollContainerRef,
  infiniteScroll = false,
  renderTask,
  renderTooltip,
  getTaskColor,
}) => {
  const gridRef = useRef<HTMLDivElement>(null);
  const instanceId = useInstanceId();
  const input = useMemo(() => [taskGroup], [taskGroup]);
  const [groups, setGroups] = useTaskData(input);
  const [hover, setHover] = useState<{ task: Task; x: number } | null>(null);

  const scale = useMemo(
    () =>
      createTimeScale({
        viewMode,
        start: startDate,
        end: endDate,
        unitWidth: monthWidth,
      }),
    [viewMode, startDate, endDate, monthWidth],
  );

  const save = ({ task }: DragPreview) => {
    setGroups(replaceTask(groups, task, taskGroup.id));
    onTaskUpdate?.(taskGroup.id, task);
  };
  const { preview, startDrag, wasDragged } = useTaskDrag({
    gridRef,
    scrollRef: scrollContainerRef ?? gridRef,
    scale,
    snap: resolveSnap("auto", viewMode),
    getRules: () => ({
      limits: infiniteScroll ? null : scale,
      canMove: allowTaskMove,
      canRegroup: false,
    }),
    progressStep: 1,
    minBarWidth: 8,
    holdDelay: 280,
    edgeSize: 48,
    edgeSpeed: 1_100,
    smooth: smoothDragging,
    threshold: movementThreshold,
    onCommit: save,
    onAutoScroll: onAutoScrollChange,
  });

  const can = useCallback(
    (_task: Task, _group: TaskGroup, action: TaskEditAction) =>
      (action === "move" && allowTaskMove) ||
      (action === "resize" && allowTaskResize) ||
      (action === "progress" && allowProgressEdit),
    [allowTaskMove, allowTaskResize, allowProgressEdit],
  );

  if (!groups[0]) return null;
  const [shown] = preview
    ? replaceTask(groups, preview.task, taskGroup.id)
    : groups;
  const layout = layoutGroup(shown, {
    scale,
    layout: stackTasks ? "stacked" : "packed",
  });
  const left = () => gridRef.current?.getBoundingClientRect().left ?? 0;
  const tooltipTask = preview?.task ?? hover?.task;

  return (
    <div ref={gridRef} style={{ position: "relative" }}>
      <GanttRow
        layout={layout}
        preview={preview}
        draw={null}
        visible={null}
        isTree={false}
        isDropTarget={false}
        rowHeight={40}
        hoveredTaskId={hover?.task.id ?? null}
        selected={NOTHING}
        critical={null}
        editMode={editMode}
        can={can}
        showProgress={showProgress}
        linked={NOTHING}
        showBaselines={false}
        labels="inside"
        showName={false}
        instanceId={instanceId}
        className={className}
        describeOptions={{ viewMode }}
        texts={englishTexts}
        getTaskColor={getTaskColor}
        renderTask={renderTask}
        onDragStart={startDrag}
        onHover={(event, task) =>
          setHover(
            event && task
              ? {
                  task,
                  x: event.currentTarget.getBoundingClientRect().left - left(),
                }
              : null,
          )
        }
        onClick={(_event, task, group) => {
          if (wasDragged()) return;
          onTaskClick?.(task, group);
          onTaskSelect?.(task, true);
        }}
        onKeyDown={(event, task, group) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          onTaskClick?.(task, group);
          onTaskSelect?.(task, true);
        }}
      />
      {tooltipTask && (
        <Tooltip
          task={tooltipTask}
          position={{ x: preview ? preview.x : (hover?.x ?? 0), y: -8 }}
          dragType={
            preview && preview.type !== "progress" ? preview.type : null
          }
          showProgress={showProgress}
          className={tooltipClassName}
          viewMode={viewMode}
          renderTooltip={renderTooltip}
        />
      )}
    </div>
  );
};

export default TaskRow;
