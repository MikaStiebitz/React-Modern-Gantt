/** Everything the keyboard can do with the focused task. */
export type GanttAction =
  | "select"
  | "selectMore"
  | "selectAll"
  | "clearSelection"
  | "previousTask"
  | "nextTask"
  | "moveEarlier"
  | "moveLater"
  | "startEarlier"
  | "startLater"
  | "endEarlier"
  | "endLater"
  | "progressLess"
  | "progressMore"
  | "groupAbove"
  | "groupBelow"
  | "create"
  | "rename"
  | "link"
  | "delete"
  | "deleteSelected";

/**
 * Keys such as `"Delete"`, `"Shift+ArrowLeft"` or `"Mod+a"`, named as in
 * `KeyboardEvent.key`. `Mod` is Ctrl, or Cmd on a Mac.
 */
export type GanttShortcuts = Partial<
  Record<GanttAction, string | readonly string[] | false>
>;

const DEFAULTS: Record<GanttAction, readonly string[]> = {
  select: ["Enter", "Space"],
  selectMore: ["Mod+Enter", "Mod+Space"],
  selectAll: ["Mod+a"],
  clearSelection: ["Escape"],
  previousTask: ["ArrowUp"],
  nextTask: ["ArrowDown"],
  moveEarlier: ["ArrowLeft"],
  moveLater: ["ArrowRight"],
  startEarlier: ["Alt+Shift+ArrowLeft"],
  startLater: ["Alt+Shift+ArrowRight"],
  endEarlier: ["Shift+ArrowLeft"],
  endLater: ["Shift+ArrowRight"],
  progressLess: ["-"],
  progressMore: ["+"],
  groupAbove: ["Alt+ArrowUp"],
  groupBelow: ["Alt+ArrowDown"],
  create: ["n"],
  rename: ["F2"],
  link: ["l"],
  delete: ["Delete", "Backspace"],
  deleteSelected: ["Mod+Delete", "Mod+Backspace"],
};

export type ResolvedShortcuts = Record<GanttAction, readonly string[]>;

export function resolveShortcuts(
  own: GanttShortcuts | false | undefined,
): ResolvedShortcuts {
  const result = { ...DEFAULTS };
  (Object.keys(DEFAULTS) as GanttAction[]).forEach((action) => {
    const keys = own === false ? false : own?.[action];
    if (keys === undefined) return;
    result[action] =
      keys === false ? [] : typeof keys === "string" ? [keys] : keys;
  });
  return result;
}

interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

function matches(event: KeyPress, shortcut: string): boolean {
  // The last part is the key, so "Ctrl++" works as well.
  const parts = shortcut.toLowerCase().split(/\+(?=.)/);
  const name = parts.pop() ?? "";
  const key = name === "space" ? " " : name;
  if (event.key.toLowerCase() !== key) return false;
  const has = (modifier: string) => parts.includes(modifier);

  const isCommand = event.ctrlKey || event.metaKey;
  const commandFits = has("mod")
    ? isCommand
    : event.ctrlKey === has("ctrl") && event.metaKey === has("meta");
  // Where "+" sits on the keyboard decides whether Shift is needed for it.
  const isSymbol = key.length === 1 && !/[a-z ]/.test(key);
  return (
    commandFits &&
    event.altKey === has("alt") &&
    (isSymbol || event.shiftKey === has("shift"))
  );
}

export function findAction(
  event: KeyPress,
  shortcuts: ResolvedShortcuts,
): GanttAction | null {
  const actions = Object.keys(shortcuts) as GanttAction[];
  return (
    actions.find((action) =>
      shortcuts[action].some((shortcut) => matches(event, shortcut)),
    ) ?? null
  );
}
