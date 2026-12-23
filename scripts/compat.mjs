// Installs the packed package next to every supported React version and renders
// it on the "server" and in a DOM. Run `npm run build` first.
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = join(import.meta.dirname, "..");
const versions = process.argv.slice(2);
if (versions.length === 0) versions.push("17", "18", "19");

const TEST = `
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { JSDOM } from "jsdom";
import React from "react";
import { GanttChart } from "react-modern-gantt";
import { createTemplate, ganttTemplates } from "react-modern-gantt/templates";
import { applyGanttOperations } from "react-modern-gantt/agent";
import { createTimeScale } from "react-modern-gantt/core";

const require = createRequire(import.meta.url);
// React 17 has no export map, so ES modules cannot resolve this path there.
const { renderToString } = require("react-dom/server");
assert.equal(typeof require("react-modern-gantt").GanttChart, "object");
assert.equal(typeof createTimeScale, "function");
assert.ok(require.resolve("react-modern-gantt/styles.css"));
assert.ok(require.resolve("react-modern-gantt/dist/index.css"));

for (const { name } of ganttTemplates) {
  const html = renderToString(React.createElement(GanttChart, createTemplate(name)));
  assert.match(html, /data-testid="gantt-chart"/);
}

const { window } = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
for (const key of ["window", "document", "HTMLElement", "Element", "Node", "DOMParser", "requestAnimationFrame", "cancelAnimationFrame"]) {
  globalThis[key] = key === "window" ? window : window[key];
}
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
const errors = [];
console.error = (...args) => errors.push(args.join(" "));

let changed = null;
const element = React.createElement(GanttChart, {
  ...createTemplate("launch"),
  onTasksChange: (tasks) => { changed = tasks; },
});
const container = window.document.getElementById("root");
const major = Number(React.version.split(".")[0]);
if (major >= 18) {
  const { createRoot } = await import("react-dom/client");
  createRoot(container).render(element);
} else {
  const { default: ReactDOM } = await import("react-dom");
  ReactDOM.render(element, container);
}
await new Promise((resolve) => setTimeout(resolve, 100));

const bar = window.document.querySelector('[data-task-id="build"]');
assert.ok(bar, "bars are rendered");
bar.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
await new Promise((resolve) => setTimeout(resolve, 50));
assert.ok(changed, "the keyboard moves a task");
assert.equal(applyGanttOperations(changed, [{ type: "remove_task", taskId: "build" }]).results[0].ok, true);
assert.deepEqual(errors.filter((text) => !/ReactDOM.render is no longer/.test(text)), []);
console.log("React " + React.version + " ok");
process.exit(0);
`;

const work = await mkdtemp(join(tmpdir(), "rmg-compat-"));
try {
  const { stdout } = await run(
    "npm",
    ["pack", "--ignore-scripts", "--json", "--pack-destination", work],
    { cwd: root },
  );
  const tarball = join(work, JSON.parse(stdout)[0].filename);

  const results = await Promise.allSettled(
    versions.map(async (version) => {
      const cwd = await mkdtemp(join(work, `react-${version}-`));
      await writeFile(
        join(cwd, "package.json"),
        JSON.stringify({ private: true, type: "module" }),
      );
      await writeFile(join(cwd, "test.js"), TEST);
      await run(
        "npm",
        [
          "install",
          "--no-audit",
          "--no-fund",
          `react@${version}`,
          `react-dom@${version}`,
          "jsdom@26",
          tarball,
        ],
        { cwd },
      );
      const { stdout: output } = await run("node", ["test.js"], { cwd });
      console.log(output.trim());
    }),
  );
  results.forEach((result, i) => {
    if (result.status === "fulfilled") return;
    const { stderr, message } = result.reason;
    console.error(`React ${versions[i]} failed\n${stderr || message}`);
    process.exitCode = 1;
  });
} finally {
  await rm(work, { recursive: true, force: true });
}
