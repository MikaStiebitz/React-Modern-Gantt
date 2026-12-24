import { useState } from "react";
import { breaksLimits, getTaskLimits, type DateLimits } from "../core/limits";
import {
  resolveLinks,
  withDependency,
  withoutDependency,
  type ResolvedLink,
} from "../core/links";
import { getTaskSpan } from "../core/normalize";
import { createsCycle, schedulePlan } from "../core/schedule";
import type { GanttTexts } from "../locales/types";
import type {
  GanttChange,
  GanttChartProps,
  TaskEditAction,
} from "../types/components";
import type { DependencyLink, Task, TaskGroup } from "../types/core";
import { describeTask, type FormatOptions } from "../utils/format";
import {
  applyChange,
  findTask,
  type ChangeResult,
  type ChangeRules,
  type TaskChange,
} from "./useTaskData";

type Handlers = Pick<
  GanttChartProps,
  | "onTaskUpdate"
  | "onTaskRegroup"
  | "onTasksChange"
  | "onTaskDelete"
  | "onDependencyCreate"
  | "onDependencyDelete"
  | "validateChange"
>;

interface UseEditingOptions extends Handlers {
  groups: TaskGroup[];
  setGroups: (groups: TaskGroup[]) => void;
  links: ResolvedLink[];
  rules: ChangeRules;
  /** Limits that apply to all tasks. */
  limits: DateLimits;
  can: (task: Task, group: TaskGroup, action: TaskEditAction) => boolean;
  /** Links end at tasks, so both of them have a say. */
  mayLink: (task: Task, group: TaskGroup) => boolean;
  texts: GanttTexts;
  describeOptions: FormatOptions;
}

type ChangeType = GanttChange["type"];

/** Changes that leave the dates alone must not move other tasks. */
export const getRulesFor = (
  type: ChangeType,
  rules: ChangeRules,
): ChangeRules =>
  type === "progress" || type === "rename"
    ? { ...rules, schedule: null }
    : rules;

/**
 * Every way to change the data goes through here: rules are applied, the
 * change is checked, and all callbacks hear about it.
 */
