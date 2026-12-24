import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** `useLayoutEffect` without the warning React 17 and 18 print on the server. */
export const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/** A ref that always holds the value of the last committed render. */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useIsomorphicLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

/**
 * Keeps an object as long as its entries stay the same, so that literals in
 * JSX do not count as a change with every render.
 */
export function useStable<T extends object | undefined>(value: T): T {
  const [stable, setStable] = useState(value);
  if (stable === value || isSame(stable, value)) return stable;
  setStable(value);
  return value;
}

function isSame(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }
  if (!isPlain(a) || !isPlain(b)) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => isSame(a[key], b[key]))
  );
}

function isPlain(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  if (Array.isArray(value)) return true;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

let instanceCounter = 0;

/** A DOM id prefix per chart. `useId` does not exist in React 17. */
export function useInstanceId(): string {
  const [id] = useState(() => `rmg-${++instanceCounter}`);
  return id;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Follows the colour scheme of the system while `enabled`. */
export function useSystemDarkMode(enabled: boolean): boolean {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    if (!enabled || typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setDark(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [enabled]);
  return enabled && dark;
}

/** The current time, refreshed regularly unless a fixed date is given. */
export function useNow(fixed: Date | null, interval = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  const isFixed = fixed !== null;
  useEffect(() => {
    if (isFixed) return;
    const timer = window.setInterval(() => setNow(new Date()), interval);
    return () => window.clearInterval(timer);
  }, [isFixed, interval]);
  return fixed ?? now;
}

/** How much of the scroller the sticky list covers on each side. */
export function getListInsets(
  scroller: HTMLElement | null,
  list: HTMLElement | null | undefined,
): { left: number; right: number } {
  if (!scroller || !list) return { left: 0, right: 0 };
  const width = list.offsetWidth;
  const isRight = list.dataset.side === "right";
  return { left: isRight ? 0 : width, right: isRight ? width : 0 };
}
