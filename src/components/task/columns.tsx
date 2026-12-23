import type { ReactNode } from "react";
import { format, type Locale } from "date-fns";
import { getTaskRange } from "../../core/range";
import type { EndDateMode } from "../../core/normalize";
import { parseDependency } from "../../core/links";
import type {
  GanttColumn,
  GanttColumnDefinition,
  Task,
  TaskGroup,
} from "../../types";
import { formatTaskDuration, hasTime } from "../../utils/format";

interface Context {
  locale?: Locale;
  endDateMode?: EndDateMode;
}

/** Short, because columns are narrow. Shifts show their time instead. */
function formatCell(date: Date, task: Task, locale?: Locale): string {
  return hasTime(task)
    ? format(date, "p", { locale })
    : format(date, "d MMM", { locale });
}

/** A group reads like one long task from its first to its last day. */
function asTask(group: TaskGroup, context: Context): Task | null {
  if (group.tasks.length === 0) return null;
  const range = getTaskRange([group], context.endDateMode);
  if (!range) return null;
  const last = group.tasks.reduce((a, b) => (b.endDate > a.endDate ? b : a));
  const known = group.tasks.filter(({ percent }) => percent !== undefined);
  return {
    id: group.id,
    name: group.name,
    startDate: range.start,
    endDate: last.endDate,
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
      render: forTask((t) => formatCell(t.startDate, t, context.locale)),
    },
    end: {
      header: "End",
      width: 72,
      align: "left",
      render: forTask((t) => formatCell(t.endDate, t, context.locale)),
    },
    duration: {
      header: "Duration",
      width: 76,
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
