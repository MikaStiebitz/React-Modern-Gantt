import React from "react";
import type { GanttTextsInput } from "../../locales/types";
import { ViewMode, type ViewModeSelectorRenderProps } from "../../types";
import { resolveTexts } from "../../utils/format";

const ALL_MODES: ViewMode[] = [
  ViewMode.SECOND,
  ViewMode.MINUTE,
  ViewMode.HOUR,
  ViewMode.DAY,
  ViewMode.WEEK,
  ViewMode.MONTH,
  ViewMode.QUARTER,
  ViewMode.YEAR,
];

/** Shown unless `viewModes` says otherwise: everything from days up. */
export const STANDARD_VIEW_MODES = ALL_MODES.slice(3);

/** Switches between the timeline views. */
const ViewModeSelector: React.FC<
  ViewModeSelectorRenderProps & { texts?: GanttTextsInput }
> = ({
  activeMode,
  onChange,
  darkMode,
  availableModes = STANDARD_VIEW_MODES,
  texts,
}) => (
  <div
    className={`rmg-view-mode-selector ${darkMode ? "rmg-dark" : ""}`}
    role="group"
    aria-label={resolveTexts(texts).viewMode}
    data-rmg-component="view-mode-selector"
  >
    {ALL_MODES.filter((mode) => availableModes.includes(mode)).map((mode) => (
      <button
        key={mode}
        type="button"
        className={`rmg-view-mode-button ${
          activeMode === mode ? "rmg-view-mode-button-active" : ""
        }`}
        aria-pressed={activeMode === mode}
        onClick={() => onChange(mode)}
        data-rmg-component="view-mode-button"
        data-view-mode={mode}
        data-active={activeMode === mode ? "true" : "false"}
      >
        {resolveTexts(texts).viewModes[mode]}
      </button>
    ))}
  </div>
);

export default ViewModeSelector;
