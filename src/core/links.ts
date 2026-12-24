import type {
  DependencyLink,
  DependencyType,
  Task,
  TaskGroup,
} from "../types/core";
import type { GroupLayout } from "./layout";

const NOTATION = /^(.+):(FS|SS|FF|SF)([+-]\d+(?:\.\d+)?)?$/;

export type ResolvedLink = Required<DependencyLink>;

/** Reads `"design"`, `"design:SS"` or `"design:FS+2"`. */
export function parseDependency(value: string, to: string): ResolvedLink {
  const match = NOTATION.exec(value);
  return match
    ? {
        from: match[1],
        to,
        type: match[2] as DependencyType,
        lag: Number(match[3] ?? 0),
      }
    : { from: value, to, type: "FS", lag: 0 };
}

/** The inverse of `parseDependency`. Plain links stay plain ids. */
export function formatDependency(link: DependencyLink): string {
  const { from, type = "FS", lag = 0 } = link;
  if (type === "FS" && lag === 0) return from;
  return `${from}:${type}${lag === 0 ? "" : lag > 0 ? `+${lag}` : lag}`;
}

/** Collects links from `task.dependencies` and the `dependencyLinks` prop. */
export function resolveLinks(
  groups: readonly TaskGroup[],
  extra?: readonly DependencyLink[] | "auto",
): ResolvedLink[] {
  const links = new Map<string, ResolvedLink>();
  const add = (link: ResolvedLink) => {
    const key = JSON.stringify([link.from, link.to]);
    // What a task says about itself wins over links from outside.
    if (link.from !== link.to && !links.has(key)) links.set(key, link);
  };

  for (const { tasks } of groups) {
    for (const task of tasks) {
      task.dependencies?.forEach((value) =>
        add(parseDependency(value, task.id)),
      );
    }
  }
  if (extra === "auto") {
    for (const { tasks } of groups) {
      const sorted = [...tasks].sort(
        (a, b) => a.startDate.getTime() - b.startDate.getTime(),
      );
      sorted
        .slice(1)
        .forEach((task, i) =>
          add({ from: sorted[i].id, to: task.id, type: "FS", lag: 0 }),
        );
    }
  } else {
    extra?.forEach(({ from, to, type = "FS", lag = 0 }) =>
      add({ from, to, type, lag }),
    );
  }
  return [...links.values()];
}

/** Adds a link to the task it points to, replacing one from the same task. */
export function withDependency(task: Task, link: DependencyLink): Task {
  return {
    ...task,
    dependencies: [
      ...(withoutDependency(task, link.from).dependencies ?? []),
      formatDependency(link),
    ],
  };
}

export function withoutDependency(task: Task, from: string): Task {
  return {
    ...task,
    dependencies: task.dependencies?.filter(
      (value) => parseDependency(value, task.id).from !== from,
    ),
  };
}

type Point = [x: number, y: number];

/** How the corners of a line look. */
export type LinkShape = "rounded" | "square" | "curved";

/** Radius of a corner. It never takes more than half of a line's section. */
const CORNERS: Record<LinkShape, number> = {
  rounded: 6,
  square: 0,
  curved: Infinity,
};

export interface LinkPath extends ResolvedLink {
  id: string;
  d: string;
  /** Where to place controls for this link. */
  middle: { x: number; y: number };
}

/** Turns corner points into an SVG path with rounded corners. */
function roundedPath(points: Point[], radius: number): string {
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    const next = points[i + 1];
    if (!next) {
      d += `L${x},${y}`;
      break;
    }
    const [px, py] = points[i - 1];
    const before = Math.hypot(x - px, y - py);
    const after = Math.hypot(next[0] - x, next[1] - y);
    const r = Math.min(radius, before / 2, after / 2);
    if (r < 0.01) {
      // Points without a distance would only add a kink.
      if (before > 0.01 && after > 0.01) d += `L${x},${y}`;
      continue;
    }
    const inX = x - ((x - px) / before) * r;
    const inY = y - ((y - py) / before) * r;
    const outX = x + ((next[0] - x) / after) * r;
    const outY = y + ((next[1] - y) / after) * r;
    d += `L${inX},${inY}Q${x},${y} ${outX},${outY}`;
  }
  return d;
}

const GAP = 12;
/** Reach of the clip that joins two touching bars. */
const CLIP = 16;

/** Where a line may land on a bar from above or below. */
interface LandingSpot {
  /** Distance from the start of the bar. */
  inset: number;
  halfHeight: number;
}

