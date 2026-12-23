import { readFileSync } from "node:fs";
import * as core from "../src/core";
import { ganttTools } from "../src/agent";
import { ganttTemplates } from "../src/templates";
import { GANTT_THEME_NAMES } from "../src";

const read = (path: string) => readFileSync(path, "utf8");
const guide = read("llms.txt");

test("llms.txt mentions every prop of the chart", () => {
  const source = /export interface GanttChartProps \{([\s\S]*?)\n\}/.exec(
    read("src/types/components.ts"),
  )![1];
  const props = [...source.matchAll(/^ {2}(\w+)\??:/gm)].map(
    ([, name]) => name,
  );
  expect(props.length).toBeGreaterThan(60);
  expect(props.filter((name) => !guide.includes(`\`${name}`))).toEqual([]);
});

test("llms.txt names only things that exist", () => {
  const section = guide.split("## Core without React")[1].split("##")[0];
  const names = [...section.matchAll(/`(\w+)`/g)].map(([, name]) => name);
  expect(names.filter((name) => !(name in core))).toEqual([]);
  ganttTools.forEach(({ name }) => expect(guide).toContain(name));
  ganttTemplates.forEach(({ name }) => expect(guide).toContain(name));
  GANTT_THEME_NAMES.forEach((name) => expect(guide).toContain(`"${name}"`));
});
