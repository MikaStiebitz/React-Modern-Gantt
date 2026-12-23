import type { ExportOptions } from "../types/export";

/** Colour notations that html2canvas cannot read. */
const MODERN_COLOR =
  /\b(?:color|oklch|oklab|lch|lab|color-mix)\((?:[^()]|\([^()]*\))*\)/g;

const SRGB_COLOR =
  /^color\(srgb ([-\d.e]+) ([-\d.e]+) ([-\d.e]+)(?: \/ ([\d.e-]+))?\)$/;

/** Browsers refuse to draw canvases beyond roughly these sizes. */
const MAX_SIDE = 16_000;
const MAX_AREA = 200_000_000;

/** Lets the browser itself convert any CSS colour to rgba(). */
function createColorConverter(): (value: string) => string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const cache = new Map<string, string>();

  const convert = (color: string) => {
    // Read directly: a canvas loses the colour of nearly transparent pixels.
    const srgb = SRGB_COLOR.exec(color);
    if (srgb) {
      const [r, g, b] = srgb
        .slice(1, 4)
        .map((part) => Math.round(Math.min(1, Math.max(0, +part)) * 255));
      return `rgba(${r}, ${g}, ${b}, ${srgb[4] ?? 1})`;
    }
    if (!context) return "transparent";
    let result = cache.get(color);
    if (result === undefined) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = "transparent";
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      result = `rgba(${r}, ${g}, ${b}, ${a / 255})`;
      cache.set(color, result);
    }
    return result;
  };
  return (value) => value.replace(MODERN_COLOR, convert);
}

const COLOR_PROPERTIES = [
  "color",
  "background-color",
  "background-image",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline-color",
  "text-decoration-color",
  "box-shadow",
  "fill",
  "stroke",
];

/** Missing when the group names are inline or hidden. */
const LIST = ".rmg-task-list, .rmg-task-list-custom";

const HIDDEN_IN_EXPORT = [
  ".rmg-tooltip",
  ".rmg-resize-handle",
  ".rmg-progress-handle",
  ".rmg-link-dot",
  ".rmg-link-remove",
  ".rmg-dependency-hit",
  ".rmg-view-mode-wrapper",
  ".rmg-toolbar-button",
  ".rmg-toolbar-group",
  ".rmg-sr-only",
].join(",");

/** Unrolls the cloned chart: no scrolling, no controls, plain colours. */
function prepareClone(
  clonedDocument: Document,
  root: HTMLElement,
  options: {
    padding: number;
    includeTitle: boolean;
    includeToday: boolean;
    background: string;
  },
): void {
  root
    .querySelectorAll<HTMLElement>(HIDDEN_IN_EXPORT)
    .forEach((element) => element.remove());
  if (!options.includeTitle) root.querySelector(".rmg-header")?.remove();
  if (!options.includeToday) {
    root
      .querySelectorAll(".rmg-today-marker:not(.rmg-marker)")
      .forEach((line) => line.remove());
    root
      .querySelectorAll(".rmg-timeline-unit-current")
      .forEach((unit) => unit.classList.remove("rmg-timeline-unit-current"));
  }

  const scroller = root.querySelector<HTMLElement>(".rmg-container");
  if (scroller) {
    scroller.scrollLeft = 0;
    scroller.scrollTop = 0;
    scroller.style.overflow = "visible";
    scroller.style.maxHeight = "none";
    const list = scroller.querySelector<HTMLElement>(LIST);
    const timeline = scroller.querySelector<HTMLElement>(
      ".rmg-timeline-content",
    );
    const width = (list?.offsetWidth ?? 0) + (timeline?.offsetWidth ?? 0);
    root.style.width = `${width + options.padding * 2 + 2}px`;
  }
  // html2canvas cannot rotate the arrow of an open group. Draw it downwards.
  root
    .querySelectorAll<HTMLElement>('.rmg-tree-toggle[aria-expanded="true"] svg')
    .forEach((svg) => {
      svg.style.transform = "none";
      const arrow = svg.firstElementChild;
      // The copied styles contain the old shape and would win.
      arrow?.removeAttribute("style");
      arrow?.setAttribute("d", "M4 6l4 4 4-4");
    });
  // The layer behind a glass chart was copied with its size on the screen.
  root
    .querySelectorAll<HTMLElement>(":scope > html2canvaspseudoelement")
    .forEach((layer) => {
      layer.style.inset = "0";
      layer.style.width = layer.style.height = "auto";
      layer.style.borderRadius = "0";
    });
  root.style.maxWidth = "none";
  root.style.padding = `${options.padding}px`;
  root.style.border = "0";
  root.style.borderRadius = "0";
  root.style.boxShadow = "none";
  root.style.backgroundColor = options.background;

  const view = clonedDocument.defaultView;
  if (!view) return;
  const convert = createColorConverter();
  const elements = [
    clonedDocument.documentElement,
    clonedDocument.body,
    root,
    ...root.querySelectorAll<HTMLElement>("*"),
  ];
  // Read everything first: writing in between would force a new layout each time.
  const changes: [HTMLElement, string, string][] = [];
  const shortened: [HTMLElement, string][] = [];
  elements.forEach((element) => {
    const computed = view.getComputedStyle(element);
    COLOR_PROPERTIES.forEach((property) => {
      const value = computed.getPropertyValue(property);
      const converted = convert(value);
      if (converted !== value) changes.push([element, property, converted]);
    });
    // html2canvas cuts long names off without the dots at the end.
    const { scrollWidth, clientWidth, childElementCount } = element;
    if (
      computed.textOverflow === "ellipsis" &&
      childElementCount === 0 &&
      scrollWidth > clientWidth
    ) {
      const text = element.textContent ?? "";
      const fitting = Math.floor((text.length * clientWidth) / scrollWidth) - 1;
      shortened.push([element, `${text.slice(0, Math.max(1, fitting))}…`]);
    }
    // html2canvas fills the whole element with inner shadows.
    if (computed.boxShadow.includes("inset")) {
      changes.push([element, "box-shadow", "none"]);
    }
  });
  elements.forEach((element) => {
    element.style.transition = "none";
    element.style.animation = "none";
    element.style.backdropFilter = "none";
  });
  shortened.forEach(([element, text]) => (element.textContent = text));
  changes.forEach(([element, property, value]) =>
    element.style.setProperty(property, value),
  );
}

