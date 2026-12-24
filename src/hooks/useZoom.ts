import { useEffect, type RefObject } from "react";
import type { EndDateMode } from "../core/normalize";
import { DEFAULT_UNIT_WIDTH, getTaskRange } from "../core/range";
import { createTimeScale, type WeekStart } from "../core/timeScale";
import type { TaskGroup } from "../types/core";
import type { ViewMode } from "../types/enums";
import { getListInsets, useLatest } from "./internal";
import type { Timeline } from "./useTimeline";

interface UseZoomOptions {
  timeline: Timeline;
  scrollRef: RefObject<HTMLElement | null>;
  listRef: RefObject<HTMLElement | null>;
  groups: TaskGroup[];
  endDateMode?: EndDateMode;
  /** Factor on top of the normal column width. */
  zoom: number;
  setZoom: (zoom: number) => void;
  /** Column width given by the parent component. */
  unitWidth?: number;
  viewMode: ViewMode;
  /** Views to choose from when everything has to fit. */
  availableModes: ViewMode[];
  setViewMode: (mode: ViewMode) => void;
  minUnitWidth: number;
  maxUnitWidth: number;
  step: number;
  minuteStep: number;
  secondStep: number;
  weekStartsOn: WeekStart;
  /** Zoom with the wheel while Ctrl or Cmd is pressed. */
  allowWheel: boolean;
}

/** Changes the width of the columns with buttons, wheel and `ref`. */
export function useZoom(options: UseZoomOptions) {
  const { timeline, scrollRef, listRef, allowWheel, zoom, viewMode } = options;
  const { minUnitWidth, maxUnitWidth } = options;
  const getBase = (mode: ViewMode) =>
    options.unitWidth ?? DEFAULT_UNIT_WIDTH[mode];

  const zoomTo = (next: number, anchor?: number) => {
    const base = getBase(viewMode);
    timeline.setZoomAnchor(anchor ?? timeline.getViewportWidth() / 2);
    options.setZoom(
      Math.min(maxUnitWidth / base, Math.max(minUnitWidth / base, next)),
    );
  };

  const zoomBy = (direction: -1 | 0 | 1) =>
    zoomTo(direction === 0 ? 1 : zoom * Math.pow(options.step, direction));

  const zoomToFit = () => {
    const width = timeline.getViewportWidth();
    const range = getTaskRange(options.groups, options.endDateMode);
    if (!range || width <= 0) return;
    // The finest view whose columns stay readable.
    const candidates = options.availableModes.map((mode) => {
      const { unitCount } = createTimeScale({
        viewMode: mode,
        ...range,
        unitWidth: 1,
        minuteStep: options.minuteStep,
        secondStep: options.secondStep,
        weekStartsOn: options.weekStartsOn,
      });
      return { mode, unitWidth: width / (unitCount + 1) };
    });
    const best =
      candidates.find(
        ({ mode, unitWidth }) => unitWidth >= DEFAULT_UNIT_WIDTH[mode] * 0.55,
      ) ?? candidates[candidates.length - 1];
    if (best.mode !== viewMode) options.setViewMode(best.mode);
    options.setZoom(
      Math.min(maxUnitWidth, best.unitWidth) / getBase(best.mode),
    );
    const middle = (range.start.getTime() + range.end.getTime()) / 2;
    // After the new scale has been rendered.
    window.setTimeout(
      () => latestRef.current.timeline.scrollToDate(new Date(middle), false),
      0,
    );
  };

  const latestRef = useLatest({ zoom, zoomTo, timeline });

  useEffect(() => {
    const element = scrollRef.current;
    if (!element || !allowWheel) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const list = getListInsets(element, listRef.current).left;
      const factor = Math.exp(-event.deltaY * 0.0025);
      latestRef.current.zoomTo(
        latestRef.current.zoom * factor,
        Math.max(0, event.clientX - rect.left - list),
      );
    };
    // React registers wheel listeners as passive, which cannot stop the page zoom.
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [allowWheel, latestRef, scrollRef, listRef]);

  return { zoomBy, zoomToFit };
}
