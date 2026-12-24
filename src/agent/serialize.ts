import { format, isValid } from "date-fns";
import { isMidnight } from "../core/dates";
import { resolveLinks } from "../core/links";
import { createWorkCalendar, type CalendarOptions } from "../core/calendar";
import { isLate } from "../core/limits";
import { getTaskSpan, normalizeGroups } from "../core/normalize";
import { getCriticalPath } from "../core/schedule";
import { DAY_MS, HOUR_MS, wallTime } from "../core/dates";
import { formatTaskDuration, type FormatOptions } from "../utils/format";
import type { Task, TaskGroup, TaskGroupInput } from "../types/core";

/** Local date, without a time when it is midnight. The inverse of `toDate`. */
export function toDateString(date: Date): string {
  if (!isValid(date)) return "";
  if (isMidnight(date)) return format(date, "yyyy-MM-dd");
  const time = date.getMilliseconds()
    ? "HH:mm:ss.SSS"
    : date.getSeconds()
      ? "HH:mm:ss"
      : "HH:mm";
  return format(date, `yyyy-MM-dd'T'${time}`);
}

/** Turns a plan into plain JSON data that `parseGantt` reads back. */
export function serializeGantt(tasks: readonly TaskGroupInput[]): {
  groups: TaskGroupInput[];
} {
  return {
    groups: normalizeGroups(tasks).map((group) => ({
      ...group,
      tasks: group.tasks.map((task) => ({
        ...task,
        startDate: toDateString(task.startDate),
        endDate: toDateString(task.endDate),
        ...(task.baseline && {
          baseline: {
            startDate: toDateString(task.baseline.startDate),
            endDate: toDateString(task.baseline.endDate),
          },
        }),
        ...(task.minDate && { minDate: toDateString(task.minDate) }),
        ...(task.maxDate && { maxDate: toDateString(task.maxDate) }),
        ...(task.deadline && { deadline: toDateString(task.deadline) }),
      })),
    })),
  };
}

/**
 * Reads a plan from JSON text or data. Accepts `{ groups: [...] }` or a list of
 * groups, also inside a Markdown code block. Problems are reported, not thrown.
 */
export function parseGantt(input: unknown): {
  tasks: TaskGroup[];
  problems: string[];
} {
  const problems: string[] = [];
  let data = input;
  if (typeof input === "string") {
    const json = /```(?:json)?\s*([\s\S]*?)```/.exec(input)?.[1] ?? input;
    try {
      data = JSON.parse(json);
    } catch {
      return { tasks: [], problems: ["The text is not valid JSON."] };
    }
  }
  const groups = Array.isArray(data)
    ? data
    : (data as { groups?: unknown } | null)?.groups;
  if (!Array.isArray(groups)) {
    return {
      tasks: [],
      problems: ['Expected { "groups": [...] } or a list of groups.'],
    };
  }

  const tasks = normalizeGroups(groups as TaskGroupInput[], (problem) =>
    problems.push(problem),
  );

  const seen = new Set<string>();
  tasks.forEach((group) =>
    group.tasks.forEach((task) => {
      if (seen.has(task.id)) {
        problems.push(`The task id "${task.id}" is used more than once.`);
      }
      seen.add(task.id);
    }),
  );
  resolveLinks(tasks).forEach(({ from, to }) => {
    if (!seen.has(from)) {
      problems.push(`Task "${to}" depends on "${from}", which does not exist.`);
    }
  });
  return { tasks, problems };
}

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

function describe(
  task: Task,
  now: Date,
  calendar: FormatOptions["calendar"],
): string {
  const span = getTaskSpan(task);
  const facts: string[] = [];
  if (task.milestone) {
    facts.push(`milestone on ${toDateString(task.startDate)}`);
  } else {
    const days = (wallTime(span.end) - wallTime(span.start)) / DAY_MS;
    const hours = (span.end.getTime() - span.start.getTime()) / HOUR_MS;
    facts.push(
      `${toDateString(task.startDate)} to ${toDateString(task.endDate)}`,
      calendar && Number.isInteger(days)
        ? formatTaskDuration(task, { calendar })
        : Number.isInteger(days)
          ? plural(days, "day")
          : Number.isInteger(hours * 10)
            ? plural(hours, "hour")
            : formatTaskDuration(task),
    );
  }
  if (task.percent !== undefined) facts.push(`${task.percent}% done`);
  if (!task.milestone && span.end < now && (task.percent ?? 100) < 100) {
    facts.push("overdue");
  }
  if (task.dependencies?.length) {
    facts.push(`after ${task.dependencies.join(" and ")}`);
  }
  if (task.minDate) facts.push(`not before ${toDateString(task.minDate)}`);
  if (task.maxDate) facts.push(`has to end by ${toDateString(task.maxDate)}`);
  if (task.deadline) {
    facts.push(
      `deadline ${toDateString(task.deadline)}${isLate(task, span) ? " (missed)" : ""}`,
    );
  }
  if (task.locked) facts.push("locked");
  return `- ${task.id} "${task.name}": ${facts.join(", ")}`;
}

/**
 * The plan as short text, for the prompt of a language model. Much smaller
 * than JSON, and it says what the data only implies: overdue tasks and the
 * critical path.
 */
export function describeGantt(
  tasks: readonly TaskGroupInput[],
  options: { now?: Date; calendar?: CalendarOptions } = {},
): string {
  const { now = new Date() } = options;
  const calendar = options.calendar
    ? createWorkCalendar(options.calendar)
    : null;
  const groups = normalizeGroups(tasks);
  const lines = [`Today is ${format(now, "yyyy-MM-dd (EEEE)")}.`];
  if (groups.length === 0) lines.push("The plan is empty.");
  groups.forEach((group) => {
    lines.push(
      "",
      `Group ${group.id} "${group.name}"${group.tasks.length ? "" : " (no tasks)"}`,
      ...group.tasks.map((task) => describe(task, now, calendar)),
    );
  });
  const critical = getCriticalPath(groups, { calendar });
  if (critical.length > 1) {
    lines.push("", `Critical path: ${critical.join(" > ")}`);
  }
  return lines.join("\n");
}
