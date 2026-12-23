/**
 * React Modern Gantt
 *
 * Import the stylesheet once in your app: `react-modern-gantt/styles.css`.
 * More entry points: `/core` (dates and scheduling without React), `/templates`
 * (ready-made charts) and `/agent` (tools for AI agents).
 *
 * @module react-modern-gantt
 */

// Re-export self-contained GanttChart as default export
import GanttChartWithStyles from "./with-styles";
export default GanttChartWithStyles;

// For users who want specific components
export { GanttChart } from "./components/core";
export { GanttChartWithStyles } from "./with-styles"; // For explicit imports

// Task components
export { TaskItem, TaskList, TaskRow } from "./components/task";

// Timeline components
export { Timeline, TodayMarker } from "./components/timeline";

// UI components
export { Tooltip, ViewModeSelector } from "./components/ui";

// Hooks
export { useGanttExport, useGanttState } from "./hooks";
export type { UseGanttExportReturn, UseGanttStateReturn } from "./hooks";

// Types
export type {
  // Core types
  Task,
  TaskGroup,
  TaskInput,
  TaskGroupInput,
  DateInput,
  GanttStyles,
  DependencyLink,
  DependencyType,

  // Component props
  GanttChartProps,
  TaskItemProps,
  TaskListProps,
  TaskRowProps,
  TimelineProps,
  TodayMarkerProps,
  TooltipProps,

  // Render props
  TaskRenderProps,
  TaskListRenderProps,
  TooltipRenderProps,
  ViewModeSelectorRenderProps,
  HeaderRenderProps,
  TimelineHeaderRenderProps,
  TaskColorProps,

  // Utility types
  TaskInteraction,
  TaskDragType,
  ViewModeInput,
  GanttMarker,
  GanttColumn,
  GanttColumnDefinition,
  GanttToolbarItem,
  GanttTooltipItem,
  GanttTooltipRow,

  // Export types
  ExportFormat,
  ExportOptions,
  ExportResult,
  PdfExportOptions,
  GanttChartRef,
} from "./types";

// Enums
export {
  // Enums
  ViewMode,
  DateDisplayFormat,
} from "./types";

// Export utility functions for advanced usage
export { CollisionService, TaskService, ExportService } from "./services";
export {
  formatDate,
  formatMonth,
  getMonthsBetween,
  getDaysInMonth,
  formatDateRange,
  calculateDuration,
  getDuration,
  findEarliestDate,
  findLatestDate,
  calculateTaskPosition,
  detectTaskOverlaps,
} from "./utils";

// Export themes
export {
  GANTT_THEME_NAMES,
  applyTheme,
  darkTheme,
  defaultTheme,
  materialTheme,
  themeToCssVariables,
} from "./themes";
export type { GanttTheme, GanttThemeName, GanttThemeTokens } from "./themes";

// Core building blocks that appear in the props
export type {
  EndDateMode,
  GanttLayout,
  GanttTaskLabels,
  SnapOption,
  SnapStep,
  WeekStart,
} from "./core";
