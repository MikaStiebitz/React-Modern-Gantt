import React, { useMemo, useState } from "react";
import type { GroupLayout } from "../../core/layout";
import {
  computeLinkPaths,
  type LinkShape,
  type ResolvedLink,
} from "../../core/links";
import type { GanttTexts } from "../../locales/types";

interface DependencyLinksProps {
  links: ResolvedLink[];
  layouts: GroupLayout[];
  rowHeight: number;
  /** Tasks on the critical path, or null when it is not shown. */
  critical: Set<string> | null;
  /** Links of this task stand out. */
  activeTaskId: string | null;
  instanceId: string;
  /** Task names for the remove buttons. */
  getName: (taskId: string) => string;
  /** Lets people select and remove links. */
  onRemove?: (link: ResolvedLink) => void;
  shape?: LinkShape;
  getColor?: (link: ResolvedLink, isCritical: boolean) => string | undefined;
  texts: GanttTexts;
}

/** Arrows between dependent tasks. */
const DependencyLinks: React.FC<DependencyLinksProps> = ({
  links,
  layouts,
  rowHeight,
  critical,
  activeTaskId,
  instanceId,
  getName,
  onRemove,
  shape,
  getColor,
  texts,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const paths = useMemo(
    () => computeLinkPaths(links, layouts, rowHeight, shape),
    [links, layouts, rowHeight, shape],
  );
  if (paths.length === 0) return null;

  const markerId = (name: string | number) => `${instanceId}-arrow-${name}`;
  const lines = paths.map((link) => {
    const { from, to } = link;
    const isCritical = Boolean(critical?.has(from) && critical.has(to));
    const { id: _id, d: _d, middle: _middle, ...plain } = link;
    return { link, isCritical, color: getColor?.(plain, isCritical) };
  });
  // An arrow head cannot take over the colour of its line in every browser.
  const colors = [...new Set(lines.flatMap(({ color }) => color ?? []))];
  const selected = onRemove && paths.find(({ id }) => id === selectedId);
  return (
    <>
      <svg
        className="rmg-dependency-links"
        aria-hidden={onRemove ? undefined : true}
        data-rmg-component="dependency-links"
      >
        <defs>
          {["normal", "critical"].map((name) => (
            <marker
              key={name}
              id={markerId(name)}
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <path d="M1,1 L7,4 L1,7 z" className={`rmg-arrow-${name}`} />
            </marker>
          ))}
          {colors.map((color, index) => (
            <marker
              key={color}
              id={markerId(index)}
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <path d="M1,1 L7,4 L1,7 z" style={{ fill: color }} />
            </marker>
          ))}
        </defs>
        {lines.map(({ link, isCritical, color }) => {
          const { id, from, to, type, d } = link;
          const marker = color
            ? colors.indexOf(color)
            : isCritical
              ? "critical"
              : "normal";
          const isActive = activeTaskId === from || activeTaskId === to;
          return (
            <g key={id}>
              {onRemove && (
                <path
                  d={d}
                  fill="none"
                  className="rmg-dependency-hit"
                  role="button"
                  tabIndex={0}
                  aria-label={texts.linkLabel(getName(from), getName(to))}
                  onClick={() => setSelectedId(id === selectedId ? null : id)}
                  onKeyDown={(event) => {
                    if (event.key !== "Delete" && event.key !== "Backspace") {
                      return;
                    }
                    event.preventDefault();
                    onRemove(link);
                  }}
                  data-link-hit={id}
                />
              )}
              <path
                d={d}
                fill="none"
                className={[
                  "rmg-dependency-link",
                  isCritical && "rmg-dependency-link-critical",
                  (isActive || id === selectedId) &&
                    "rmg-dependency-link-active",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={color ? { stroke: color } : undefined}
                markerEnd={`url(#${markerId(marker)})`}
                data-link={id}
                data-link-type={type}
              />
            </g>
          );
        })}
      </svg>
      {selected && (
        <button
          type="button"
          className="rmg-link-remove"
          style={{
            left: `${selected.middle.x}px`,
            top: `${selected.middle.y}px`,
          }}
          aria-label={texts.removeLink(
            getName(selected.from),
            getName(selected.to),
          )}
          onClick={() => {
            setSelectedId(null);
            onRemove?.(selected);
          }}
        >
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path
              d="M4 4l8 8M12 4l-8 8"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
    </>
  );
};

export default React.memo(DependencyLinks);
