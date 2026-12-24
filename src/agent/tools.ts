/** JSON Schema subset that all common model APIs accept. */
export interface JsonSchema {
  type?: string;
  description?: string;
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
  enum?: string[];
  minimum?: number;
  maximum?: number;
  additionalProperties?: boolean;
}

export interface GanttTool {
  name: string;
  description: string;
  inputSchema: JsonSchema;
}

const text = (description: string): JsonSchema => ({
  type: "string",
  description,
});
const DATE =
  'ISO date in local time: "2026-03-01" for whole days, "2026-03-01T09:00" with a time.';

const taskFields: Record<string, JsonSchema> = {
  name: text("Short name shown on the bar."),
  startDate: text(`First day of the task. ${DATE}`),
  endDate: text(
    `Last day of the task, which is included: a one-day task has the same start and end. ${DATE}`,
  ),
  percent: {
    type: "number",
    minimum: 0,
    maximum: 100,
    description: "Completion.",
  },
  color: text("CSS colour of the bar."),
  milestone: {
    type: "boolean",
    description: "True for a single point in time, drawn as a diamond.",
  },
  dependencies: {
    type: "array",
    items: { type: "string" },
    description:
      'Ids of tasks that must finish first. "id:SS" starts together, "id:FF" finishes together, "id:FS+2" waits two days.',
  },
  minDate: text(`The task cannot start before this date. ${DATE}`),
  maxDate: text(`The task has to end by this date. ${DATE}`),
  deadline: text(
    `Date the task should be done by. Marked in the chart, but it can be missed. ${DATE}`,
  ),
};

const tool = (
  name: string,
  description: string,
  properties: Record<string, JsonSchema>,
  required: string[],
): GanttTool => ({
  name,
  description,
  inputSchema: {
    type: "object",
    properties,
    required,
    additionalProperties: false,
  },
});

const taskId = text("Id of the task.");
const groupId = text("Id of the group.");

/**
 * Tool definitions for language models, one for each `GanttOperation`. A tool
 * call maps to an operation as `{ type: call.name, ...call.input }`.
 */
export const ganttTools: GanttTool[] = [
  tool(
    "add_group",
    "Adds an empty group, such as a team or a project phase.",
    {
      id: text("Optional id. Created from the name when omitted."),
      name: text("Name shown on the left."),
      description: text("Second line below the name."),
    },
    ["name"],
  ),
  tool(
    "update_group",
    "Renames a group or changes its description.",
    { groupId, name: text("New name."), description: text("New description.") },
    ["groupId"],
  ),
  tool("remove_group", "Removes a group and all of its tasks.", { groupId }, [
    "groupId",
  ]),
  tool(
    "add_task",
    "Adds a task to a group.",
    {
      groupId,
      id: text("Optional id. Created from the name when omitted."),
      ...taskFields,
    },
    ["groupId", "name", "startDate"],
  ),
  tool(
    "update_task",
    "Changes fields of a task. Fields that are left out stay as they are.",
    { taskId, ...taskFields },
    ["taskId"],
  ),
  tool(
    "move_task",
    "Moves a task in time without changing its length, and optionally into another group.",
    {
      taskId,
      days: {
        type: "number",
        description:
          "Days to move by, or working days if the plan has a calendar. Negative values move it earlier.",
      },
      startDate: text(`New start, instead of "days". ${DATE}`),
      groupId: text("Id of the group to put the task into."),
    },
    ["taskId"],
  ),
  tool("remove_task", "Removes a task and the links to it.", { taskId }, [
    "taskId",
  ]),
  tool(
    "link_tasks",
    "Makes one task depend on another.",
    {
      from: text("Id of the task that comes first."),
      to: text("Id of the task that depends on it."),
      linkType: {
        type: "string",
        enum: ["FS", "SS", "FF", "SF"],
        description:
          "FS: finish to start (default). SS: start to start. FF: finish to finish. SF: start to finish.",
      },
      lag: {
        type: "number",
        description: "Days to wait between the two. Negative to overlap.",
      },
    },
    ["from", "to"],
  ),
  tool(
    "unlink_tasks",
    "Removes the dependency between two tasks.",
    { from: text("Id of the first task."), to: text("Id of the second task.") },
    ["from", "to"],
  ),
  tool(
    "arrange_tasks",
    "Arranges all linked tasks at once, so that every dependency is respected. Locked tasks stay where they are.",
    {
      mode: {
        type: "string",
        enum: ["fix", "earliest"],
        description:
          "fix: moves only tasks that break a dependency (default). earliest: also moves linked tasks forward, so that no time is lost.",
      },
    },
    [],
  ),
];

/** Schema of a complete plan, for structured output. Read it with `parseGantt`. */
export const ganttJsonSchema: JsonSchema = {
  type: "object",
  properties: {
    groups: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: text("Unique id."),
          name: text("Name of the team, phase or person."),
          description: text("Second line below the name."),
          tasks: {
            type: "array",
            items: {
              type: "object",
              properties: { id: text("Unique id."), ...taskFields },
              required: ["id", "name", "startDate", "endDate"],
              additionalProperties: false,
            },
          },
        },
        required: ["id", "name", "tasks"],
        additionalProperties: false,
      },
    },
  },
  required: ["groups"],
  additionalProperties: false,
};
