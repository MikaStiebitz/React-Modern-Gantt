import React from "react";
import { ViewMode, type TooltipProps } from "../../types";
import {
  formatTaskDate,
  formatTaskDuration,
  resolveLocale,
} from "../../utils/format";

const ACTIONS = {
  move: "Moving task",
  "resize-left": "Changing start",
  "resize-right": "Changing end",
} as const;

/** Details of a task, shown while it is hovered, focused or dragged. */
const Tooltip: React.FC<TooltipProps> = ({
  task,
  position,
  dragType,
  showProgress = false,
  className = "",
  viewMode = ViewMode.MONTH,
  locale,
  renderTooltip,
}) => {
  const dateLocale = resolveLocale(locale);
  return (
    <div
      className={`rmg-tooltip rmg-tooltip-visible ${className}`}
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
      role="tooltip"
      data-rmg-component="tooltip"
    >
      {renderTooltip ? (
        renderTooltip({
          task,
          position,
          dragType,
          startDate: task.startDate,
          endDate: task.endDate,
          viewMode,
        })
      ) : (
        <>
          <div className="rmg-tooltip-title" data-rmg-component="tooltip-title">
            {task.name || "Unnamed Task"}
          </div>
          {dragType && (
            <div
              className="rmg-tooltip-action"
              data-rmg-component="tooltip-action"
            >
              {ACTIONS[dragType]}
            </div>
          )}
          <dl
            className="rmg-tooltip-content"
            data-rmg-component="tooltip-content"
          >
            {task.milestone ? (
              <TooltipRow label="Date">
                {formatTaskDate(task.startDate, task, dateLocale)}
              </TooltipRow>
            ) : (
              <>
                <TooltipRow label="Start">
                  {formatTaskDate(task.startDate, task, dateLocale)}
                </TooltipRow>
                <TooltipRow label="End">
                  {formatTaskDate(task.endDate, task, dateLocale)}
                </TooltipRow>
                <TooltipRow label="Duration">
                  {formatTaskDuration(task)}
                </TooltipRow>
              </>
            )}
            {showProgress && typeof task.percent === "number" && (
              <TooltipRow label="Progress">{task.percent}%</TooltipRow>
            )}
          </dl>
        </>
      )}
    </div>
  );
};

const TooltipRow: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="rmg-tooltip-row" data-rmg-component="tooltip-row">
    <dt className="rmg-tooltip-label">{label}</dt>
    <dd className="rmg-tooltip-value">{children}</dd>
  </div>
);

export default Tooltip;
