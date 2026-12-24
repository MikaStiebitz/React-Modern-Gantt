import React, { useEffect, useRef } from "react";
import type { GroupLayout } from "../../core/layout";

/** A text field on top of a bar. Enter saves, Escape leaves the old name. */
const RenameField: React.FC<{
  taskId: string;
  layouts: GroupLayout[];
  label: string;
  onSave: (name: string) => void;
  onClose: (wasKeyboard: boolean) => void;
}> = ({ taskId, layouts, label, onSave, onClose }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const isDone = useRef(false);
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.select();
  }, []);

  let top = 0;
  let place: { x: number; y: number; width: number; name: string } | null =
    null;
  for (const { boxes, height } of layouts) {
    const box = boxes.find(({ task }) => task.id === taskId);
    if (box) {
      const y = top + box.top + box.height / 2;
      place = { x: box.x, y, width: box.width, name: box.task.name };
      break;
    }
    top += height;
  }
  if (!place) return null;
  const { x, y, width, name } = place;

  const finish = (isSaved: boolean, wasKeyboard: boolean) => {
    // Closing the field makes it lose the focus, which ends up here again.
    if (isDone.current) return;
    isDone.current = true;
    const next = inputRef.current?.value.trim();
    if (isSaved && next && next !== name) onSave(next);
    onClose(wasKeyboard);
  };

  return (
    <input
      ref={inputRef}
      className="rmg-rename"
      style={{ left: `${x}px`, top: `${y}px`, width: `${width}px` }}
      defaultValue={name}
      aria-label={label}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") finish(true, true);
        if (event.key === "Escape") finish(false, true);
      }}
      onBlur={() => finish(true, false)}
      data-rmg-component="rename"
    />
  );
};

export default RenameField;
