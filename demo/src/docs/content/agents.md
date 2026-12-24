# AI agents

A language model can read and change a plan. It gets a short description and answers with small operations.

```example agent

```

The second operation is wrong on purpose. The message says what does not fit, so that a model can try again.

## The loop

```tsx
import {
  applyGanttOperations,
  describeGantt,
  ganttTools,
} from "react-modern-gantt/agent";

// 1. Tell the model what the plan looks like and what it can do.
const answer = await callYourModel({
  system: `You help with this plan:\n${describeGantt(tasks)}`,
  tools: ganttTools,
  message: "The screens need one more week.",
});

// 2. Turn its tool calls into operations.
const operations = answer.toolCalls.map(({ name, input }) => ({
  type: name,
  ...input,
}));

// 3. Apply them. Send the results back to the model if one is not ok.
const { tasks: next, results } = applyGanttOperations(tasks, operations, {
  autoSchedule: "push",
});
```

`callYourModel` stands for the API you use. Some of them call the schema `input_schema` or `parameters` instead of `inputSchema`.

This entry point does not import React, so it also works on a server. In a component, use `gantt.apply(operations)`. All operations together are one step for undo.

## Operations

| Type           | Needs                                         |
| -------------- | --------------------------------------------- |
| `add_group`    | `name`                                        |
| `update_group` | `groupId` and what changes                    |
| `remove_group` | `groupId`                                     |
| `add_task`     | `groupId`, `name`, `startDate`                |
| `update_task`  | `taskId` and what changes                     |
| `move_task`    | `taskId`, and `days` or `startDate`           |
| `remove_task`  | `taskId`                                      |
| `link_tasks`   | `from`, `to`, optionally `linkType` and `lag` |
| `unlink_tasks` | `from`, `to`                                  |
| `arrange_tasks` | Nothing, optionally `mode`                   |

Operations that make no sense are refused: unknown ids, an end before the start, or links in a circle. The rest is still applied. `minDate` and `maxDate` of a task hold here as well.

With `calendar` in the options, days are working days. Pass the same calendar to `describeGantt`, so that the model reads the lengths in working days, too.

## Create a whole plan

`ganttJsonSchema` describes a complete plan for models with structured output. `parseGantt` checks the answer and returns the usable part together with a list of problems.

```tsx
const { tasks, problems } = parseGantt(answer.text);
```

## For coding agents

The package contains [llms.txt](/llms.txt) with the complete API in one short file. Every page of this documentation can be copied as Markdown at the end of the page.
