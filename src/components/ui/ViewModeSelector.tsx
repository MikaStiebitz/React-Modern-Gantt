import React from "react";
import { ViewMode, type ViewModeSelectorRenderProps } from "../../types";

const LABELS: Record<ViewMode, string> = {
  [ViewMode.SECOND]: "Second",
  [ViewMode.MINUTE]: "Minute",
  [ViewMode.HOUR]: "Hour",
  [ViewMode.DAY]: "Day",
  [ViewMode.WEEK]: "Week",
  [ViewMode.MONTH]: "Month",
  [ViewMode.QUARTER]: "Quarter",
  [ViewMode.YEAR]: "Year",
};

const ALL_MODES = Object.keys(LABELS) as ViewMode[];

/** Shown unless `viewModes` says otherwise: everything from days up. */
export const STANDARD_VIEW_MODES = ALL_MODES.slice(3);

/** Switches between the timeline views. */
const ViewModeSelector: React.FC<ViewModeSelectorRenderProps> = ({
  activeMode,
  onChange,
  darkMode,
  availableModes = STANDARD_VIEW_MODES,
}) => (
  <div
    className={`rmg-view-mode-selector ${darkMode ? "rmg-dark" : ""}`}
    role="group"
    aria-label="Timeline view"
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
        {LABELS[mode]}
      </button>
    ))}
  </div>
);

export default ViewModeSelector;
