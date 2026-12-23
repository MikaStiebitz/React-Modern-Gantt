import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    include: ["__tests__/**/*.test.{ts,tsx}"],
    setupFiles: ["__tests__/setup.ts"],
    // A zone with daylight saving time, so that wrong date maths fails.
    env: { TZ: "Europe/Berlin" },
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/index.ts", "src/types/**"],
      thresholds: { statements: 80, branches: 70, functions: 80, lines: 80 },
    },
  },
});
