import {
  createTimeScale,
  getTaskSpan,
  resolveDrag,
  resolveNudge,
  resolveSnap,
  snapToGrid,
  withTaskSpan,
} from "../../src/core";
import { ViewMode, type Task } from "../../src/types";
import {
  createLabelFilter,
  formatTaskDuration,
  formatTaskSpan,
} from "../../src/utils/format";

const at = (day: number, hour = 0, minute = 0, second = 0) =>
  new Date(2026, 9, day, hour, minute, second);
const task = (startDate: Date, endDate: Date): Task => ({
  id: "a",
  name: "A",
  startDate,
  endDate,
});
const HOUR = 3_600_000;
const length = (value: Task) => {
  const { start, end } = getTaskSpan(value);
  return end.getTime() - start.getTime();
};

const WIDTHS = { second: 72, minute: 60, hour: 80, day: 50 } as const;
function drag(
  view: keyof typeof WIDTHS,
  value: Task,
  type: "move" | "resize-left" | "resize-right",
  to: Date,
) {
  const unitWidth = WIDTHS[view];
  const scale = createTimeScale({
    viewMode: view as ViewMode,
    start: at(1),
    end: view === "second" || view === "minute" ? at(2) : at(31),
    unitWidth,
  });
  return resolveDrag({
    task: value,
    type,
    edgeX: scale.dateToX(to),
    scale,
    snap: resolveSnap("auto", view as ViewMode, { unitWidth }),
  }).task;
}

describe("dragging keeps what people see", () => {
  test("whole days that move by minutes keep their length", () => {
    const before = task(at(12), at(14));
    const after = drag("hour", before, "move", at(12, 0, 15));
    expect(getTaskSpan(after).start).toEqual(at(12, 0, 15));
    expect(length(after)).toBe(length(before));
    // And back to midnight, where the end date could mean a whole day again.
    expect(length(drag("hour", after, "move", at(12)))).toBe(length(before));
  });

  test("an end that lands on midnight does not add a day", () => {
    const day = task(at(12, 6), at(13, 6));
    const moved = drag("hour", day, "move", at(12));
    expect(getTaskSpan(moved)).toEqual({ start: at(12), end: at(13) });
    const resized = drag("hour", day, "resize-right", at(14));
    expect(getTaskSpan(resized)).toEqual({ start: at(12, 6), end: at(14) });
  });

  test("times snap to round times, not to steps from where they were", () => {
    const odd = task(at(12, 9, 7), at(12, 11));
    const moved = drag("hour", odd, "move", at(12, 9, 16));
    expect(moved.startDate).toEqual(at(12, 9, 15));
    expect(length(moved)).toBe(length(odd));
  });

  test("a task can start at any second", () => {
    const cue = task(at(1, 0, 1), at(1, 0, 2));
    expect(drag("second", cue, "move", at(1, 0, 1, 23)).startDate).toEqual(
      at(1, 0, 1, 23),
    );
    const longer = drag("second", cue, "resize-right", at(1, 0, 2, 7));
    expect(longer.startDate).toEqual(cue.startDate);
    expect(longer.endDate).toEqual(at(1, 0, 2, 7));
  });

  test("steps get finer with wider columns", () => {
    const step = (unitWidth: number) =>
      resolveSnap("auto", ViewMode.HOUR, { unitWidth });
    expect(step(80)).toEqual({ unit: "minute", step: 15 });
    expect(step(300)).toEqual({ unit: "minute", step: 5 });
    expect(resolveSnap("auto", ViewMode.DAY, { unitWidth: 900 })).toEqual({
      unit: "day",
      step: 1,
    });
  });

  test("the grid follows the clock on the day it changes", () => {
    const quarter = 15 * 60_000;
    // 25 October has 25 hours in Berlin.
    expect(snapToGrid(at(25, 9, 7), quarter, "round")).toEqual(at(25, 9));
    expect(snapToGrid(at(25, 9, 8), quarter, "round")).toEqual(at(25, 9, 15));
    const shift = task(at(24, 20), at(25, 6));
    expect(length(drag("hour", shift, "move", at(23, 20)))).toBe(11 * HOUR);
  });

  test("the keyboard goes to the next round time", () => {
    const odd = task(at(12, 9, 7), at(12, 11));
    const snap = { unit: "minute", step: 15 } as const;
    expect(resolveNudge(odd, "move", 1, snap).task.startDate).toEqual(
      at(12, 9, 15),
    );
    expect(resolveNudge(odd, "move", -1, snap).task.startDate).toEqual(
      at(12, 9),
    );
  });

  test("every span survives being stored", () => {
    const spans = [
      [at(12), at(13)],
      [at(12), at(12, 9)],
      [at(12, 9), at(13)],
      [at(12, 0, 0, 1), at(12, 0, 0, 2)],
    ];
    for (const original of [task(at(5), at(6)), task(at(5, 8), at(5, 9))]) {
      for (const [start, end] of spans) {
        const stored = withTaskSpan(original, { start, end });
        expect(getTaskSpan(stored)).toEqual({ start, end });
      }
    }
  });
});

describe("texts", () => {
  test("whole days show their last day, times are exact", () => {
    expect(formatTaskSpan(task(at(12), at(14)))).toEqual({
      start: "Mon 12 Oct 2026",
      end: "Wed 14 Oct 2026",
    });
    const cue = task(at(12, 9), at(12, 9, 0, 5));
    expect(formatTaskSpan(cue).end).toContain("09:00:05");
    // In a view of hours, it matters where a day begins and ends.
    const inHours = { viewMode: ViewMode.HOUR };
    expect(formatTaskSpan(task(at(12), at(14)), inHours).end).toBe(
      "Thu 15 Oct 2026, 00:00",
    );
  });

  test("durations are never rounded", () => {
    expect(formatTaskDuration(task(at(12), at(14)))).toBe("3 days");
    expect(formatTaskDuration(task(at(12), at(13, 2)))).toBe("1 day 2 h");
    expect(formatTaskDuration(task(at(12, 9), at(12, 9, 2, 5)))).toBe(
      "2 min 5 s",
    );
  });

  test("labels stay on their dates when columns are added in front", () => {
    const isShown = createLabelFilter(ViewMode.SECOND, 24, 5);
    const shown = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].filter(
      (second) => isShown(at(12, 9, 0, second)),
    );
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.length).toBeLessThan(12);
    expect(shown[0]).toBe(0);
  });
});
