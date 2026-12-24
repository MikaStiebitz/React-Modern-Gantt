import React from "react";
import type { GanttTexts } from "../../locales/types";
import type { GanttToolbarItem } from "../../types";

export interface ToolbarProps {
  items: readonly GanttToolbarItem[];
  title: React.ReactNode;
  titleClassName?: string;
  className?: string;
  todayLabel: string;
  texts: GanttTexts;
  viewModes: React.ReactNode;
  onToday: () => void;
  onPage: (direction: -1 | 1) => void;
  onZoom: (direction: -1 | 1) => void;
  onFit: () => void;
}

const ICONS = {
  previous: "M10 3.5L5.5 8l4.5 4.5",
  next: "M6 3.5L10.5 8L6 12.5",
  minus: "M3.5 8h9",
  plus: "M3.5 8h9M8 3.5v9",
  fit: "M2.5 5.5v5M13.5 5.5v5M5 8h6M6.5 6.5L5 8l1.5 1.5M9.5 6.5L11 8l-1.5 1.5",
};

const IconButton: React.FC<{
  icon: keyof typeof ICONS;
  label: string;
  onClick: () => void;
}> = ({ icon, label, onClick }) => (
  <button
    type="button"
    className="rmg-toolbar-button rmg-toolbar-icon-button"
    aria-label={label}
    title={label}
    onClick={onClick}
  >
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path
        d={ICONS[icon]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </button>
);

/** Row of controls. What it shows, and in which order, is up to `items`. */
const Toolbar: React.FC<ToolbarProps> = ({
  items,
  title,
  titleClassName = "",
  className = "",
  todayLabel,
  texts,
  viewModes,
  onToday,
  onPage,
  onZoom,
  onFit,
}) => {
  const renderItem = (item: GanttToolbarItem) => {
    switch (item) {
      case "title":
        return title ? (
          <h2 className={`rmg-title ${titleClassName}`}>{title}</h2>
        ) : null;
      case "spacer":
        return <span className="rmg-toolbar-spacer" />;
      case "viewModes":
        return viewModes ? (
          <div className="rmg-view-mode-wrapper">{viewModes}</div>
        ) : null;
      case "today":
        return (
          <button
            type="button"
            className="rmg-toolbar-button"
            onClick={onToday}
          >
            {todayLabel}
          </button>
        );
      case "navigation":
        return (
          <span className="rmg-toolbar-group">
            <IconButton
              icon="previous"
              label={texts.earlier}
              onClick={() => onPage(-1)}
            />
            <IconButton
              icon="next"
              label={texts.later}
              onClick={() => onPage(1)}
            />
          </span>
        );
      case "zoom":
        return (
          <span className="rmg-toolbar-group">
            <IconButton
              icon="minus"
              label={texts.zoomOut}
              onClick={() => onZoom(-1)}
            />
            <IconButton
              icon="plus"
              label={texts.zoomIn}
              onClick={() => onZoom(1)}
            />
          </span>
        );
      case "fit":
        return (
          <IconButton icon="fit" label={texts.showEverything} onClick={onFit} />
        );
      default:
        return item;
    }
  };

  return (
    <div className={`rmg-header ${className}`} data-rmg-component="toolbar">
      <div className="rmg-header-content">
        {items.map((item, index) => (
          <React.Fragment key={index}>{renderItem(item)}</React.Fragment>
        ))}
      </div>
    </div>
  );
};

export default Toolbar;
