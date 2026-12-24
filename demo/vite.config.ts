import { copyFileSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const library = (path: string) => resolve(import.meta.dirname, "../src", path);
const installed = (name: string) =>
  resolve(import.meta.dirname, "node_modules", name);

// The site serves the same guide that ships with the package.
copyFileSync(
  resolve(import.meta.dirname, "../llms.txt"),
  resolve(import.meta.dirname, "public/llms.txt"),
);

export default defineConfig({
  // The library itself is written for the classic JSX runtime.
  plugins: [react()],
  server: { port: 3000 },
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: [
      // The website shows the library as it is in ../src, not a published version.
      {
        find: "react-modern-gantt/styles.css",
        replacement: library("styles/gantt.css"),
      },
      {
        find: "react-modern-gantt/templates",
        replacement: library("templates/index.ts"),
      },
      {
        find: "react-modern-gantt/agent",
        replacement: library("agent/index.ts"),
      },
      {
        find: "react-modern-gantt/locales",
        replacement: library("locales/index.ts"),
      },
      {
        find: "react-modern-gantt/core",
        replacement: library("core/index.ts"),
      },
      { find: "react-modern-gantt", replacement: library("index.ts") },
      // Vercel installs only the packages of this folder, so ../src needs them from here.
      ...["date-fns", "html2canvas", "jspdf"].map((name) => ({
        find: name,
        replacement: installed(name),
      })),
    ],
  },
});
