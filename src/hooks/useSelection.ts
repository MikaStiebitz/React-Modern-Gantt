import { useMemo, useState } from "react";
import type { Task, TaskGroup } from "../types/core";
import { useStable } from "./internal";

interface UseSelectionOptions {
  groups: readonly TaskGroup[];
  mode: "none" | "single" | "multiple";
  /** Ids given by the parent. Undefined when the chart keeps them itself. */
  controlled?: readonly string[];
  initial?: readonly string[];
  onChange?: (taskIds: string[]) => void;
  onTaskSelect?: (task: Task, isSelected: boolean) => void;
}

export interface Selection {
  ids: ReadonlySet<string>;
  /** Selects a task, or takes it out when it is selected already. */
  toggle: (task: Task, additive: boolean) => void;
  set: (ids: Iterable<string>) => void;
}

/** The selected tasks, kept here or by the parent component. */
export function useSelection(options: UseSelectionOptions): Selection {
  const { groups, mode, controlled, onChange, onTaskSelect } = options;
  const [own, setOwn] = useState<ReadonlySet<string>>(
    () => new Set(options.initial),
  );
  const stable = useStable(controlled);
  const given = useMemo(() => new Set(stable), [stable]);
  const ids: ReadonlySet<string> = controlled ? given : own;

  const set = (wanted: Iterable<string>) => {
    if (mode === "none") return;
    const next = new Set(wanted);
    const isSame =
      next.size === ids.size && [...next].every((id) => ids.has(id));
    if (isSame) return;
    setOwn(next);
    if (onTaskSelect) {
      const all = groups.flatMap(({ tasks }) => tasks);
      all.forEach((task) => {
        if (ids.has(task.id) && !next.has(task.id)) onTaskSelect(task, false);
      });
      all.forEach((task) => {
        if (next.has(task.id) && !ids.has(task.id)) onTaskSelect(task, true);
      });
    }
    onChange?.([...next]);
  };

  const toggle = (task: Task, additive: boolean) => {
    const next = new Set(additive && mode === "multiple" ? ids : []);
    if (ids.has(task.id)) next.delete(task.id);
    else next.add(task.id);
    set(next);
  };

  return { ids, toggle, set };
}
