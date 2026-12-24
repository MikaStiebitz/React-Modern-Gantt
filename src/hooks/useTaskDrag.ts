import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import {
  resolveDrag,
  type DateDragType,
  type DragRules,
  type TaskShift,
} from "../core/drag";
import { getTaskSpan, toEndDate, type EndDateMode } from "../core/normalize";
import { addSteps, countSteps, EXACT, type SnapStep } from "../core/snap";
import type { TimeScale } from "../core/timeScale";
import type { DependencyLink, Task } from "../types/core";
import type { TaskDragType } from "../types/components";
import {
  useIsomorphicLayoutEffect,
  useLatest,
  getListInsets,
} from "./internal";

export interface DragPreview extends TaskShift {
  type: DateDragType | "progress";
  /** The task as it will be saved when the pointer is released. */
  task: Task;
  fromGroupId: string;
  toGroupId: string;
  /** Where to draw the bar. */
  x: number;
  width: number;
  pointer: { clientX: number; clientY: number };
}

/** A range that is being drawn on an empty row. */
export interface DrawPreview {
  groupId: string;
  startDate: Date;
  endDate: Date;
  pointer: { clientX: number; clientY: number };
}

/** A dependency that is being drawn from one bar to another. */
export interface LinkPreview {
  from: string;
  fromSide: "start" | "end";
  /** Pointer position in the grid. */
  x: number;
  y: number;
  /** The link that releasing the pointer would create. */
  link: Required<Pick<DependencyLink, "from" | "to" | "type">> | null;
  isAllowed: boolean;
  pointer: { clientX: number; clientY: number };
}

interface UseTaskDragOptions {
  /** Element whose left edge is x = 0 of the scale. */
  gridRef: RefObject<HTMLElement | null>;
  scrollRef: RefObject<HTMLElement | null>;
  listRef?: RefObject<HTMLElement | null>;
  scale: TimeScale;
  snap: SnapStep;
  endDateMode?: EndDateMode;
  /** Working days, limits and permissions of a task. */
  getRules: (
    task: Task,
    groupId: string,
  ) => DragRules & { canMove: boolean; canRegroup: boolean };
  /** Progress moves in steps of this many percent. */
  progressStep: number;
  minBarWidth: number;
  /** How long a finger has to rest on a task before it can be dragged. */
  holdDelay: number;
  /** Distance from the edge where dragging starts to scroll. */
  edgeSize: number;
  /** Pixels per second at the very edge. */
  edgeSpeed: number;
  /** Follow the pointer between two snap positions. */
  smooth: boolean;
  /** Pixels the pointer has to travel before a click becomes a drag. */
  threshold: number;
  onCommit: (change: DragPreview) => void;
  onDraw?: (groupId: string, startDate: Date, endDate: Date) => void;
  onLink?: (link: DependencyLink) => void;
  /** False for links that must not be created, such as circles. */
  canLink?: (link: DependencyLink) => boolean;
  onAutoScroll?: (isScrolling: boolean) => void;
}

interface Session {
  kind: TaskDragType | "draw";
  task: Task | null;
  groupId: string;
  /** Distance between the pointer and the grabbed edge. */
  grabOffset: number;
  anchorDate: Date;
  startX: number;
  startY: number;
  clientX: number;
  clientY: number;
  active: boolean;
  preview: DragPreview | null;
  draw: DrawPreview | null;
  link: LinkPreview | null;
  cleanup: () => void;
}

/** Start of the snap cell that contains `date`, counted from `origin`. */
function floorToStep(origin: Date, date: Date, snap: SnapStep): Date {
  const steps = countSteps(origin, date, snap);
  const nearest = addSteps(origin, steps, snap);
  return nearest > date ? addSteps(origin, steps - 1, snap) : nearest;
}

/**
 * The link between a dragged dot and the bar below the pointer.
 *
 * The dot at the end of a bar leads out of it, the dot at the start leads into
 * it. So it does not matter whether two tasks are connected from left to right
 * or from right to left: the same two dots always give the same link. The far
 * edge of the target stands for its other end.
 */
function getLink(
  taskId: string,
  fromSide: "start" | "end",
  target: { id: string; left: number; right: number },
  clientX: number,
): Required<Pick<DependencyLink, "from" | "to" | "type">> {
  const edge = Math.min(24, (target.right - target.left) / 4);
  if (fromSide === "end") {
    const isFarEdge = clientX > target.right - edge;
    return { from: taskId, to: target.id, type: isFarEdge ? "FF" : "FS" };
  }
  const isFarEdge = clientX < target.left + edge;
  return { from: target.id, to: taskId, type: isFarEdge ? "SS" : "FS" };
}