/**
 * Routes a line between two bar ends. It leaves and enters horizontally, away
 * from the bars, and takes the gap between rows when it has to turn back. If a
 * bar starts right where the other one ended, the line simply drops onto it.
 */
export function routeLink(
  from: { x: number; y: number; side: "start" | "end" },
  to: { x: number; y: number; side: "start" | "end"; top?: LandingSpot },
  rowHeight: number,
): Point[] {
  const out = from.x + (from.side === "end" ? GAP : -GAP);
  const into = to.x + (to.side === "end" ? GAP : -GAP);
  const first: Point = [from.x, from.y];
  const last: Point = [to.x, to.y];

  if (from.side === to.side) {
    // SS and FF: one vertical line outside of both bars.
    const x = from.side === "end" ? Math.max(out, into) : Math.min(out, into);
    return [first, [x, from.y], [x, to.y], last];
  }
  // Turn off early, so that the line stays clear of a name next to the bar.
  const space = from.side === "end" ? to.x - from.x : from.x - to.x;
  if (space > 0 && Math.abs(from.y - to.y) < 1) return [first, last];
  if (space >= 10) {
    const turn = Math.min(GAP, space / 2);
    const x = from.x + (from.side === "end" ? turn : -turn);
    return [first, [x, from.y], [x, to.y], last];
  }
  const { top } = to;
  if (
    top &&
    from.side === "end" &&
    Math.abs(space) < 10 &&
    Math.abs(from.y - to.y) < 1
  ) {
    // Side by side without a gap: a clip below both bars holds them together.
    const y = from.y + top.halfHeight;
    const left = from.x - CLIP;
    const right = Math.max(to.x + top.inset, from.x) + CLIP - 9;
    return [
      [left, y],
      [left, y + 9],
      [right, y + 9],
      [right, y],
    ];
  }
  if (
    top &&
    from.side === "end" &&
    to.x + top.inset > from.x - 1 &&
    Math.abs(from.y - to.y) > top.halfHeight
  ) {
    const x = Math.max(from.x, to.x + top.inset);
    const edge = to.y > from.y ? -top.halfHeight : top.halfHeight;
    return [first, [x, from.y], [x, to.y + edge]];
  }
  const between = from.y + (to.y >= from.y ? rowHeight / 2 : -rowHeight / 2);
  return [
    first,
    [out, from.y],
    [out, between],
    [into, between],
    [into, to.y],
    last,
  ];
}

/** From the middle of a milestone to the tip of its diamond, as drawn in CSS. */
const MILESTONE_TIP = 10;

export function computeLinkPaths(
  links: readonly ResolvedLink[],
  layouts: readonly GroupLayout[],
  rowHeight: number,
  shape: LinkShape = "rounded",
): LinkPath[] {
  const boxes = new Map<
    string,
    { left: number; right: number; y: number; top: LandingSpot }
  >();
  let offset = 0;
  for (const layout of layouts) {
    for (const box of layout.boxes) {
      // A milestone is a diamond around the middle of its box.
      const half = box.task.milestone ? MILESTONE_TIP : box.height / 2;
      const centre = box.x + box.width / 2;
      boxes.set(box.task.id, {
        left: box.task.milestone ? centre - half : box.x,
        right: box.task.milestone ? centre + half : box.x + box.width,
        y: offset + box.top + box.height / 2,
        top: { inset: box.task.milestone ? half : 9, halfHeight: half },
      });
    }
    offset += layout.height;
  }

  const paths: LinkPath[] = [];
  for (const link of links) {
    const a = boxes.get(link.from);
    const b = boxes.get(link.to);
    if (!a || !b) continue;
    const fromSide = link.type[0] === "F" ? "end" : "start";
    const toSide = link.type[1] === "F" ? "end" : "start";
    const points = routeLink(
      { x: fromSide === "end" ? a.right : a.left, y: a.y, side: fromSide },
      {
        x: toSide === "end" ? b.right : b.left,
        y: b.y,
        side: toSide,
        top: b.top,
      },
      rowHeight,
    );
    const middle = Math.floor((points.length - 1) / 2);
    const [p, q] = [points[middle], points[middle + 1]];
    paths.push({
      ...link,
      id: `${link.from}>${link.to}`,
      d: roundedPath(points, CORNERS[shape]),
      middle: { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2 },
    });
  }
  return paths;
}
