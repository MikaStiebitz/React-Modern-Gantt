import type { ExportOptions } from "../types/export";

/** Colour notations that html2canvas cannot read. */
const MODERN_COLOR =
  /\b(?:color|oklch|oklab|lch|lab|color-mix)\((?:[^()]|\([^()]*\))*\)/g;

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
  options: { padding: number; includeTitle: boolean; background: string },
): void {
  root
    .querySelectorAll<HTMLElement>(HIDDEN_IN_EXPORT)
    .forEach((element) => element.remove());
  if (!options.includeTitle) root.querySelector(".rmg-header")?.remove();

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
  // html2canvas applies the CSS rotation of an SVG twice.
  root
    .querySelectorAll<HTMLElement>('.rmg-tree-toggle[aria-expanded="true"] svg')
    .forEach((svg) => {
      svg.style.transform = "none";
      svg.firstElementChild?.setAttribute("transform", "rotate(90 8 8)");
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
  elements.forEach((element) => {
    const computed = view.getComputedStyle(element);
    COLOR_PROPERTIES.forEach((property) => {
      const value = computed.getPropertyValue(property);
      const converted = convert(value);
      if (converted !== value) changes.push([element, property, converted]);
    });
  });
  elements.forEach((element) => {
    element.style.transition = "none";
    element.style.animation = "none";
    element.style.backdropFilter = "none";
  });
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
          background: backgroundColor,
        }),
    });
  } finally {
    fix.remove();
  }
}
