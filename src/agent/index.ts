/**
 * Lets AI agents (or any other program) read and change a plan. No React here,
 * so it also runs on a server.
 */
export { applyGanttOperations } from "./operations";
export type {
  ApplyOptions,
  GanttOperation,
  OperationResult,
} from "./operations";
export { ganttTools, ganttJsonSchema } from "./tools";
export type { GanttTool, JsonSchema } from "./tools";
export { describeGantt, parseGantt, serializeGantt } from "./serialize";
