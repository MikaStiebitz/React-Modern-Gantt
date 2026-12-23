import type { ReactNode } from "react";
import { getTaskRange } from "../../core/range";
import { toEndDate } from "../../core/normalize";
import { parseDependency } from "../../core/links";
import type {
  GanttColumn,
  GanttColumnDefinition,
  Task,
  TaskGroup,
} from "../../types";
import {
  formatTaskCells,
  formatTaskDuration,
  isTimeView,
  type FormatOptions,
} from "../../utils/format";

type Context = FormatOptions;

/** A group reads like one long task from its first to its last day. */
function asTask(group: TaskGroup, context: Context): Task | null {
  if (group.tasks.length === 0) return null;
  const range = getTaskRange([group], context.endDateMode);
  if (!range) return null;
  const known = group.tasks.filter(({ percent }) => percent !== undefined);
  return {
    id: group.id,
    name: group.name,
    startDate: range.start,
    endDate: toEndDate(range.start, range.end, context.endDateMode),
    percent: known.length
      ? Math.round(
          known.reduce((sum, task) => sum + (task.percent ?? 0), 0) /
            known.length,
        )
      : undefined,
  };
}

export interface ResolvedColumn {
  id: string;
  header: ReactNode;
  width: number;
  align: "left" | "right" | "center";
  render: (task: Task | null, group: TaskGroup) => ReactNode;
}

export function resolveColumns(
  columns: readonly GanttColumn[] | undefined,
  context: Context,
): ResolvedColumn[] {
  const forTask =
    (render: (task: Task) => ReactNode): ResolvedColumn["render"] =>
    (task, group) => {
      const subject = task ?? asTask(group, context);
      return subject ? render(subject) : null;
    };
  const builtIn: Record<string, Omit<ResolvedColumn, "id">> = {
    start: {
      header: "Start",
      width: 72,
      align: "left",
      render: forTask((t) => formatTaskCells(t, context).start),
    },
    end: {
      header: "End",
      width: 72,
      align: "left",
      render: forTask((t) => formatTaskCells(t, context).end),
    },
    duration: {
      header: "Duration",
      // "12 min 30 s" needs more room than "12 days".
      width: isTimeView(context.viewMode) ? 108 : 76,
      align: "right",
      render: forTask((t) =>
        t.milestone ? "" : formatTaskDuration(t, context.endDateMode),
      ),
    },
    progress: {
      header: "Done",
      width: 56,
      align: "right",
      render: forTask((t) =>
        t.percent === undefined || t.milestone ? "" : `${t.percent}%`,
      ),
    },
    predecessors: {
      header: "After",
      width: 96,
      align: "left",
      render: (task) =>
        task?.dependencies
          ?.map((value) => parseDependency(value, task.id).from)
          .join(", "),
    },
  };

  return (columns ?? []).flatMap((column): ResolvedColumn[] => {
    if (typeof column === "string") {
      const known = builtIn[column];
      return known ? [{ id: column, ...known }] : [];
    }
    const custom: GanttColumnDefinition = column;
    return [
      {
        id: custom.id,
        header: custom.header,
        width: custom.width ?? 90,
        align: custom.align ?? "left",
        render: (task, group) => custom.render({ task, group }),
      },
    ];
  });
}
