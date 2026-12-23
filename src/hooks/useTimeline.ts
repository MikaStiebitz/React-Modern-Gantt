import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { MAX_UNITS, type DateRange } from "../core/range";
import {
  addUnits,
  createTimeScale,
  type TimeScale,
  type WeekStart,
} from "../core/timeScale";
import type { ViewMode } from "../types/enums";
import {
  prefersReducedMotion,
  useIsomorphicLayoutEffect,
  useLatest,
} from "./internal";

interface UseTimelineOptions {
  /** The scrolling element. It contains the list and the timeline. */
  scrollRef: RefObject<HTMLDivElement | null>;
  /** The sticky list, which covers part of the scrolling element. */
  listRef: RefObject<HTMLElement | null>;
  viewMode: ViewMode;
  baseRange: DateRange;
  /** Range given by props, as timestamps. Null when derived from the tasks. */
  controlledStart: number | null;
  controlledEnd: number | null;
  unitWidth: number;
  /** Widen the columns when a fixed range is narrower than the chart. */
  stretch: boolean;
  minuteStep: number;
  secondStep: number;
  weekStartsOn: WeekStart;
  infinite: boolean;
  now: Date;
  focusNow: boolean;
  /** Lay out everything, without virtualization (for exports). */
  renderAll: boolean;
  onExtend?: (direction: "left" | "right", start: Date, end: Date) => void;
  onVisibleRangeChange?: (range: DateRange) => void;
}

interface PendingScroll {
  date: Date;
  align: "center" | "start";
  smooth: boolean;
}

export interface Timeline {
  scale: TimeScale;
  /** Pixel range to render, with some room on both sides. */
  visible: { from: number; to: number };
  scrollToDate: (date: Date, smooth?: boolean) => void;
  /** Call right before changing the unit width to keep this point in place. */
  setZoomAnchor: (viewportX: number) => void;
  getVisibleRange: () => DateRange | null;
  getViewportWidth: () => number;
}

/** Scroll positions are rounded to this many pixels before they re-render. */
const RENDER_STEP = 200;

/**
 * Owns the visible time range and the scroll position.
 *
 * Whenever the scale changes (more columns, another zoom, new props), the date
 * that was at the anchor point is put back in the same place before the browser
 * paints. That one rule covers infinite scrolling in both directions, zooming
 * and tasks that extend the project.
 */