export async function loadHtml2Canvas() {
  try {
    const module = await import("html2canvas");
    return module.default;
  } catch {
    return null;
  }
}

/** The background of the chart, or paper behind a translucent theme. */
export function getPaperColor(chart: Element | null, isDark: boolean): string {
  const own = chart ? getComputedStyle(chart).backgroundColor : "";
  return own.startsWith("rgb(") ? own : isDark ? "#16181d" : "#ffffff";
}

/** Draws the chart element onto a canvas. */
export async function renderToCanvas(
  element: HTMLElement,
  options: ExportOptions = {},
): Promise<HTMLCanvasElement> {
  const html2canvas = await loadHtml2Canvas();
  if (!html2canvas) {
    throw new Error(
      "html2canvas is required for export. Install it with: npm install html2canvas",
    );
  }
  const {
    scale = 2,
    padding = 20,
    includeTitle = true,
    includeToday = true,
    backgroundColor = "#ffffff",
  } = options;

  const list = element.querySelector<HTMLElement>(LIST);
  const timeline = element.querySelector<HTMLElement>(".rmg-timeline-content");
  const width =
    Math.max(
      element.scrollWidth,
      (list?.offsetWidth ?? 0) + (timeline?.offsetWidth ?? 0),
    ) +
    padding * 2;
  const height =
    element.scrollHeight +
    Math.max(0, (timeline?.offsetHeight ?? 0) - element.clientHeight) +
    padding * 2;
  // Very large charts are drawn smaller instead of coming out blank.
  const safeScale = Math.min(
    scale,
    MAX_SIDE / width,
    MAX_SIDE / height,
    Math.sqrt(MAX_AREA / (width * height)),
  );

  // html2canvas measures fonts with an inline image. CSS resets such as
  // Tailwind's make images block level, which shifts all text downwards.
  const fix = document.createElement("style");
  fix.textContent =
    'img[src^="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP"]{display:inline!important}';
  document.head.append(fix);
  try {
    return await html2canvas(element, {
      scale: safeScale,
      backgroundColor,
      useCORS: true,
      logging: false,
      windowWidth: Math.max(width, window.innerWidth),
      windowHeight: Math.max(height, window.innerHeight),
      onclone: (clonedDocument, clonedElement) =>
        prepareClone(clonedDocument, clonedElement, {
          padding,
          includeTitle,
          includeToday,
          background: backgroundColor,
        }),
    });
  } finally {
    fix.remove();
  }
}
