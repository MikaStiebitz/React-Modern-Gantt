import { addDays } from "date-fns";
import type { DependencyLink, Task, TaskGroup } from "../types/core";
import { DAY_MS, isMidnight, wallTime } from "./dates";
import { resolveLinks } from "./links";
import { getTaskSpan, withTaskSpan, type EndDateMode } from "./normalize";

type Links = readonly DependencyLink[];

/** Moves both ends of a task, keeping its length. */
function shiftTask(task: Task, from: Date, to: Date, mode?: EndDateMode): Task {
  const { start, end } = getTaskSpan(task, mode);
  // A task made of whole days stays one.
  if (isMidnight(start) && isMidnight(end)) {
    const days = Math.ceil((wallTime(to) - wallTime(from)) / DAY_MS);
    const span = { start: addDays(start, days), end: addDays(end, days) };
    return withTaskSpan(task, span, mode);
  }
  const ms = to.getTime() - from.getTime();
  const shift = (date: Date) => new Date(date.getTime() + ms);
  return withTaskSpan(task, { start: shift(start), end: shift(end) }, mode);
}

/** Finds a dependency cycle and returns its task ids, or null. */
export function findDependencyCycle(
  groups: readonly TaskGroup[],
  links: Links = resolveLinks(groups),
): string[] | null {
  const next = new Map<string, string[]>();
  links.forEach(({ from, to }) => {
    next.set(from, [...(next.get(from) ?? []), to]);
  });

  const done = new Set<string>();
  // Iterative walk: long chains must not overflow the call stack.
  for (const root of next.keys()) {
    if (done.has(root)) continue;
    const path = [root];
    const onPath = new Set(path);
    const cursor = [0];
    while (path.length > 0) {
      const id = path[path.length - 1];
      const child = next.get(id)?.[cursor[cursor.length - 1]++];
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

type Placed = { groupId: string; task: Task };

function indexTasks(groups: readonly TaskGroup[]): Map<string, Placed> {
  const tasks = new Map<string, Placed>();
  groups.forEach((group) =>
    group.tasks.forEach((task) =>
      tasks.set(task.id, { groupId: group.id, task }),
    ),
  );
  return tasks;
}

/** The instant a link allows, and which end of the target it applies to. */
function getLimit(
  link: DependencyLink,
  source: Task,
  mode?: EndDateMode,
): { limit: Date; end: "start" | "end" } {
  const { type = "FS", lag = 0 } = link;
  const span = getTaskSpan(source, mode);
  const anchor = type[0] === "F" ? span.end : span.start;
  return {
    limit: Number.isInteger(lag)
      ? addDays(anchor, lag)
      : new Date(anchor.getTime() + lag * DAY_MS),
    end: type[1] === "S" ? "start" : "end",
  };
}

/**
 * Moves every task that breaks a link later, starting from one changed task.
 * The changed task itself respects its predecessors, too. Tasks keep their
 * length and are never moved earlier. Returns the tasks that moved. With a
 * dependency cycle there is no solution, so nothing moves.
 */
export function pushDependents(
  groups: readonly TaskGroup[],
  changedTaskId: string,
  options: { links?: Links; endDateMode?: EndDateMode } = {},
): Placed[] {
  const links = options.links ?? resolveLinks(groups);
  if (findDependencyCycle(groups, links)) return [];

  const tasks = indexTasks(groups);
  const outgoing = new Map<string, DependencyLink[]>();
  links.forEach((link) => {
    outgoing.set(link.from, [...(outgoing.get(link.from) ?? []), link]);
  });

  const moved = new Set<string>();
  /** Moves the target of a link if needed. */
  const enforce = (link: DependencyLink): boolean => {
    const source = tasks.get(link.from);
    const target = tasks.get(link.to);
    if (!source || !target || target.task.locked) return false;
    const { limit, end } = getLimit(link, source.task, options.endDateMode);
    const current = getTaskSpan(target.task, options.endDateMode)[end];
    if (current >= limit) return false;
    tasks.set(link.to, {
      ...target,
      task: shiftTask(target.task, current, limit, options.endDateMode),
    });
    moved.add(link.to);
    return true;
  };

  links.filter(({ to }) => to === changedTaskId).forEach(enforce);
  const queue = [changedTaskId];
  while (queue.length > 0) {
    for (const link of outgoing.get(queue.shift()!) ?? []) {
      if (enforce(link)) queue.push(link.to);
    }
  }
  return [...moved].map((id) => tasks.get(id)!);
}

/** Ids of all tasks that directly or indirectly follow a task. */
export function getSuccessors(taskId: string, links: Links): string[] {
  const found = new Set<string>();
  const queue = [taskId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    links.forEach(({ from, to }) => {
      if (from === id && to !== taskId && !found.has(to)) {
        found.add(to);
        queue.push(to);
      }
    });
  }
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

/** Milliseconds of Saturdays and Sundays between two wall times. */
function weekendTime(from: number, to: number): number {
  let total = 0;
  for (let day = Math.floor(from / DAY_MS) * DAY_MS; day < to; day += DAY_MS) {
    if (new Date(day).getUTCDay() % 6 !== 0) continue;
    total += Math.min(to, day + DAY_MS) - Math.max(from, day);
  }
  return total;
}

/**
 * Ids of the tasks that decide the end of the project: delaying any of them
 * delays the last task. A free weekend between two tasks does not count as
 * room to move. Needs dependencies; without links the result is empty.
 */
export function getCriticalPath(
  groups: readonly TaskGroup[],
  options: { links?: Links; endDateMode?: EndDateMode } = {},
): string[] {
  const links = options.links ?? resolveLinks(groups);
  if (links.length === 0 || findDependencyCycle(groups, links)) return [];

  const spans = new Map<string, { start: number; end: number }>();
  groups.forEach((group) =>
    group.tasks.forEach((task) => {
      const { start, end } = getTaskSpan(task, options.endDateMode);
      spans.set(task.id, { start: wallTime(start), end: wallTime(end) });
    }),
  );

  const outgoing = new Map<string, DependencyLink[]>();
  const incoming = new Map<string, number>();
  const linked = new Set<string>();
  links.forEach((link) => {
    const { from, to } = link;
    if (!spans.has(from) || !spans.has(to)) return;
    linked.add(from).add(to);
    outgoing.set(from, [...(outgoing.get(from) ?? []), link]);
    incoming.set(to, (incoming.get(to) ?? 0) + 1);
  });

  const order = [...linked].filter((id) => !incoming.get(id));
  for (let i = 0; i < order.length; i++) {
    outgoing.get(order[i])?.forEach(({ to }) => {
      const left = incoming.get(to)! - 1;
      incoming.set(to, left);
      if (left === 0) order.push(to);
    });
  }

  // Slack: how far a task can move before the project ends later.
  const projectEnd = order.reduce(
    (latest, id) => Math.max(latest, spans.get(id)!.end),
    -Infinity,
  );
  const slack = new Map<string, number>();
  const critical = new Set<string>();
  for (const id of order.reverse()) {
    const own = spans.get(id)!;
    let least = projectEnd - own.end;
    outgoing.get(id)?.forEach(({ to, type = "FS", lag = 0 }) => {
      const target = spans.get(to)!;
      const from =
        (type[0] === "F" ? own.end : own.start) + Math.round(lag * DAY_MS);
      const until = type[1] === "S" ? target.start : target.end;
      const gap = until - from - weekendTime(from, until);
      least = Math.min(least, Math.max(0, gap) + slack.get(to)!);
    });
    slack.set(id, least);
    // Less than a weekday of slack counts as none.
    if (least < DAY_MS) critical.add(id);
  }
  return [...critical].reverse();
}