/** A finger that moves further than this in the meantime wants to scroll. */
const HOLD_TOLERANCE = 8;

/**
 * Moves, resizes and draws tasks with mouse, touch or pen.
 *
 * Listeners live on the window for the duration of one gesture, so a drag
 * survives leaving the row, the chart and even the browser window.
 *
 * With a finger, swiping always scrolls. A task is picked up by holding it, or
 * right away once it is selected.
 */
export function useTaskDrag(options: UseTaskDragOptions) {
  const latestRef = useLatest(options);
  const session = useRef<Session | null>(null);
  const suppressClick = useRef(false);
  const [preview, setPreview] = useState<DragPreview | null>(null);
  const [draw, setDraw] = useState<DrawPreview | null>(null);
  const [link, setLink] = useState<LinkPreview | null>(null);
  const { scale } = options;

  const update = useCallback(() => {
    const current = session.current;
    const grid = latestRef.current.gridRef.current;
    if (!current || !current.active || !grid) return;

    const {
      scale: now,
      snap,
      endDateMode,
      smooth,
      minBarWidth,
    } = latestRef.current;
    // The grid moves with scrolling, so this is the position in the timeline.
    const x = current.clientX - grid.getBoundingClientRect().left;
    const pointer = { clientX: current.clientX, clientY: current.clientY };

    if (current.kind === "draw") {
      // Cover whole cells, from the one pressed to the one below the pointer.
      const origin = current.anchorDate;
      const cell = floorToStep(origin, now.xToDate(x), snap);
      const startDate = cell < origin ? cell : origin;
      const end = addSteps(cell < origin ? origin : cell, 1, snap);
      current.draw = {
        groupId: current.groupId,
        startDate,
        endDate: toEndDate(startDate, end, endDateMode),
        pointer,
      };
      setDraw(current.draw);
      return;
    }

    const task = current.task as Task;
    if (current.kind === "link-start" || current.kind === "link-end") {
      const fromSide = current.kind === "link-start" ? "start" : "end";
      const gridRect = grid.getBoundingClientRect();
      const bar = document
        .elementFromPoint(current.clientX, current.clientY)
        ?.closest<HTMLElement>("[data-task-id]");
      const to = bar && grid.contains(bar) ? bar.dataset.taskId : undefined;
      let next: LinkPreview["link"] = null;
      if (bar && to && to !== task.id) {
        const { left, right } = bar.getBoundingClientRect();
        const target = { id: to, left, right };
        next = getLink(task.id, fromSide, target, current.clientX);
      }
      current.link = {
        from: task.id,
        fromSide,
        x,
        y: current.clientY - gridRect.top,
        link: next,
        isAllowed: next !== null && (latestRef.current.canLink?.(next) ?? true),
        pointer,
      };
      setLink(current.link);
      return;
    }

    const span = getTaskSpan(task, endDateMode);
    const left = now.dateToX(span.start);
    const right = now.dateToX(span.end);

    if (current.kind === "progress") {
      const ratio = (x - current.grabOffset - left) / Math.max(1, right - left);
      const step = Math.max(1, latestRef.current.progressStep);
      // Both ends can always be reached, whatever the step is.
      const percent =
        ratio >= 1
          ? 100
          : Math.min(100, Math.round((Math.max(0, ratio) * 100) / step) * step);
      current.preview = {
        type: "progress",
        steps: 0,
        snap: EXACT,
        task: percent === task.percent ? task : { ...task, percent },
        fromGroupId: current.groupId,
        toGroupId: current.groupId,
        x: left,
        width: right - left,
        pointer,
      };
      setPreview(current.preview);
      return;
    }

    const rules = latestRef.current.getRules(task, current.groupId);
    const isFixed = current.kind === "move" && !rules.canMove;
    const result = isFixed
      ? { task, steps: 0, snap, x: left, width: right - left }
      : resolveDrag({
          task,
          type: current.kind,
          edgeX: x - current.grabOffset,
          scale: now,
          snap,
          endDateMode,
          bounds: rules.limits,
          calendar: rules.calendar,
          minWidth: minBarWidth,
        });

    let toGroupId = current.groupId;
    if (current.kind === "move" && rules.canRegroup) {
      const rows = grid.querySelectorAll<HTMLElement>("[data-drop-group]");
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        if (current.clientY >= rect.top && current.clientY < rect.bottom) {
          toGroupId = row.dataset.dropGroup as string;
          break;
        }
      }
    }

    let { x: drawX, width } = result;
    if (!smooth) {
      const snapped = getTaskSpan(result.task, endDateMode);
      drawX = now.dateToX(snapped.start);
      width = Math.max(minBarWidth, now.dateToX(snapped.end) - drawX);
    }
    current.preview = {
      type: current.kind,
      steps: result.steps,
      snap: result.snap,
      task: result.task,
      fromGroupId: current.groupId,
      toGroupId,
      x: drawX,
      width,
      pointer,
    };
    setPreview(current.preview);
  }, [latestRef]);

  const finish = useCallback(
    (commit: boolean) => {
      const current = session.current;
      if (!current) return;
      if (commit) update();
      session.current = null;
      current.cleanup();
      setPreview(null);
      setDraw(null);
      setLink(null);
      if (!current.active) return;

      // The browser fires a click after the drag. It is not meant as one.
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
      if (!commit) return;

      if (current.draw) {
        const { groupId, startDate, endDate } = current.draw;
        latestRef.current.onDraw?.(groupId, startDate, endDate);
      } else if (current.link) {
        const { link: created, isAllowed } = current.link;
        if (created && isAllowed) latestRef.current.onLink?.(created);
      } else if (current.preview) {
        const { task, fromGroupId, toGroupId } = current.preview;
        if (task !== current.task || fromGroupId !== toGroupId) {
          latestRef.current.onCommit(current.preview);
        }
      }
    },
    [latestRef, update],
  );

  const begin = useCallback(
    (
      event: ReactPointerEvent,
      setup: Pick<
        Session,
        "kind" | "task" | "groupId" | "grabOffset" | "anchorDate"
      >,
    ) => {
      finish(false);
      const { pointerId, pointerType } = event;
      const isTouch = pointerType === "touch" || pointerType === "pen";
      const isSelected = event.currentTarget.closest('[aria-pressed="true"]');

      let holdTimer = 0;
      const activate = () => {
        const current = session.current;
        if (!current) return;
        holdTimer = 0;
        current.active = true;
        frame = requestAnimationFrame(autoScroll);
      };
      const onMove = (move: PointerEvent) => {
        const current = session.current;
        if (!current || move.pointerId !== pointerId) return;
        current.clientX = move.clientX;
        current.clientY = move.clientY;
        if (!current.active) {
          const distance = Math.hypot(
            move.clientX - current.startX,
            move.clientY - current.startY,
          );
          if (holdTimer) {
            if (distance > HOLD_TOLERANCE) finish(false);
            return;
          }
          if (distance < Math.max(1, latestRef.current.threshold)) return;
          activate();
        }
        update();
      };
      const onUp = (up: PointerEvent) => {
        const current = session.current;
        if (!current || up.pointerId !== pointerId) return;
        current.clientX = up.clientX;
        current.clientY = up.clientY;
        finish(true);
      };
      const onCancel = (cancel: PointerEvent) => {
        if (cancel.pointerId === pointerId) finish(false);
      };
      // Holding a finger would open the menu of the browser.
      const onContextMenu = (menu: Event) => {
        if (isTouch) menu.preventDefault();
      };
      const onKey = (key: KeyboardEvent) => {
        if (key.key !== "Escape" || !session.current?.active) return;
        // Do not also close a dialog around the chart.
        key.stopPropagation();
        key.preventDefault();
        finish(false);
      };

      let frame = 0;
      let lastTime = 0;
      let wasScrolling = false;
      const autoScroll = (time: number) => {
        const current = session.current;
        const element = latestRef.current.scrollRef.current;
        if (!current || !element) return;
        frame = requestAnimationFrame(autoScroll);

        const elapsed = Math.min(50, lastTime ? time - lastTime : 16);
        lastTime = time;
        const rect = element.getBoundingClientRect();
        const inset = getListInsets(
          element,
          latestRef.current.listRef?.current,
        );
        const { edgeSize, edgeSpeed } = latestRef.current;
        const speed = (position: number, from: number, to: number) => {
          if (position < from + edgeSize) {
            return -Math.min(1, (from + edgeSize - position) / edgeSize);
          }
          if (position > to - edgeSize) {
            return Math.min(1, (position - to + edgeSize) / edgeSize);
          }
          return 0;
        };
        const step = (edgeSpeed * elapsed) / 1000;
        const dx =
          current.kind === "progress"
            ? 0
            : speed(
                current.clientX,
                rect.left + inset.left,
                rect.right - inset.right,
              ) * step;
        const dy =
          (current.kind === "move" || current.kind.startsWith("link")) &&
          element.scrollHeight > element.clientHeight
            ? speed(current.clientY, rect.top, rect.bottom) * step
            : 0;

        const { scrollLeft, scrollTop } = element;
        if (dx) element.scrollLeft = scrollLeft + dx;
        if (dy) element.scrollTop = scrollTop + dy;
        const scrolled =
          element.scrollLeft !== scrollLeft || element.scrollTop !== scrollTop;
        if (scrolled) update();
        if (scrolled !== wasScrolling) {
          wasScrolling = scrolled;
          latestRef.current.onAutoScroll?.(scrolled);
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("keydown", onKey, true);
      window.addEventListener("contextmenu", onContextMenu);
      window.addEventListener("scroll", update, {
        capture: true,
        passive: true,
      });

      session.current = {
        ...setup,
        startX: event.clientX,
        startY: event.clientY,
        clientX: event.clientX,
        clientY: event.clientY,
        active: false,
        preview: null,
        draw: null,
        link: null,
        cleanup: () => {
          cancelAnimationFrame(frame);
          window.clearTimeout(holdTimer);
          window.removeEventListener("contextmenu", onContextMenu);
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onCancel);
          window.removeEventListener("keydown", onKey, true);
          window.removeEventListener("scroll", update, true);
          if (wasScrolling) latestRef.current.onAutoScroll?.(false);
        },
      };
      if (isTouch && !isSelected) {
        holdTimer = window.setTimeout(() => {
          activate();
          update();
        }, latestRef.current.holdDelay);
      }
    },
    [finish, latestRef, update],
  );

  const startDrag = useCallback(
    (
      event: ReactPointerEvent,
      task: Task,
      groupId: string,
      kind: TaskDragType,
    ) => {
      const grid = latestRef.current.gridRef.current;
      if (!grid || event.button > 0) return;
      const { scale: now, endDateMode } = latestRef.current;
      const span = getTaskSpan(task, endDateMode);
      const edge = kind === "resize-right" ? span.end : span.start;
      const x = event.clientX - grid.getBoundingClientRect().left;
      const grabbed =
        kind === "progress"
          ? now.dateToX(span.start) +
            ((task.percent ?? 0) / 100) *
              (now.dateToX(span.end) - now.dateToX(span.start))
          : now.dateToX(edge);
      begin(event, {
        kind,
        task,
        groupId,
        grabOffset: x - grabbed,
        anchorDate: edge,
      });
    },
    [begin, latestRef],
  );

  const startDraw = useCallback(
    (event: ReactPointerEvent, groupId: string) => {
      const grid = latestRef.current.gridRef.current;
      // On touch screens this gesture scrolls the chart.
      if (!grid || event.button > 0 || event.pointerType === "touch") return;
      const { scale: now, snap } = latestRef.current;
      const x = event.clientX - grid.getBoundingClientRect().left;
      const unit = now.unitAt(Math.floor(x / now.unitWidth));
      begin(event, {
        kind: "draw",
        task: null,
        groupId,
        grabOffset: 0,
        anchorDate: floorToStep(unit.start, now.xToDate(x), snap),
      });
    },
    [begin, latestRef],
  );

  // The timeline grew or was zoomed below the pointer: recompute before paint.
  useIsomorphicLayoutEffect(() => {
    if (session.current?.active) update();
  }, [scale, update]);

  // Keeps the browser from scrolling once a finger drags a task. The listener
  // has to exist before the touch starts, or Safari ignores it.
  const { scrollRef } = options;
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const onTouchMove = (event: TouchEvent) => {
      if (session.current?.active && event.cancelable) event.preventDefault();
    };
    element.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => element.removeEventListener("touchmove", onTouchMove);
  }, [scrollRef]);

  useEffect(
    () => () => {
      session.current?.cleanup();
      session.current = null;
    },
    [],
  );

  /** True right after a drag, while the browser delivers its click event. */
  const wasDragged = useCallback(() => suppressClick.current, []);

  return { preview, draw, link, startDrag, startDraw, wasDragged };
}
