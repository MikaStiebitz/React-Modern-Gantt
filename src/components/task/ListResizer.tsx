import React, { useState, type RefObject } from "react";

const MIN_WIDTH = 96;
const KEY_STEP = 16;

/** The edge of the list. Moves with the pointer and with the arrow keys. */
const ListResizer: React.FC<{
  listRef: RefObject<HTMLElement | null>;
  side: "left" | "right";
  label: string;
  onResize: (width: number) => void;
}> = ({ listRef, side, label, onResize }) => {
  const [width, setWidth] = useState<number | null>(null);

  /** The stylesheet leaves the timeline this much space as well. */
  const getLimit = () => {
    const chart = listRef.current?.parentElement?.clientWidth ?? 0;
    return chart > 0 ? Math.max(MIN_WIDTH, Math.round(chart * 0.56)) : 800;
  };
  const resize = (next: number) => {
    const allowed = Math.round(Math.min(getLimit(), Math.max(MIN_WIDTH, next)));
    setWidth(allowed);
    onResize(allowed);
  };

  return (
    <div
      className="rmg-list-resizer"
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={MIN_WIDTH}
      aria-valuenow={width ?? undefined}
      onPointerDown={(event) => {
        const element = event.currentTarget;
        const { pointerId, clientX: from } = event;
        const start = listRef.current?.offsetWidth ?? 0;
        if (event.button > 0) return;
        event.preventDefault();
        element.focus({ preventScroll: true });
        element.setPointerCapture?.(pointerId);
        const move = (next: PointerEvent) => {
          if (next.pointerId !== pointerId) return;
          const distance = next.clientX - from;
          resize(start + (side === "right" ? -distance : distance));
        };
        const stop = (next: PointerEvent) => {
          if (next.pointerId !== pointerId) return;
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", stop);
          window.removeEventListener("pointercancel", stop);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", stop);
        window.addEventListener("pointercancel", stop);
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const isWider = (event.key === "ArrowRight") === (side === "left");
        const current = listRef.current?.offsetWidth ?? 0;
        resize(current + (isWider ? KEY_STEP : -KEY_STEP));
      }}
      data-rmg-component="list-resizer"
    />
  );
};

export default ListResizer;
