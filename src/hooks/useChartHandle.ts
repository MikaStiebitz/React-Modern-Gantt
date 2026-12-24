import { useImperativeHandle, type Ref, type RefObject } from "react";
import { flushSync } from "react-dom";
import { toDate } from "../core/dates";
import type { GroupLayout } from "../core/layout";
import { ExportService } from "../services/ExportService";
import { getPaperColor } from "../services/exportImage";
import type { ExportOptions, GanttChartRef } from "../types/export";
import { useLatest } from "./internal";

interface UseChartHandleOptions {
  rootRef: RefObject<HTMLElement | null>;
  scrollRef: RefObject<HTMLElement | null>;
  layouts: GroupLayout[];
  isDark: boolean;
  now: Date;
  zoomBy: (direction: -1 | 0 | 1) => void;
  zoomToFit: () => void;
  scrollToDate: (date: Date) => void;
  getVisibleRange: GanttChartRef["getVisibleRange"];
  arrange: (mode: "fix" | "earliest") => void;
}

/** What an export wants to see, or null when nothing is being exported. */
export type ExportState = { includeToday?: boolean } | null;

/** Everything the `ref` of a chart offers. */
export function useChartHandle(
  ref: Ref<GanttChartRef>,
  setExporting: (state: ExportState) => void,
  options: UseChartHandleOptions,
) {
  const { rootRef, scrollRef } = options;
  const latestRef = useLatest(options);

  useImperativeHandle(ref, (): GanttChartRef => {
    /** Renders every column and task for the duration of an export. */
    const withFullChart = async <T>(
      run: (element: HTMLElement) => Promise<T>,
      fallback: T,
      { includeToday }: ExportOptions = {},
    ): Promise<T> => {
      const element = rootRef.current;
      if (!element) return fallback;
      flushSync(() => setExporting({ includeToday }));
      try {
        return await run(element);
      } finally {
        setExporting(null);
      }
    };
    const withBackground = <T extends { backgroundColor?: string }>(
      given?: T,
    ) => ({
      ...given,
      backgroundColor:
        given?.backgroundColor ??
        getPaperColor(rootRef.current, latestRef.current.isDark),
    });

    return {
      exportChart: (given) =>
        withFullChart(
          (element) => ExportService.export(element, withBackground(given)),
          { success: false, error: "Container element not available" },
          given,
        ),
      getDataUrl: (format, given) =>
        withFullChart<string | null>(
          (element) =>
            ExportService.getDataUrl(element, format, withBackground(given)),
          null,
          given,
        ),
      getBlob: (format, given) =>
        withFullChart<Blob | null>(
          (element) =>
            ExportService.getBlob(element, format, withBackground(given)),
          null,
          given,
        ),
      copyToClipboard: (given) =>
        withFullChart(
          (element) =>
            ExportService.copyToClipboard(element, withBackground(given)),
          false,
          given,
        ),
      getContainerElement: () => rootRef.current as HTMLDivElement | null,
      scrollToDate: (date) => {
        const target = toDate(date);
        if (target) latestRef.current.scrollToDate(target);
      },
      scrollToToday: () =>
        latestRef.current.scrollToDate(latestRef.current.now),
      scrollToTask: (taskId) => {
        let top = 0;
        for (const group of latestRef.current.layouts) {
          const box = group.boxes.find(({ task }) => task.id === taskId);
          if (box) {
            const { startDate: from, endDate: to } = box.task;
            const middle = (from.getTime() + to.getTime()) / 2;
            latestRef.current.scrollToDate(new Date(middle));
            const element = scrollRef.current;
            if (element) {
              element.scrollTop = Math.max(
                0,
                top + box.top - element.clientHeight / 2,
              );
            }
            return;
          }
          top += group.height;
        }
      },
      zoomIn: () => latestRef.current.zoomBy(1),
      zoomOut: () => latestRef.current.zoomBy(-1),
      resetZoom: () => latestRef.current.zoomBy(0),
      zoomToFit: () => latestRef.current.zoomToFit(),
      arrange: (mode = "fix") => latestRef.current.arrange(mode),
      getVisibleRange: () => latestRef.current.getVisibleRange(),
    };
  }, [latestRef, rootRef, scrollRef, setExporting]);
}
