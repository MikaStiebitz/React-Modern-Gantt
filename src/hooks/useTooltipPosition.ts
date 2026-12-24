import { useState, type RefObject } from "react";
import { useIsomorphicLayoutEffect } from "./internal";

export interface TooltipAnchor {
  /** Relative to the chart. */
  x: number;
  y: number;
  /** Space to keep when the tooltip has to go below. */
  below: number;
}

/** Places the tooltip next to its anchor and keeps it inside the chart. */
export function useTooltipPosition(
  rootRef: RefObject<HTMLElement | null>,
  getAnchor: (origin: DOMRect) => TooltipAnchor | null,
  dependencies: readonly unknown[],
): { left: number; top: number } {
  const [box, setBox] = useState({ left: 0, top: 0 });
  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const origin = root.getBoundingClientRect();
    const anchor = getAnchor(origin);
    if (!anchor) return;
    const { x, y, below } = anchor;
    const element = root.querySelector<HTMLElement>(":scope > .rmg-tooltip");
    const width = element?.offsetWidth ?? 0;
    const height = element?.offsetHeight ?? 0;
    const left = Math.max(8, Math.min(origin.width - width - 8, x - width / 2));
    const fitsAbove = origin.top + y - height - 8 > 8;
    const top = fitsAbove ? y - height - 8 : y + below;
    setBox((old) =>
      old.left === left && old.top === top ? old : { left, top },
    );
  }, dependencies);
  return box;
}
