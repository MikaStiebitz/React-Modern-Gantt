import React from "react";
import { parseDependency } from "../../core/links";
import {
  ViewMode,
  type GanttTooltipItem,
  type GanttTooltipRow,
  type TooltipProps,
} from "../../types";
import {
  formatTaskDate,
  formatTaskDuration,
  formatTaskSpan,
  resolveLocale,
  resolveTexts,
  type FormatOptions,
} from "../../utils/format";

const ACTIONS = {
  move: "moving",
  "resize-left": "changingStart",
  "resize-right": "changingEnd",
} as const;

const DEFAULT_ITEMS: readonly GanttTooltipItem[] = ["start", "end", "duration"];
const NO_TASKS: never[] = [];

/** Details of a task, shown while it is hovered, focused or dragged. */
const Tooltip: React.FC<TooltipProps> = ({
  task,
  group,
  position,
  dragType,
  showProgress = false,
  className = "",
  viewMode = ViewMode.MONTH,
  endDateMode,
  locale,
  items = showProgress ? [...DEFAULT_ITEMS, "progress"] : DEFAULT_ITEMS,
  heldBy = NO_TASKS,
  problem = null,
  texts: ownTexts,
  dateFormats,
  calendar,
  slack,
  getTaskName = (id) => id,
  renderTooltip,
}) => {
  const texts = resolveTexts(ownTexts);
  const options: FormatOptions = {
    endDateMode,
    viewMode,
    locale: resolveLocale(locale),
    texts,
    dateFormats,
    calendar,
  };
  const { start, end } = formatTaskSpan(task, options);
  const duration = task.milestone ? "" : formatTaskDuration(task, options);

  const builtIn: Record<
    Exclude<GanttTooltipItem, GanttTooltipRow>,
    [label: string, value: React.ReactNode]
  > = {
    group: [texts.group, group?.name],
    start: [task.milestone ? texts.date : texts.start, start],
    end: [texts.end, task.milestone ? null : end],
    duration: [texts.duration, duration],
    progress: [
      texts.progress,
      typeof task.percent === "number" && !task.milestone
        ? `${task.percent}%`
        : null,
    ],
    predecessors: [
      texts.predecessors,
      task.dependencies
        ?.map((value) => getTaskName(parseDependency(value, task.id).from))
        .join(", "),
    ],
    slack: [
      texts.slack,
      slack === undefined ? null : texts.days(Math.floor(slack)),
    ],
    deadline: [
      texts.deadline,
      task.deadline ? formatTaskDate(task.deadline, options) : null,
    ],
  };

  const rows = (
    <dl className="rmg-tooltip-content" data-rmg-component="tooltip-content">
      {items.map((item) => {
        const [id, label, value] =
          typeof item === "string"
            ? [item, ...(builtIn[item] ?? ["", null])]
            : [item.id, item.label, item.render({ task, group })];
        if (value == null || value === "" || value === false) return null;
        return (
          <div
            key={id}
            className="rmg-tooltip-row"
            data-rmg-component="tooltip-row"
          >
            <dt className="rmg-tooltip-label">{label}</dt>
            <dd className="rmg-tooltip-value">{value}</dd>
          </div>
        );
      })}
    </dl>
  );

  return (
    <div
      className={`rmg-tooltip rmg-tooltip-visible ${
        renderTooltip ? "rmg-tooltip-custom" : ""
      } ${className}`}
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
      role="tooltip"
      data-rmg-component="tooltip"
    >
      {renderTooltip ? (
        renderTooltip({
          task,
          group,
          position,
          dragType,
          problem,
          startDate: task.startDate,
          endDate: task.endDate,
          viewMode,
          start,
          end,
          duration,
          heldBy,
          rows,
        })
      ) : (
        <>
          <div className="rmg-tooltip-title" data-rmg-component="tooltip-title">
            {task.name || texts.unnamedTask}
          </div>
          {dragType && (
            <div
              className={`rmg-tooltip-action ${problem ? "rmg-tooltip-problem" : ""}`}
              data-rmg-component="tooltip-action"
            >
              {problem ??
                (heldBy.length > 0
                  ? texts.heldBack(heldBy.map(({ name }) => name))
                  : texts[ACTIONS[dragType]])}
            </div>
          )}
          {rows}
        </>
      )}
    </div>
  );
};

export default Tooltip;
