import React from "react";
import type { GroupLayout } from "../../core/layout";
import { routeLink } from "../../core/links";
import type { LinkPreview as Preview } from "../../hooks/useTaskDrag";

/** The line from a bar to the pointer while two tasks are being connected. */
const LinkPreview: React.FC<{
  preview: Preview;
  layouts: GroupLayout[];
  rowHeight: number;
}> = ({ preview, layouts, rowHeight }) => {
  let top = 0;
  for (const { boxes, height } of layouts) {
    const box = boxes.find(({ task }) => task.id === preview.from);
    if (!box) {
      top += height;
      continue;
    }
    const isEnd = preview.fromSide === "end";
    const points = routeLink(
      {
        x: isEnd ? box.x + box.width : box.x,
        y: top + box.top + box.height / 2,
        side: preview.fromSide,
      },
      {
        x: preview.x,
        y: preview.y,
        side: preview.link?.type[1] === "F" ? "end" : "start",
      },
      rowHeight,
    );
    const isInvalid = preview.link && !preview.isAllowed;
    return (
      <svg className="rmg-dependency-links rmg-link-preview" aria-hidden>
        <polyline
          points={points.join(" ")}
          className={isInvalid ? "rmg-link-invalid" : undefined}
        />
        <circle cx={preview.x} cy={preview.y} r="4" />
      </svg>
    );
  }
  return null;
};

export default LinkPreview;