export function useTimeline(options: UseTimelineOptions): Timeline {
  const {
    scrollRef,
    listRef,
    viewMode,
    baseRange,
    controlledStart,
    controlledEnd,
    minuteStep,
    secondStep,
    weekStartsOn,
    renderAll,
  } = options;

  // Set once the range was extended by scrolling. Null means "use baseRange".
  const [extended, setExtended] = useState<DateRange | null>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [scrollBucket, setScrollBucket] = useState(0);

  // Reset the extended range when the view changes, or when the owner sets a
  // range that is not simply the answer to onTimelineExtend.
  const [previous, setPrevious] = useState({
    viewMode,
    controlledStart,
    controlledEnd,
  });
  if (
    previous.viewMode !== viewMode ||
    previous.controlledStart !== controlledStart ||
    previous.controlledEnd !== controlledEnd
  ) {
    setPrevious({ viewMode, controlledStart, controlledEnd });
    const isAnswer =
      previous.viewMode === viewMode &&
      extended !== null &&
      (previous.controlledStart === controlledStart ||
        controlledStart === extended.start.getTime()) &&
      (previous.controlledEnd === controlledEnd ||
        controlledEnd === extended.end.getTime());
    if (!isAnswer) setExtended(null);
  }

  const baseStart = baseRange.start.getTime();
  const baseEnd = baseRange.end.getTime();
  // Whole minutes, so that `currentDate={new Date()}` does not defeat the memo.
  const nowTime = Math.floor(options.now.getTime() / 60_000) * 60_000;

  const scale = useMemo(() => {
    const create = (start: Date, end: Date, unitWidth: number) =>
      createTimeScale({
        viewMode,
        start,
        end,
        unitWidth,
        minuteStep,
        secondStep,
        weekStartsOn,
      });

    let start = new Date(baseStart);
    let end = new Date(baseEnd);
    if (extended) {
      // Tasks may have moved outside of the extended range in the meantime.
      const union = create(
        extended.start < start ? extended.start : start,
        extended.end > end ? extended.end : end,
        1,
      );
      const fits = union.unitCount <= MAX_UNITS;
      ({ start, end } = fits ? union : extended);
    }

    let probe = create(start, end, 1);
    if (probe.unitCount > MAX_UNITS) {
      // Too long to lay out at once: start with the part around today.
      const inRange = nowTime > baseStart && nowTime < baseEnd;
      const focus = inRange ? Math.floor(probe.dateToX(new Date(nowTime))) : 0;
      const first = Math.min(
        Math.max(0, focus - MAX_UNITS / 2),
        probe.unitCount - MAX_UNITS,
      );
      probe = create(
        probe.unitAt(first).start,
        probe.unitAt(first + MAX_UNITS).start,
        1,
      );
    }

    // Leave no empty space on the right.
    let unitWidth = options.unitWidth;
    let count = probe.unitCount;
    if (viewportWidth > count * unitWidth) {
      if (options.stretch) unitWidth = viewportWidth / count;
      else if (controlledEnd === null) {
        count = Math.ceil(viewportWidth / unitWidth);
      }
    }
    return create(probe.start, probe.unitAt(count).start, unitWidth);
  }, [
    viewMode,
    baseStart,
    baseEnd,
    extended,
    minuteStep,
    secondStep,
    weekStartsOn,
    viewportWidth,
    controlledEnd,
    options.unitWidth,
    options.stretch,
    nowTime,
  ]);

  const latestRef = useLatest({ ...options, scale, baseStart, baseEnd });
  const scrollLeft = useRef(0);
  const zoomAnchor = useRef<number | null>(null);
  const pending = useRef<PendingScroll | null>(null);
  const extendedScale = useRef<TimeScale | null>(null);

  const getViewportWidth = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return 0;
    return element.clientWidth - (listRef.current?.offsetWidth ?? 0);
  }, [scrollRef, listRef]);

  /** Adds columns when the viewport is less than one screen from an edge. */
  const extendIfNeeded = useCallback(() => {
    const element = scrollRef.current;
    const width = getViewportWidth();
    const current = latestRef.current;
    const now = current.scale;
    // One extension per scale: wait until the last one has been rendered.
    if (!element || width <= 0 || extendedScale.current === now) return;

    const canGrow = {
      left: current.infinite || now.start.getTime() > current.baseStart,
      right: current.infinite || now.end.getTime() < current.baseEnd,
    };
    const nearLeft = element.scrollLeft < width;
    const nearRight = now.width - element.scrollLeft - width < width;
    const direction =
      nearRight && canGrow.right
        ? "right"
        : nearLeft && canGrow.left
          ? "left"
          : null;
    if (!direction) return;

    const amount = Math.max(4, Math.ceil((2 * width) / now.unitWidth));
    const add = (date: Date, units: number) =>
      addUnits(date, units, now.viewMode, now.minuteStep, now.secondStep);
    let { start, end } = now;
    if (direction === "left") start = add(start, -amount);
    else end = add(end, amount);

    if (!current.infinite) {
      start = new Date(Math.max(start.getTime(), current.baseStart));
      end = new Date(Math.min(end.getTime(), current.baseEnd));
    }
    // Drop columns on the far side instead of growing without limit.
    const excess = now.unitCount + amount - MAX_UNITS;
    if (excess > 0) {
      if (direction === "left") end = add(end, -excess);
      else start = add(start, excess);
    }

    extendedScale.current = now;
    setExtended({ start, end });
    if (current.infinite) current.onExtend?.(direction, start, end);
  }, [scrollRef, getViewportWidth, latestRef]);

  const getVisibleRange = useCallback((): DateRange | null => {
    const element = scrollRef.current;
    if (!element) return null;
    const { scale: now } = latestRef.current;
    return {
      start: now.xToDate(element.scrollLeft),
      end: now.xToDate(element.scrollLeft + getViewportWidth()),
    };
  }, [scrollRef, latestRef, getViewportWidth]);

  const performScroll = useCallback(
    ({ date, align, smooth }: PendingScroll) => {
      const element = scrollRef.current;
      if (!element) return;
      const offset = align === "center" ? getViewportWidth() / 2 : 0;
      const left = Math.max(0, latestRef.current.scale.dateToX(date) - offset);
      if (smooth && !prefersReducedMotion() && element.scrollTo) {
        element.scrollTo({ left, behavior: "smooth" });
      } else {
        element.scrollLeft = left;
        scrollLeft.current = element.scrollLeft;
      }
    },
    [scrollRef, latestRef, getViewportWidth],
  );

  const scrollToDate = useCallback(
    (date: Date, smooth = true) => {
      const { scale: now, infinite: isInfinite } = latestRef.current;
      const x = now.dateToX(date);
      const margin = 2 * getViewportWidth();
      const inside = x >= margin && x <= now.width - margin;
      const request: PendingScroll = { date, align: "center", smooth };
      if (inside || !isInfinite) {
        performScroll(request);
        return;
      }
      // Make sure the target exists before scrolling there.
      const units = Math.ceil(margin / now.unitWidth) + 1;
      const add = (from: Date, amount: number) =>
        addUnits(from, amount, now.viewMode, now.minuteStep, now.secondStep);
      const near = { start: add(date, -units), end: add(date, units) };
      const joined = {
        start: near.start < now.start ? near.start : now.start,
        end: near.end > now.end ? near.end : now.end,
      };
      const joinedUnits =
        (now.dateToX(joined.end) - now.dateToX(joined.start)) / now.unitWidth;
      const isFar = joinedUnits > MAX_UNITS / 2;
      pending.current = { ...request, smooth: smooth && !isFar };
      setExtended(isFar ? near : joined);
    },
    [latestRef, getViewportWidth, performScroll],
  );

  // Restore the anchor after every change of the scale.
  const lastScale = useRef<TimeScale | null>(null);
  useIsomorphicLayoutEffect(() => {
    const element = scrollRef.current;
    const old = lastScale.current;
    lastScale.current = scale;
    if (!element || old === scale) return;

    const width = getViewportWidth();
    const isNewView = !old || old.viewMode !== scale.viewMode;
    if (isNewView) {
      // Measured for the first time below; run again once there is a width.
      const { now, focusNow } = latestRef.current;
      const nowIsVisible = now >= scale.start && now <= scale.end;
      if (focusNow && nowIsVisible) {
        performScroll({ date: now, align: "center", smooth: false });
      } else if (old) {
        const centre = old.xToDate(scrollLeft.current + width / 2);
        performScroll({ date: centre, align: "center", smooth: false });
      }
    } else if (old.unitWidth !== scale.unitWidth) {
      const anchor = zoomAnchor.current ?? width / 2;
      const date = old.xToDate(scrollLeft.current + anchor);
      element.scrollLeft = scale.dateToX(date) - anchor;
    } else {
      const shift = scale.dateToX(old.start);
      if (Math.abs(shift) > 0.01) {
        // Read the live position: it is ahead of the last scroll event.
        const from =
          scale.width < old.width ? scrollLeft.current : element.scrollLeft;
        element.scrollLeft = from + shift;
      }
    }
    zoomAnchor.current = null;

    if (pending.current) {
      performScroll(pending.current);
      pending.current = null;
    }
    scrollLeft.current = element.scrollLeft;
    setScrollBucket(Math.floor(element.scrollLeft / RENDER_STEP));
    extendIfNeeded();
  }, [
    scale,
    scrollRef,
    latestRef,
    getViewportWidth,
    performScroll,
    extendIfNeeded,
  ]);

  // The first render has no size. Focus today once the size is known.
  const hasSize = viewportWidth > 0;
  useIsomorphicLayoutEffect(() => {
    if (!hasSize) return;
    const { now, focusNow, scale: current } = latestRef.current;
    if (focusNow && now >= current.start && now <= current.end) {
      performScroll({ date: now, align: "center", smooth: false });
    }
    extendIfNeeded();
  }, [hasSize, latestRef, performScroll, extendIfNeeded]);

  useIsomorphicLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const measure = () => setViewportWidth(Math.max(0, getViewportWidth()));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (listRef.current) observer.observe(listRef.current);
    return () => observer.disconnect();
  }, [scrollRef, listRef, getViewportWidth]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const onScroll = () => {
      if (element.scrollLeft !== scrollLeft.current) {
        scrollLeft.current = element.scrollLeft;
        setScrollBucket(Math.floor(element.scrollLeft / RENDER_STEP));
        extendIfNeeded();
      }
    };
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => element.removeEventListener("scroll", onScroll);
  }, [scrollRef, extendIfNeeded]);

  // Report the visible range once scrolling, zooming or resizing settles.
  const reportsRange = Boolean(options.onVisibleRangeChange);
  const lastReport = useRef("");
  useEffect(() => {
    const element = scrollRef.current;
    if (!element || !reportsRange) return;
    let timer = 0;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const range = getVisibleRange();
        if (!range) return;
        const key = `${range.start.getTime()}/${range.end.getTime()}`;
        if (key === lastReport.current) return;
        lastReport.current = key;
        latestRef.current.onVisibleRangeChange?.(range);
      }, 100);
    };
    schedule();
    element.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.clearTimeout(timer);
      element.removeEventListener("scroll", schedule);
    };
  }, [scrollRef, reportsRange, scale, latestRef, getVisibleRange]);

  const visible = useMemo(() => {
    if (renderAll) return { from: 0, to: scale.width };
    const width = viewportWidth || 1200;
    const left = scrollBucket * RENDER_STEP;
    return {
      from: Math.max(0, left - width / 2),
      to: left + RENDER_STEP + width * 1.5,
    };
  }, [renderAll, scale.width, viewportWidth, scrollBucket]);

  const setZoomAnchor = useCallback((viewportX: number) => {
    zoomAnchor.current = viewportX;
  }, []);

  return {
    scale,
    visible,
    scrollToDate,
    setZoomAnchor,
    getVisibleRange,
    getViewportWidth,
  };
}
