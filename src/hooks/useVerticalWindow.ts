import { useEffect, useState, type RefObject } from "react";

const STEP = 200;

/** Vertical pixel range worth rendering, or null when everything should be. */
export function useVerticalWindow(
  scrollRef: RefObject<HTMLElement | null>,
  enabled: boolean,
): { from: number; to: number } | null {
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element || !enabled) return;
    const update = () => {
      const { scrollTop, clientHeight } = element;
      if (clientHeight === 0) return;
      const from = Math.floor(scrollTop / STEP) * STEP - STEP * 2;
      const to = from + clientHeight + STEP * 5;
      setRange((old) =>
        old?.from === from && old.to === to ? old : { from, to },
      );
    };
    update();
    element.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      element.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [scrollRef, enabled]);

  return enabled ? range : null;
}
