import { createRef, useState, type RefObject } from "react";
import { ExportService } from "../services/ExportService";
import type {
  ExportFormat,
  ExportOptions,
  ExportResult,
  GanttChartRef,
} from "../types/export";

type FileOptions = Omit<ExportOptions, "format" | "filename">;
type ExportAs = (
  filename?: string,
  options?: FileOptions,
) => Promise<ExportResult>;

export interface UseGanttExportReturn {
  /** Pass this to the `ref` of the chart. */
  ganttRef: RefObject<GanttChartRef | null>;
  exportChart: (options?: ExportOptions) => Promise<ExportResult>;
  exportAsPng: ExportAs;
  exportAsJpeg: ExportAs;
  exportAsPdf: ExportAs;
  getDataUrl: (
    format?: ExportFormat,
    options?: FileOptions,
  ) => Promise<string | null>;
  getBlob: (
    format?: ExportFormat,
    options?: FileOptions,
  ) => Promise<Blob | null>;
  copyToClipboard: (options?: FileOptions) => Promise<boolean>;
  /** Tells which of the optional export packages are installed. */
  checkDependencies: () => Promise<{ html2canvas: boolean; jspdf: boolean }>;
  /** Same as `getDataUrl`. */
  getPreviewUrl: (
    format?: ExportFormat,
    options?: FileOptions,
  ) => Promise<string | null>;
}

/**
 * Everything needed for export buttons.
 *
 * @example
 * const { ganttRef, exportAsPng } = useGanttExport();
 * <GanttChart ref={ganttRef} tasks={tasks} />
 * <button onClick={() => exportAsPng("my-plan")}>Download</button>
 */
export function useGanttExport(): UseGanttExportReturn {
  const [actions] = useState(createActions);
  return actions;
}

function createActions(): UseGanttExportReturn {
  const ganttRef = createRef<GanttChartRef>();
  const exportChart = async (options?: ExportOptions): Promise<ExportResult> =>
    ganttRef.current?.exportChart(options) ?? {
      success: false,
      error:
        "GanttChart ref not available. Make sure to attach the ref to the GanttChart component.",
    };
  const exportAs =
    (format: ExportFormat): ExportAs =>
    (filename, options) =>
      exportChart({ ...options, format, filename });
  const getDataUrl = async (format?: ExportFormat, options?: FileOptions) =>
    ganttRef.current?.getDataUrl(format, options) ?? null;

  return {
    ganttRef,
    exportChart,
    exportAsPng: exportAs("png"),
    exportAsJpeg: exportAs("jpeg"),
    exportAsPdf: exportAs("pdf"),
    getDataUrl,
    getPreviewUrl: getDataUrl,
    getBlob: async (format, options) =>
      ganttRef.current?.getBlob(format, options) ?? null,
    copyToClipboard: async (options) =>
      ganttRef.current?.copyToClipboard(options) ?? false,
    checkDependencies: () => ExportService.checkDependencies(),
  };
}

export default useGanttExport;
