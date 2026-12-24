import { addDays } from "date-fns";
import {
  createWorkCalendar,
  type CalendarOptions,
  type WorkCalendar,
} from "../core/calendar";
import { DAY_MS, toDate, wallTime } from "../core/dates";
import { breaksLimits, getTaskLimits } from "../core/limits";
import { resolveLinks, withDependency, withoutDependency } from "../core/links";
import { getTaskSpan, normalizeGroups, normalizeTask } from "../core/normalize";
import { createsCycle, pushDependents, schedulePlan } from "../core/schedule";
import { placeOnCalendar, shiftByWork } from "../core/work";
import type {
  DateInput,
  DependencyType,
  Task,
  TaskGroup,
  TaskGroupInput,
  TaskInput,
} from "../types/core";

type TaskChanges = Partial<Omit<TaskInput, "id">>;

/**
 * One change to a plan. These are plain JSON objects, so a language model, a
 * websocket or an undo log can produce them as well as your own code.
 */
export type GanttOperation =
  | { type: "add_group"; id?: string; name: string; description?: string }
  | {
      type: "update_group";
      groupId: string;
      name?: string;
      description?: string;
    }
  | { type: "remove_group"; groupId: string }
  | ({
      type: "add_task";
      groupId: string;
      id?: string;
      name: string;
      startDate: DateInput;
    } & TaskChanges)
  | ({ type: "update_task"; taskId: string } & TaskChanges)
  | {
      type: "move_task";
      taskId: string;
      /** Shift by this many days, or working days with a calendar. */
      days?: number;
      /** Or move it to this start, keeping its length. */
      startDate?: DateInput;
      /** Also put it into another group. */
      groupId?: string;
    }
  | { type: "remove_task"; taskId: string }
  | {
      type: "link_tasks";
      from: string;
      to: string;
      linkType?: DependencyType;
      lag?: number;
    }
  | { type: "unlink_tasks"; from: string; to: string }
  | {
      type: "arrange_tasks";
      /**
       * `"fix"` moves only tasks that break a link. `"earliest"` also pulls
       * linked tasks forward. Default: `"fix"`
       */
      mode?: "fix" | "earliest";
    };

export interface ApplyOptions {
  /** Moves tasks later when an operation breaks a dependency. Default: false */
  autoSchedule?: boolean | "push";
  /** Counts in working days and skips free ones. `{}`: Monday to Friday */
  calendar?: CalendarOptions;
}

export interface OperationResult {
  ok: boolean;
  type: string;
  /** Id of the task or group that was created or changed. */
  id?: string;
  /** What was wrong, worded so that a language model can correct itself. */
  error?: string;
}

class OperationError extends Error {}

const fail = (message: string): never => {
  throw new OperationError(message);
};

const list = (ids: string[]) =>
  ids.length === 0
    ? "There are none yet."
    : `Known ids: ${ids.slice(0, 30).join(", ")}${ids.length > 30 ? ", …" : ""}.`;

