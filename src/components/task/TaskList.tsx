import React from "react";
import {
  DEFAULT_ROW_HEIGHT,
  getGroupHeight,
  type GroupLayout,
} from "../../core/layout";
import { CollisionService } from "../../services/CollisionService";
import type { Task, TaskGroup, TaskListProps } from "../../types";
import type { GanttTexts } from "../../locales/types";
import { englishTexts } from "../../locales/en";
import type { ResolvedColumn } from "./columns";
import GroupIcon from "./GroupIcon";
import GroupToggle from "./GroupToggle";

const NO_COLUMNS: ResolvedColumn[] = [];

interface InternalTaskListProps extends TaskListProps {
  /** Heights as computed by the chart, so both sides always line up. */
  layouts?: GroupLayout[];
  listRef?: React.Ref<HTMLDivElement>;
  style?: React.CSSProperties;
  hasBands?: boolean;
  /** Only used by the tree layout to skip rows that are out of view. */
  isVisible?: (index: number) => boolean;
  columns?: ResolvedColumn[];
  side?: string;
  texts?: GanttTexts;
  /** Shown at the edge of the list. */
  children?: React.ReactNode;
}

/** Runs a click handler for Enter and Space on elements that are not buttons. */
const onActivate = (action: () => void) => (event: React.KeyboardEvent) => {
  if (event.target !== event.currentTarget) return;
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  action();
};

/** The list of groups (and in the tree layout, tasks) left of the timeline. */
const TaskList: React.FC<InternalTaskListProps> = ({
  tasks = [],
  texts = englishTexts,
  headerLabel = texts.resources,
  showIcon = false,
  showTaskCount = false,
  showDescription = true,
  rowHeight = DEFAULT_ROW_HEIGHT,
  className = "",
  onGroupClick,
  onTaskClick,
  onToggleGroup,
  viewMode,
  stackTasks = false,
  layout,
  collapsedGroups,
  showTimelineHeader = true,
  hasBands = false,
  layouts,
  listRef,
  style,
  isVisible,
  columns = NO_COLUMNS,
  side,
  renderGroup,
  children,
}) => {
  const isTree = layout === "tree";

  const getHeight = (group: TaskGroup, index: number): number => {
    if (layouts?.[index]) return layouts[index].height;
    if (isTree) {
      const isCollapsed = collapsedGroups?.includes(group.id);
      return rowHeight * (1 + (isCollapsed ? 0 : (group.tasks?.length ?? 0)));
    }
    const rows = CollisionService.detectOverlaps(
      group.tasks,
      viewMode,
      stackTasks || layout === "stacked",
    );
    return getGroupHeight(rows.length, rowHeight);
  };

  const renderCells = (group: TaskGroup, task: Task | null) =>
    columns.map(({ id, width, align, render }) => (
      <span
        key={id}
        className="rmg-list-cell"
        style={{ width: `${width}px`, textAlign: align }}
        data-column={id}
      >
        {render(task, group)}
      </span>
    ));

  const renderTree = (group: TaskGroup) => {
    const isCollapsed = Boolean(collapsedGroups?.includes(group.id));
    const row = { height: `${rowHeight}px` };
    return (
      <>
        <div className="rmg-tree-group" style={row}>
          <GroupToggle
            group={group}
            isCollapsed={isCollapsed}
            onToggle={onToggleGroup}
            texts={texts}
          />
          <span
            className="rmg-task-group-name"
            data-rmg-component="task-group-name"
          >
            {renderGroup
              ? renderGroup({ group, isCollapsed })
              : group.name || texts.unnamedGroup}
          </span>
          {columns.length === 0 && (
            <span className="rmg-task-group-count">{group.tasks.length}</span>
          )}
          {renderCells(group, null)}
        </div>
        {!isCollapsed &&
          group.tasks.map((task) => (
            <div
              key={task.id}
              className="rmg-tree-task"
              style={row}
              title={task.name}
              onClick={(event) => {
                event.stopPropagation();
                onTaskClick?.(task, group);
              }}
              data-tree-task={task.id}
            >
              <span className="rmg-tree-task-name">{task.name}</span>
              {columns.length === 0 &&
                typeof task.percent === "number" &&
                !task.milestone && (
                  <span className="rmg-tree-task-percent">{task.percent}%</span>
                )}
              {renderCells(group, task)}
            </div>
          ))}
      </>
    );
  };

  return (
    <div
      ref={listRef}
      className={`rmg-task-list ${className}`}
      style={style}
      data-rmg-component="task-list"
      data-side={side}
    >
      <div
        className="rmg-task-list-header"
        data-show-timeline-header={showTimelineHeader}
        data-has-bands={hasBands ? "true" : undefined}
      >
        <span className="rmg-list-header-name">{headerLabel}</span>
        {columns.map(({ id, header, width, align }) => (
          <span
            key={id}
            className="rmg-list-cell"
            style={{ width: `${width}px`, textAlign: align }}
          >
            {header}
          </span>
        ))}
      </div>

      {(Array.isArray(tasks) ? tasks : []).map((group, index) => {
        if (!group) return null;
        const click = () => onGroupClick?.(group);
        const interactive = onGroupClick && !isTree;
        return (
          <div
            key={`task-group-${group.id || "unknown"}`}
            className={`rmg-task-group ${isTree ? "rmg-task-group-tree" : ""}`}
            style={{ height: `${getHeight(group, index)}px` }}
            onClick={click}
            {...(interactive
              ? { role: "button", tabIndex: 0, onKeyDown: onActivate(click) }
              : null)}
            data-clickable={onGroupClick ? "true" : undefined}
            data-testid={`task-group-${group.id || "unknown"}`}
            data-rmg-component="task-group"
            data-group-id={group.id}
          >
            {isVisible && !isVisible(index) ? null : isTree ? (
              renderTree(group)
            ) : (
              <div className="rmg-list-row">
                <div className="rmg-list-main">
                  {renderGroup ? (
                    renderGroup({ group, isCollapsed: false })
                  ) : (
                    <>
                      <div className="rmg-task-group-content">
                        {showIcon && group.icon && (
                          <GroupIcon icon={group.icon} />
                        )}
                        <div
                          className="rmg-task-group-name"
                          data-rmg-component="task-group-name"
                          title={group.name}
                        >
                          {group.name || texts.unnamedGroup}
                        </div>
                      </div>
                      {showDescription && group.description && (
                        <div
                          className="rmg-task-group-description"
                          data-rmg-component="task-group-description"
                          title={group.description}
                        >
                          {group.description}
                        </div>
                      )}
                      {showTaskCount && group.tasks?.length > 0 && (
                        <div
                          className="rmg-task-group-count"
                          data-rmg-component="task-group-count"
                        >
                          {texts.taskCount(group.tasks.length)}
                        </div>
                      )}
                    </>
                  )}
                </div>
                {renderCells(group, null)}
              </div>
            )}
          </div>
        );
      })}
      {children}
    </div>
  );
};

export default React.memo(TaskList);
