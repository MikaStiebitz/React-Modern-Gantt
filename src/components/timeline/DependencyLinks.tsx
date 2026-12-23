import React, { useMemo, useState } from "react";
import type { GroupLayout } from "../../core/layout";
import { computeLinkPaths, type ResolvedLink } from "../../core/links";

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
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const paths = useMemo(
    () => computeLinkPaths(links, layouts, rowHeight),
    [links, layouts, rowHeight],
  );
  if (paths.length === 0) return null;

  const markerId = (name: string) => `${instanceId}-arrow-${name}`;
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
        </defs>
        {paths.map((link) => {
          const { id, from, to, type, d } = link;
          const isCritical = Boolean(critical?.has(from) && critical.has(to));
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
                  aria-label={`Link from ${getName(from)} to ${getName(to)}. Press Delete to remove it.`}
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
                markerEnd={`url(#${markerId(isCritical ? "critical" : "normal")})`}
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
          aria-label={`Remove link from ${getName(selected.from)} to ${getName(selected.to)}`}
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
