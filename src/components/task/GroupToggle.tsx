import React from "react";
import type { GanttTexts } from "../../locales/types";
import type { TaskGroup } from "../../types";

/** Expands and collapses a group of the tree layout. */
const GroupToggle: React.FC<{
  group: TaskGroup;
  isCollapsed: boolean;
  onToggle?: (group: TaskGroup) => void;
  texts: GanttTexts;
}> = ({ group, isCollapsed, onToggle, texts }) => (
  <button
    type="button"
    className="rmg-tree-toggle"
    aria-expanded={!isCollapsed}
    aria-label={(isCollapsed ? texts.expand : texts.collapse)(group.name)}
    onClick={(event) => {
      event.stopPropagation();
      onToggle?.(group);
    }}
  >
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M6 4l4 4-4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </button>
);

export default GroupToggle;