function createId(name: string, taken: ReadonlySet<string>): string {
  const base =
    name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "item";
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

function requireText(value: unknown, field: string): string {
  return typeof value === "string" && value.trim() !== ""
    ? value
    : fail(`"${field}" must be a non-empty string.`);
}

function requireDate(value: unknown, field: string): Date {
  return (
    toDate(value as DateInput) ??
    fail(
      `"${field}" must be a date such as "2026-03-01" or "2026-03-01T09:00".`,
    )
  );
}

function checkTask(task: TaskInput): Task {
  const start = requireDate(task.startDate, "startDate");
  const end = requireDate(task.endDate ?? task.startDate, "endDate");
  if (end < start) fail('"endDate" must not be before "startDate".');
  const { percent } = task;
  if (
    percent !== undefined &&
    !(typeof percent === "number" && percent >= 0 && percent <= 100)
  ) {
    fail('"percent" must be a number from 0 to 100.');
  }
  if (
    task.dependencies !== undefined &&
    !(
      Array.isArray(task.dependencies) &&
      task.dependencies.every((id) => typeof id === "string")
    )
  ) {
    fail('"dependencies" must be a list of task ids.');
  }
  // Dates were checked above.
  return normalizeTask(task)!;
}

class Plan {
  constructor(
    public groups: TaskGroup[],
    private calendar: WorkCalendar | null,
  ) {}

  group(id: unknown): TaskGroup {
    return (
      this.groups.find((group) => group.id === id) ??
      fail(
        `There is no group "${String(id)}". ${list(this.groups.map((g) => g.id))}`,
      )
    );
  }

  task(id: unknown): { group: TaskGroup; task: Task } {
    for (const group of this.groups) {
      const task = group.tasks.find((other) => other.id === id);
      if (task) return { group, task };
    }
    return fail(
      `There is no task "${String(id)}". ${list([...this.taskIds()])}`,
    );
  }

  taskIds(): Set<string> {
    return new Set(
      this.groups.flatMap((group) => group.tasks.map((task) => task.id)),
    );
  }

  editGroup(id: string, edit: (group: TaskGroup) => TaskGroup) {
    this.groups = this.groups.map((group) =>
      group.id === id ? edit(group) : group,
    );
  }

  saveTask(groupId: string, task: Task) {
    this.editGroup(groupId, (group) => ({
      ...group,
      tasks: group.tasks.map((old) => (old.id === task.id ? task : old)),
    }));
  }

  /** Returns the id of whatever changed. */
  run(operation: GanttOperation): string | undefined {
    switch (operation.type) {
      case "add_group": {
        const { type: _type, ...input } = operation;
        const name = requireText(input.name, "name");
        const taken = new Set(this.groups.map((group) => group.id));
        const id = input.id ?? createId(name, taken);
        if (taken.has(id)) fail(`A group with the id "${id}" already exists.`);
        this.groups = [...this.groups, { ...input, id, name, tasks: [] }];
        return id;
      }
      case "update_group": {
        const { type: _type, groupId, ...changes } = operation;
        this.group(groupId);
        if (changes.name !== undefined) requireText(changes.name, "name");
        this.editGroup(groupId, (group) => ({
          ...group,
          ...changes,
          id: group.id,
          tasks: group.tasks,
        }));
        return groupId;
      }
      case "remove_group": {
        const group = this.group(operation.groupId);
        this.groups = this.groups.filter((other) => other !== group);
        group.tasks.forEach((task) => this.dropLinksTo(task.id));
        return group.id;
      }
      case "add_task": {
        const { type: _type, groupId, ...input } = operation;
        this.group(groupId);
        const name = requireText(input.name, "name");
        const taken = this.taskIds();
        const id = input.id ?? createId(name, taken);
        if (taken.has(id)) fail(`A task with the id "${id}" already exists.`);
        const task = checkTask({ ...input, id, name });
        this.editGroup(groupId, (group) => ({
          ...group,
          tasks: [...group.tasks, task],
        }));
        return id;
      }
      case "update_task": {
        const { type: _type, taskId, ...changes } = operation;
        const { group, task } = this.task(taskId);
        if (changes.name !== undefined) requireText(changes.name, "name");
        this.saveTask(
          group.id,
          checkTask({ ...task, ...changes, id: task.id } as TaskInput),
        );
        return taskId;
      }
      case "move_task": {
        const { taskId, days, startDate, groupId } = operation;
        const { group, task } = this.task(taskId);
        if (days === undefined && startDate === undefined && !groupId) {
          fail('Give "days", "startDate" or "groupId".');
        }
        if (days !== undefined && !Number.isFinite(days)) {
          fail('"days" must be a number.');
        }
        const target =
          startDate === undefined ? null : requireDate(startDate, "startDate");
        const moved = this.moveTask(task, days ?? 0, target);
        if (groupId && groupId !== group.id) {
          this.group(groupId);
          this.editGroup(group.id, (old) => ({
            ...old,
            tasks: old.tasks.filter((other) => other !== task),
          }));
          this.editGroup(groupId, (old) => ({
            ...old,
            tasks: [...old.tasks, moved],
          }));
        } else {
          this.saveTask(group.id, moved);
        }
        return taskId;
      }
      case "remove_task": {
        const { group, task } = this.task(operation.taskId);
        this.editGroup(group.id, (old) => ({
          ...old,
          tasks: old.tasks.filter((other) => other !== task),
        }));
        this.dropLinksTo(task.id);
        return task.id;
      }
      case "link_tasks": {
        const { from, to, linkType = "FS", lag = 0 } = operation;
        this.task(from);
        const { group, task } = this.task(to);
        if (!["FS", "SS", "FF", "SF"].includes(linkType)) {
          fail('"linkType" must be "FS", "SS", "FF" or "SF".');
        }
        if (!Number.isFinite(lag)) fail('"lag" must be a number of days.');
        if (createsCycle({ from, to }, resolveLinks(this.groups))) {
          fail(
            `Linking "${from}" to "${to}" would create a circle: "${from}" already depends on "${to}".`,
          );
        }
        this.saveTask(
          group.id,
          withDependency(task, { from, to, type: linkType, lag }),
        );
        return to;
      }
      case "unlink_tasks": {
        const { group, task } = this.task(operation.to);
        const next = withoutDependency(task, operation.from);
        if (next.dependencies?.length === task.dependencies?.length) {
          fail(`"${operation.to}" does not depend on "${operation.from}".`);
        }
        this.saveTask(group.id, next);
        return operation.to;
      }
      case "arrange_tasks": {
        const { mode = "fix" } = operation;
        if (mode !== "fix" && mode !== "earliest") {
          fail('"mode" must be "fix" or "earliest".');
        }
        this.groups = schedulePlan(this.groups, {
          mode,
          calendar: this.calendar,
        });
        return undefined;
      }
      default:
        return fail(
          `Unknown operation "${String((operation as { type?: unknown })?.type)}".`,
        );
    }
  }

  /** Moves later what the change of a task leaves in a wrong place. */
  push(id: string) {
    pushDependents(this.groups, id, { calendar: this.calendar }).forEach(
      ({ groupId, task }) => this.saveTask(groupId, task),
    );
  }

  /** `minDate` and `maxDate` of a task count for everybody who moves it. */
  checkLimits(before: TaskGroup[]) {
    const old = new Map(
      before.flatMap(({ tasks }) => tasks.map((task) => [task.id, task])),
    );
    this.groups.forEach(({ tasks }) =>
      tasks.forEach((task) => {
        const previous = old.get(task.id);
        if (task === previous || !(task.minDate || task.maxDate)) return;
        const isBroken = breaksLimits(
          previous ? getTaskSpan(previous) : null,
          getTaskSpan(task),
          getTaskLimits(task, null),
        );
        if (isBroken) {
          fail(
            `"${task.id}" would leave the time between its "minDate" and "maxDate".`,
          );
        }
      }),
    );
  }

  private moveTask(task: Task, days: number, target: Date | null): Task {
    const { calendar } = this;
    if (calendar) {
      return target
        ? placeOnCalendar(task, calendar.nextWorkingTime(target), calendar)
        : shiftByWork(task, days * DAY_MS, calendar);
    }
    const shift = target
      ? (wallTime(target) - wallTime(task.startDate)) / DAY_MS
      : days;
    const by = (date: Date) =>
      Number.isInteger(shift)
        ? addDays(date, shift)
        : new Date(date.getTime() + shift * DAY_MS);
    return {
      ...task,
      startDate: by(task.startDate),
      endDate: by(task.endDate),
    };
  }

  private dropLinksTo(taskId: string) {
    this.groups = this.groups.map((group) =>
      group.tasks.some((task) => task.dependencies?.length)
        ? {
            ...group,
            tasks: group.tasks.map((task) => {
              const next = withoutDependency(task, taskId);
              return next.dependencies?.length === task.dependencies?.length
                ? task
                : next;
            }),
          }
        : group,
    );
  }
}

const DATE_OPERATIONS = ["add_task", "update_task", "move_task", "link_tasks"];

/**
 * Applies operations in order and returns the new data plus one result for
 * each of them. Invalid operations change nothing and report why. The input
 * is never modified.
 */
export function applyGanttOperations(
  tasks: readonly TaskGroupInput[],
  operations: readonly GanttOperation[],
  options: ApplyOptions = {},
): { tasks: TaskGroup[]; results: OperationResult[] } {
  const { calendar, autoSchedule } = options;
  const plan = new Plan(
    normalizeGroups(tasks),
    calendar ? createWorkCalendar(calendar) : null,
  );
  const results = operations.map((operation): OperationResult => {
    const type = String((operation as { type?: unknown } | null)?.type);
    const before = plan.groups;
    try {
      if (!operation || typeof operation !== "object") {
        fail("An operation must be an object.");
      }
      const id = plan.run(operation);
      if (id && autoSchedule && DATE_OPERATIONS.includes(type)) plan.push(id);
      plan.checkLimits(before);
      return { ok: true, type, id };
    } catch (error) {
      if (!(error instanceof OperationError)) throw error;
      plan.groups = before;
      return { ok: false, type, error: error.message };
    }
  });
  return { tasks: plan.groups, results };
}
