import { addDays } from "date-fns";
import type { DependencyLink, Task, TaskGroup } from "../types/core";
import { STANDARD_CALENDAR, type WorkCalendar } from "./calendar";
import { DAY_MS } from "./dates";
import { resolveLinks } from "./links";
import { getTaskSpan, type EndDateMode, type TaskSpan } from "./normalize";
import { moveToLimit } from "./work";

type Links = readonly DependencyLink[];

export interface PlanOptions {
  /** Default: the dependencies of the tasks */
  links?: Links;
  endDateMode?: EndDateMode;
  /** Skips free days and counts lag in working days. */
  calendar?: WorkCalendar | null;
}

type Placed = { groupId: string; task: Task };

/** Links by the task they start from, or by the one they lead to. */
function indexLinks(links: Links, by: "from" | "to") {
  const index = new Map<string, DependencyLink[]>();
  links.forEach((link) => {
    const list = index.get(link[by]);
    if (list) list.push(link);
    else index.set(link[by], [link]);
  });
  return index;
}

function indexTasks(groups: readonly TaskGroup[]): Map<string, Placed> {
  const tasks = new Map<string, Placed>();
  groups.forEach((group) =>
    group.tasks.forEach((task) =>
      tasks.set(task.id, { groupId: group.id, task }),
    ),
  );
  return tasks;
}

/** Linked tasks, each one after everything it depends on. Null with a cycle. */
function sortByLinks(links: Links): string[] | null {
  const outgoing = indexLinks(links, "from");
  const open = new Map<string, number>();
  links.forEach(({ from, to }) => {
    if (!open.has(from)) open.set(from, 0);
    open.set(to, (open.get(to) ?? 0) + 1);
  });
  const order = [...open.keys()].filter((id) => open.get(id) === 0);
  // The list grows while it is being read.
  for (const id of order) {
    outgoing.get(id)?.forEach(({ to }) => {
      const left = open.get(to)! - 1;
      open.set(to, left);
      if (left === 0) order.push(to);
    });
  }
  return order.length === open.size ? order : null;
}

/** Finds a dependency cycle and returns its task ids, or null. */
export function findDependencyCycle(
  groups: readonly TaskGroup[],
  links: Links = resolveLinks(groups),
): string[] | null {
  const next = indexLinks(links, "from");
  const done = new Set<string>();
  // Iterative walk: long chains must not overflow the call stack.
  for (const root of next.keys()) {
    if (done.has(root)) continue;
    const path = [root];
    const onPath = new Set(path);
    const cursor = [0];
    while (path.length > 0) {
      const id = path[path.length - 1];
      const child = next.get(id)?.[cursor[cursor.length - 1]++]?.to;
      if (child === undefined) {
        done.add(id);
        onPath.delete(id);
        path.pop();
        cursor.pop();
      } else if (onPath.has(child)) {
        return [...path.slice(path.indexOf(child)), child];
      } else if (!done.has(child)) {
        path.push(child);
        onPath.add(child);
        cursor.push(0);
      }
    }
  }
  return null;
}

/** The instant a link allows, and which end of the target it applies to. */
function getLimit(
  { type = "FS", lag = 0 }: DependencyLink,
  source: TaskSpan,
  calendar?: WorkCalendar | null,
): { limit: Date; edge: "start" | "end" } {
  const anchor = type[0] === "F" ? source.end : source.start;
  return {
    limit: calendar
      ? calendar.addWork(anchor, Math.round(lag * DAY_MS))
      : Number.isInteger(lag)
        ? addDays(anchor, lag)
        : new Date(anchor.getTime() + lag * DAY_MS),
    edge: type[1] === "S" ? "start" : "end",
  };
}

/**
 * Moves every task that breaks a link later, starting from one or several
 * changed tasks. The changed tasks respect their predecessors, too. Tasks keep
 * their length and are never moved earlier. Returns the tasks that moved. With
 * a dependency cycle there is no solution, so nothing moves.
 */
export function pushDependents(
  groups: readonly TaskGroup[],
  changedTaskId: string | Iterable<string>,
  options: PlanOptions = {},
): Placed[] {
  const { links = resolveLinks(groups), endDateMode, calendar } = options;
  const order = sortByLinks(links);
  if (!order) return [];

  const tasks = indexTasks(groups);
  const incoming = indexLinks(links, "to");
  const changed = new Set(
    typeof changedTaskId === "string" ? [changedTaskId] : changedTaskId,
  );
  const moved = new Map<string, Placed>();

  // Every task comes after its predecessors, so one pass settles all of them.
  for (const id of order) {
    const placed = tasks.get(id);
    if (!placed || placed.task.locked) continue;
    let { task } = placed;
    incoming.get(id)?.forEach((link) => {
      const source = tasks.get(link.from);
      const matters =
        changed.has(id) || changed.has(link.from) || moved.has(link.from);
      if (!source || !matters) return;
      const { limit, edge } = getLimit(
        link,
        getTaskSpan(source.task, endDateMode),
        calendar,
      );
      if (getTaskSpan(task, endDateMode)[edge] < limit) {
        task = moveToLimit(task, edge, limit, calendar, endDateMode);
      }
    });
    if (task !== placed.task) {
      const next = { ...placed, task };
      tasks.set(id, next);
      moved.set(id, next);
    }
  }
  return [...moved.values()];
}