export function useEditing(options: UseEditingOptions) {
  const { groups, setGroups, links, rules, limits, can, texts } = options;
  const { endDateMode } = rules;
  const [announcement, setAnnouncement] = useState("");
  const getName = (id: string) => findTask(groups, id)?.task.name ?? id;

  /** Why a change cannot be saved, or null when everything is fine. */
  const getProblem = (
    type: ChangeType,
    previous: Task,
    groupId: string,
    { task, others, groups: tasks }: ChangeResult,
  ): string | null => {
    const span = (subject: Task) => getTaskSpan(subject, endDateMode);
    const changed = [task, ...others.map((other) => other.task)];
    const outside = changed.find((subject) => {
      const old = findTask(groups, subject.id)?.task;
      return (
        subject !== old &&
        breaksLimits(
          old ? span(old) : null,
          span(subject),
          getTaskLimits(subject, limits, endDateMode),
        )
      );
    });
    if (outside) return texts.outsideLimits(outside.name);

    const answer = options.validateChange?.({
      type,
      task,
      previous,
      groupId,
      others: others.map((other) => other.task),
      tasks,
    });
    if (answer === undefined || answer === true) return null;
    return answer || texts.notAllowed;
  };

  const save = (type: ChangeType, change: TaskChange, own?: ChangeRules) => {
    const { from, to = from } = change;
    const previous = findTask(groups, change.task.id)?.task;
    if (!previous) return false;
    const result = applyChange(groups, change, own ?? getRulesFor(type, rules));
    const problem = getProblem(type, previous, to, result);
    if (problem !== null) {
      setAnnouncement(problem);
      return false;
    }
    setGroups(result.groups);
    setAnnouncement(describeTask(result.task, options.describeOptions));
    if (from === to) options.onTaskUpdate?.(from, result.task);
    else options.onTaskRegroup?.(result.task, from, to);
    result.others.forEach(({ groupId, task }) =>
      options.onTaskUpdate?.(groupId, task),
    );
    options.onTasksChange?.(result.groups);
    return true;
  };

  const isLinkAllowed = (link: DependencyLink) => {
    const source = findTask(groups, link.from);
    const target = findTask(groups, link.to);
    return (
      source !== null &&
      target !== null &&
      options.mayLink(source.task, source.group) &&
      options.mayLink(target.task, target.group) &&
      !createsCycle(
        link,
        links.filter(({ from, to }) => from !== link.from || to !== link.to),
      )
    );
  };

  const createLink = (link: DependencyLink) => {
    const target = findTask(groups, link.to);
    if (!target) return;
    const { from, to, type = "FS", lag = 0 } = link;
    const others = links.filter((old) => old.from !== from || old.to !== to);
    const isSaved = save(
      "link",
      { task: withDependency(target.task, link), from: target.group.id },
      // The new link counts right away.
      {
        ...rules,
        schedule: rules.schedule && {
          ...rules.schedule,
          links: [...others, { from, to, type, lag }],
        },
      },
    );
    if (!isSaved) return;
    setAnnouncement(texts.linkCreated(getName(from), target.task.name));
    options.onDependencyCreate?.(link);
  };

  const removeLink = (link: ResolvedLink) => {
    const target = findTask(groups, link.to);
    if (target && !options.mayLink(target.task, target.group)) {
      setAnnouncement(texts.notAllowed);
      return;
    }
    const next = target && withoutDependency(target.task, link.from);
    // Links from the `dependencyLinks` prop belong to the parent component.
    if (
      target &&
      next &&
      next.dependencies?.length !== target.task.dependencies?.length
    ) {
      const isSaved = save(
        "unlink",
        { task: next, from: target.group.id },
        { ...rules, schedule: null },
      );
      if (!isSaved) return;
    }
    setAnnouncement(texts.linkRemoved);
    options.onDependencyDelete?.(link);
  };

  /** Deletes tasks and returns the ids of those that are gone. */
  const deleteTasks = (ids: Iterable<string>): string[] => {
    let next = groups;
    const gone: { task: Task; group: TaskGroup }[] = [];
    let problem: string | null = null;
    for (const id of ids) {
      const found = findTask(groups, id);
      if (!found || !can(found.task, found.group, "delete")) continue;
      const { task, group } = found;
      const without = next.map((other) =>
        other.id === group.id
          ? { ...other, tasks: other.tasks.filter((t) => t.id !== id) }
          : other,
      );
      const reason = getProblem("delete", task, group.id, {
        groups: without,
        task,
        others: [],
      });
      if (reason !== null) {
        problem = reason;
        continue;
      }
      next = without;
      gone.push(found);
    }
    if (gone.length === 0) {
      if (problem !== null) setAnnouncement(problem);
      return [];
    }
    setGroups(next);
    setAnnouncement(
      texts.deleted(gone.map(({ task }) => task.name).join(", ")),
    );
    gone.forEach(({ task, group }) => options.onTaskDelete?.(task, group));
    options.onTasksChange?.(next);
    return gone.map(({ task }) => task.id);
  };

  /** Arranges all linked tasks at once. */
  const arrange = (mode: "fix" | "earliest") => {
    const next = schedulePlan(groups, {
      mode,
      // The chart may not need any links to draw itself.
      links: links.length > 0 ? links : resolveLinks(groups),
      endDateMode,
      calendar: rules.calendar,
    });
    if (next.every((group, index) => group === groups[index])) return;
    setGroups(next);
    next.forEach((group) =>
      group.tasks.forEach((task) => {
        if (findTask(groups, task.id)?.task !== task) {
          options.onTaskUpdate?.(group.id, task);
        }
      }),
    );
    options.onTasksChange?.(next);
  };

  return {
    announcement,
    announce: setAnnouncement,
    getName,
    getProblem,
    save,
    isLinkAllowed,
    createLink,
    removeLink,
    deleteTasks,
    arrange,
  };
}
