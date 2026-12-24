import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    core: "src/core/index.ts",
    templates: "src/templates/index.ts",
    agent: "src/agent/index.ts",
    locales: "src/locales/index.ts",
  },
  format: ["esm", "cjs"],
  platform: "neutral",
  // Everything React 17 projects can still handle without extra setup.
  target: "es2020",
  dts: true,
  sourcemap: true,
  hash: false,
  outExtensions: ({ format }) =>
    format === "cjs"
      ? { js: ".cjs", dts: ".d.cts" }
      : { js: ".js", dts: ".d.ts" },
  // Only the components need the browser. The other entry points stay usable
  // in server components and on a server.
  banner: ({ fileName }) =>
    /^index\.c?js$/.test(fileName) ? { js: '"use client";' } : undefined,
});
