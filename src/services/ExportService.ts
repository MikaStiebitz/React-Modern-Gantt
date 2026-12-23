import type {
  ExportFormat,
  ExportOptions,
  ExportResult,
  PdfExportOptions,
} from "../types/export";
import { loadHtml2Canvas, renderToCanvas } from "./exportImage";

type ImageOptions = Omit<ExportOptions, "format" | "filename">;

const PX_TO_MM = 25.4 / 96;

async function loadJsPdf() {
  try {
    const { jsPDF } = await import("jspdf");
    return jsPDF;
  } catch {
    return null;
  }
}

const toErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Unknown error during export";

function toBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("The browser could not create the image")),
      type,
      quality,
    ),
  );
}

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers read the file only after the click event has finished.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function createPdf(
  canvas: HTMLCanvasElement,
  imageScale: number,
  options: PdfExportOptions = {},
): Promise<Blob> {
  const JsPdf = await loadJsPdf();
  if (!JsPdf) {
    throw new Error(
      "jspdf is required for PDF export. Install it with: npm install jspdf",
    );
  }
  const {
    orientation = "landscape",
    pageSize = "a4",
    margins = { top: 10, right: 10, bottom: 10, left: 10 },
    title,
    author,
    subject,
    fitToPage = true,
  } = options;

  const pdf = new JsPdf({ orientation, unit: "mm", format: pageSize });
  pdf.setProperties({
    ...(title && { title }),
    ...(author && { author }),
    ...(subject && { subject }),
  });
  const areaWidth =
    pdf.internal.pageSize.getWidth() - margins.left - margins.right;
  const areaHeight =
    pdf.internal.pageSize.getHeight() - margins.top - margins.bottom;
  const width = (canvas.width / imageScale) * PX_TO_MM;
  const height = (canvas.height / imageScale) * PX_TO_MM;

  if (fitToPage) {
    const factor = Math.min(areaWidth / width, areaHeight / height);
    const drawnWidth = width * factor;
    const drawnHeight = height * factor;
    pdf.addImage(
      canvas.toDataURL("image/png"),
      "PNG",
      margins.left + (areaWidth - drawnWidth) / 2,
      margins.top + (areaHeight - drawnHeight) / 2,
      drawnWidth,
      drawnHeight,
      undefined,
      "FAST",
    );
    return pdf.output("blob");
  }

  // Original size: cut the chart into page-sized tiles.
  const pxPerMm = canvas.width / width;
  const tile = document.createElement("canvas");
  const context = tile.getContext("2d");
  if (!context) throw new Error("The browser could not create the image");
  let isFirst = true;
  for (let top = 0; top < height - 0.1; top += areaHeight) {
    for (let left = 0; left < width - 0.1; left += areaWidth) {
      const tileWidth = Math.min(areaWidth, width - left);
      const tileHeight = Math.min(areaHeight, height - top);
      tile.width = Math.max(1, Math.round(tileWidth * pxPerMm));
      tile.height = Math.max(1, Math.round(tileHeight * pxPerMm));
      context.drawImage(canvas, -left * pxPerMm, -top * pxPerMm);
      if (!isFirst) pdf.addPage();
      isFirst = false;
      pdf.addImage(
        tile.toDataURL("image/png"),
        "PNG",
        margins.left,
        margins.top,
        tileWidth,
        tileHeight,
        undefined,
        "FAST",
      );
    }
  }
  return pdf.output("blob");
}

/** The file for a format, and the image behind it. */
async function render(
  element: HTMLElement,
  format: ExportFormat,
  options: ExportOptions,
): Promise<{ blob: Blob; extension: string; canvas: HTMLCanvasElement }> {
  const canvas = await renderToCanvas(element, options);
  if (format === "pdf") {
    const blob = await createPdf(
      canvas,
      options.scale ?? 2,
      options.pdfOptions,
    );
    return { blob, extension: "pdf", canvas };
  }
  return format === "png"
    ? { blob: await toBlob(canvas, "image/png"), extension: "png", canvas }
    : {
        blob: await toBlob(canvas, "image/jpeg", options.quality ?? 0.95),
        extension: "jpg",
        canvas,
      };
}

/**
 * Exports a chart element as image or PDF. Needs the optional packages
 * `html2canvas` and, for PDF files, `jspdf`. Both are loaded on first use.
 */
export class ExportService {
  /** Creates the file and downloads it. */
  static async export(
    element: HTMLElement,
    options: ExportOptions = {},
  ): Promise<ExportResult> {
    const { format = "png", filename = "gantt-chart" } = options;
    try {
      const { blob, extension, canvas } = await render(
        element,
        format,
        options,
      );
      const name = `${filename}.${extension}`;
      download(blob, name);
      return {
        success: true,
        blob,
        filename: name,
        format: format === "jpg" ? "jpeg" : format,
        dataUrl:
          format === "pdf"
            ? undefined
            : canvas.toDataURL(
                format === "png" ? "image/png" : "image/jpeg",
                options.quality ?? 0.95,
              ),
      };
    } catch (error) {
      return { success: false, error: toErrorMessage(error) };
    }
  }

  /** The chart as an image data URL, without downloading it. */
  static async getDataUrl(
    element: HTMLElement,
    format: ExportFormat = "png",
    options: ImageOptions = {},
  ): Promise<string | null> {
    try {
      const canvas = await renderToCanvas(element, options);
      return format === "jpeg" || format === "jpg"
        ? canvas.toDataURL("image/jpeg", options.quality ?? 0.95)
        : canvas.toDataURL("image/png");
    } catch (error) {
      console.error("Failed to get data URL:", error);
      return null;
    }
  }

  /** The chart as a file, for example to upload it. */
  static async getBlob(
    element: HTMLElement,
    format: ExportFormat = "png",
    options: ImageOptions = {},
  ): Promise<Blob | null> {
    try {
      return (await render(element, format, options)).blob;
    } catch (error) {
      console.error("Failed to get blob:", error);
      return null;
    }
  }

  static async copyToClipboard(
    element: HTMLElement,
    options: ImageOptions = {},
  ): Promise<boolean> {
    try {
      // Safari only allows this if the clipboard is written to right away, so
      // the image is passed as a promise.
      const image = render(element, "png", options).then(({ blob }) => blob);
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": image }),
      ]);
      return true;
    } catch (error) {
      console.error("Failed to copy to clipboard:", error);
      return false;
    }
  }

  static async checkDependencies(): Promise<{
    html2canvas: boolean;
    jspdf: boolean;
  }> {
    const [html2canvas, jspdf] = await Promise.all([
      loadHtml2Canvas(),
      loadJsPdf(),
    ]);
    return { html2canvas: html2canvas !== null, jspdf: jspdf !== null };
  }
}
