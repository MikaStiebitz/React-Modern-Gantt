/**
 * Predefined themes for React Modern Gantt
 * These can be applied to customize the appearance without custom CSS
 */

export interface GanttTheme {
  // Base colors
  bgColor: string;
  textColor: string;
  borderColor: string;
  highlightColor: string;
  markerColor: string;

  // Task colors
  taskColor: string;
  taskTextColor: string;

  // UI elements
  tooltipBgColor: string;
  tooltipTextColor: string;
  tooltipBorderColor: string;

  // Progress indicators
  progressBgColor: string;
  progressFillColor: string;

  // Shadows and effects
  shadowColor: string;
  shadowHoverColor: string;
  shadowDragColor: string;

  // Scrollbar colors
  scrollbarTrackColor: string;
  scrollbarThumbColor: string;
  scrollbarThumbHoverColor: string;
}

/**
 * Default light theme
 */
export const defaultTheme: GanttTheme = {
  bgColor: "#ffffff",
  textColor: "#1f2937",
  borderColor: "#e5e7eb",
  highlightColor: "#eff6ff",
  markerColor: "#ef4444",

  taskColor: "#3b82f6",
  taskTextColor: "#ffffff",

  tooltipBgColor: "#ffffff",
  tooltipTextColor: "#1f2937",
  tooltipBorderColor: "#e5e7eb",

  progressBgColor: "rgba(0, 0, 0, 0.2)",
  progressFillColor: "#ffffff",

  shadowColor: "rgba(0, 0, 0, 0.1)",
  shadowHoverColor: "rgba(0, 0, 0, 0.2)",
  shadowDragColor: "rgba(0, 0, 0, 0.3)",

  scrollbarTrackColor: "rgba(229, 231, 235, 0.5)",
  scrollbarThumbColor: "rgba(156, 163, 175, 0.7)",
  scrollbarThumbHoverColor: "rgba(107, 114, 128, 0.8)",
};

/**
 * Dark theme
 */
export const darkTheme: GanttTheme = {
  bgColor: "#1f2937",
  textColor: "#f3f4f6",
  borderColor: "#374151",
  highlightColor: "#374151",
  markerColor: "#ef4444",

  taskColor: "#4f46e5",
  taskTextColor: "#ffffff",

  tooltipBgColor: "#1f2937",
  tooltipTextColor: "#f3f4f6",
  tooltipBorderColor: "#374151",

  progressBgColor: "rgba(255, 255, 255, 0.3)",
  progressFillColor: "#d1d5db",

  shadowColor: "rgba(0, 0, 0, 0.3)",
  shadowHoverColor: "rgba(0, 0, 0, 0.4)",
  shadowDragColor: "rgba(0, 0, 0, 0.5)",

  scrollbarTrackColor: "rgba(55, 65, 81, 0.5)",
  scrollbarThumbColor: "rgba(75, 85, 99, 0.7)",
  scrollbarThumbHoverColor: "rgba(107, 114, 128, 0.8)",
};

/**
 * Material design inspired theme
 */
export const materialTheme: GanttTheme = {
  bgColor: "#fafafa",
  textColor: "#212121",
  borderColor: "#e0e0e0",
  highlightColor: "#e3f2fd",
  markerColor: "#f44336",

  taskColor: "#2196f3",
  taskTextColor: "#ffffff",

  tooltipBgColor: "#ffffff",
  tooltipTextColor: "#212121",
  tooltipBorderColor: "#e0e0e0",

  progressBgColor: "rgba(0, 0, 0, 0.12)",
  progressFillColor: "#ffffff",

  shadowColor: "rgba(0, 0, 0, 0.08)",
  shadowHoverColor: "rgba(0, 0, 0, 0.15)",
  shadowDragColor: "rgba(0, 0, 0, 0.25)",

  scrollbarTrackColor: "rgba(224, 224, 224, 0.5)",
  scrollbarThumbColor: "rgba(158, 158, 158, 0.7)",
  scrollbarThumbHoverColor: "rgba(117, 117, 117, 0.8)",
};

/** Every token a custom theme can set. All of them are optional. */
export interface GanttThemeTokens extends GanttTheme {
  mutedTextColor: string;
  /** Background of the title bar, the list and the timeline header. */
  surfaceColor: string;
  gridColor: string;
  weekendColor: string;
  accentColor: string;
  dependencyColor: string;
  criticalColor: string;
  fontFamily: string;
  borderRadius: string;
  taskRadius: string;
}

const TOKEN_VARIABLES: Record<keyof GanttThemeTokens, string> = {
  bgColor: "--rmg-bg-color",
  textColor: "--rmg-text-color",
  borderColor: "--rmg-border-color",
  highlightColor: "--rmg-highlight-color",
  markerColor: "--rmg-marker-color",
  taskColor: "--rmg-task-color",
  taskTextColor: "--rmg-task-text-color",
  tooltipBgColor: "--rmg-tooltip-bg",
  tooltipTextColor: "--rmg-tooltip-text",
  tooltipBorderColor: "--rmg-tooltip-border",
  progressBgColor: "--rmg-progress-bg",
  progressFillColor: "--rmg-progress-fill",
  shadowColor: "--rmg-shadow-color",
  shadowHoverColor: "--rmg-shadow-hover",
  shadowDragColor: "--rmg-shadow-drag",
  scrollbarTrackColor: "--rmg-scrollbar-track",
  scrollbarThumbColor: "--rmg-scrollbar-thumb",
  scrollbarThumbHoverColor: "--rmg-scrollbar-thumb-hover",
  mutedTextColor: "--rmg-muted-text-color",
  surfaceColor: "--rmg-surface-color",
  gridColor: "--rmg-grid-color",
  weekendColor: "--rmg-weekend-color",
  accentColor: "--rmg-accent-color",
  dependencyColor: "--rmg-dependency-color",
  criticalColor: "--rmg-critical-color",
  fontFamily: "--rmg-font-family",
  borderRadius: "--rmg-border-radius",
  taskRadius: "--rmg-task-border-radius",
};

/** Names of the themes that ship with the stylesheet. */
export const GANTT_THEME_NAMES = [
  "default",
  "glass",
  "aurora",
  "minimal",
  "soft",
  "contrast",
  "blueprint",
] as const;

export type GanttThemeName = (typeof GANTT_THEME_NAMES)[number];

/** Converts theme tokens to the CSS variables the stylesheet reads. */
export function themeToCssVariables(
  theme: Partial<GanttThemeTokens>,
): Record<string, string> {
  const variables: Record<string, string> = {};
  (Object.keys(theme) as (keyof GanttThemeTokens)[]).forEach((token) => {
    const value = theme[token];
    const variable = TOKEN_VARIABLES[token];
    if (variable && value !== undefined) variables[variable] = value;
  });
  // Without its own surface colour, a custom theme uses one flat background.
  if (theme.bgColor && !theme.surfaceColor) {
    variables["--rmg-surface-color"] = theme.bgColor;
  }
  return variables;
}

/**
 * Applies a theme by setting CSS variables on an element of the page.
 * Prefer the `theme` prop of `GanttChart` when you only have one chart.
 * @param theme The theme to apply
 * @param selector CSS selector of the target element (default: `:root`)
 */
export function applyTheme(
  theme: Partial<GanttThemeTokens>,
  selector: string = ":root",
): void {
  if (typeof document === "undefined") return;
  const target = document.querySelector<HTMLElement>(selector);
  if (!target) return;
  Object.entries(themeToCssVariables(theme)).forEach(([name, value]) =>
    target.style.setProperty(name, value),
  );
}