/**
 * Arranges a whole plan at once.
 *
 * - `"fix"` moves only tasks that break a link (default)
 * - `"earliest"` also moves linked tasks forward, so that no time is lost
 *
 * Locked tasks and tasks without predecessors stay where they are. Groups
 * without a change keep their identity.
 */
export function schedulePlan(
  groups: readonly TaskGroup[],
  options: PlanOptions & { mode?: "fix" | "earliest" } = {},
): TaskGroup[] {
  const { links = resolveLinks(groups), mode = "fix" } = options;
  const { endDateMode, calendar } = options;
  const order = sortByLinks(links);
  if (!order) return [...groups];

  const tasks = indexTasks(groups);
  const incoming = indexLinks(links, "to");
  const moved = new Map<string, Task>();
  for (const id of order) {
    const placed = tasks.get(id);
    const rules = (incoming.get(id) ?? []).filter(({ from }) =>
      tasks.has(from),
    );
    if (!placed || placed.task.locked || rules.length === 0) continue;
    const span = () => getTaskSpan(task, endDateMode);
    let { task } = placed;
    const limits = rules.map((link) =>
      getLimit(
        link,
        getTaskSpan(tasks.get(link.from)!.task, endDateMode),
        calendar,
      ),
    );
    if (mode === "earliest") {
      const [first] = limits;
      task = moveToLimit(task, first.edge, first.limit, calendar, endDateMode);
      const { minDate } = task;
      if (minDate && span().start < minDate) {
        task = moveToLimit(task, "start", minDate, calendar, endDateMode);
      }
    }
    limits.forEach(({ limit, edge }) => {
      if (span()[edge] < limit) {
        task = moveToLimit(task, edge, limit, calendar, endDateMode);
      }
    });
    const before = getTaskSpan(placed.task, endDateMode);
    if (
      before.start.getTime() === span().start.getTime() &&
      before.end.getTime() === span().end.getTime()
    ) {
      continue;
    }
    tasks.set(id, { ...placed, task });
    moved.set(id, task);
  }
  return groups.map((group) =>
    group.tasks.some(({ id }) => moved.has(id))
      ? {
          ...group,
          tasks: group.tasks.map((task) => moved.get(task.id) ?? task),
        }
      : group,
  );
}

/** Ids of all tasks that directly or indirectly follow a task. */
export function getSuccessors(taskId: string, links: Links): string[] {
  const outgoing = indexLinks(links, "from");
  const found = new Set([taskId]);
  // A set can grow while it is being read.
  for (const id of found) {
    outgoing.get(id)?.forEach(({ to }) => found.add(to));
  }
  found.delete(taskId);
  return [...found];
}

/** Would this link close a circle? */
export function createsCycle(
  link: Pick<DependencyLink, "from" | "to">,
  links: Links,
): boolean {
  return (
    link.from === link.to || getSuccessors(link.to, links).includes(link.from)
  );
}

/**
 * How many days every linked task can move before the project ends later. Free
 * days do not count, because nobody works on them. Empty without links.
 */
export function getSlack(
  groups: readonly TaskGroup[],
  options: PlanOptions = {},
): Map<string, number> {
  const slack = new Map<string, number>();
  const tasks = indexTasks(groups);
  const links = (options.links ?? resolveLinks(groups)).filter(
    ({ from, to }) => tasks.has(from) && tasks.has(to),
  );
  const order = sortByLinks(links);
  if (!order) return slack;

  const calendar = options.calendar ?? STANDARD_CALENDAR;
  const outgoing = indexLinks(links, "from");
  const spans = new Map(
    order.map((id) => [
      id,
      getTaskSpan(tasks.get(id)!.task, options.endDateMode),
    ]),
  );
  let projectEnd = new Date(-8.64e15);
  spans.forEach(({ end }) => {
    if (end > projectEnd) projectEnd = end;
  });

  for (const id of order.reverse()) {
    const own = spans.get(id)!;
    let least = calendar.workBetween(own.end, projectEnd);
    outgoing.get(id)?.forEach((link) => {
      const { limit, edge } = getLimit(link, own, options.calendar);
      const gap = calendar.workBetween(limit, spans.get(link.to)![edge]);
      least = Math.min(least, Math.max(0, gap) + slack.get(link.to)! * DAY_MS);
    });
    slack.set(id, least / DAY_MS);
  }
  return slack;
}

/**
 * Ids of the tasks that decide the end of the project: delaying any of them
 * delays the last task. A free weekend between two tasks does not count as
 * room to move. Needs dependencies; without links the result is empty.
 */
export function getCriticalPath(
  groups: readonly TaskGroup[],
  options: PlanOptions = {},
): string[] {
  // Less than a working day of slack counts as none.
  return [...getSlack(groups, options)]
    .filter(([, days]) => days < 1)
    .map(([id]) => id)
    .reverse();
}
