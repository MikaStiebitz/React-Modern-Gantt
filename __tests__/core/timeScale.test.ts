import {
  createTimeScale,
  resolveSnap,
  countSteps,
  addSteps,
} from "../../src/core";
import { ViewMode } from "../../src/types";

const scaleFor = (viewMode: ViewMode, unitWidth = 73.3) =>
  createTimeScale({
    viewMode,
    start: new Date(2026, 0, 15),
    end: new Date(2027, 11, 20),
    unitWidth,
  });

describe("time scale", () => {
  test.each(Object.values(ViewMode))(
    "dateToX and xToDate are inverse in the %s view",
    (viewMode) => {
      const scale = scaleFor(viewMode);
      for (let i = -40; i < 120; i++) {
        const date = new Date(2026, 1, 1 + i * 9, (i * 7 + 280) % 24, 13);
        const back = scale.xToDate(scale.dateToX(date));
        expect(Math.abs(back.getTime() - date.getTime())).toBeLessThanOrEqual(
          2,
        );
      }
    },
  );

  test.each(Object.values(ViewMode))(
    "every column starts exactly on the grid in the %s view",
    (viewMode) => {
      const scale = scaleFor(viewMode, 50);
      for (let i = -30; i < 400; i++) {
        const unit = scale.unitAt(i);
        expect(unit.x).toBeCloseTo(i * 50, 6);
        expect(scale.dateToX(unit.start)).toBeCloseTo(i * 50, 6);
        expect(scale.dateToX(unit.end)).toBeCloseTo((i + 1) * 50, 6);
      }
    },
  );

  test("days stay one column wide when the clocks change", () => {
    // Berlin: 23 hours on 29 March 2026, 25 hours on 25 October 2026.
    const scale = createTimeScale({
      viewMode: ViewMode.DAY,
      start: new Date(2026, 2, 28),
      end: new Date(2026, 10, 1),
      unitWidth: 40,
    });
    expect(scale.dateToX(new Date(2026, 2, 30))).toBeCloseTo(80, 6);
    const x = scale.dateToX(new Date(2026, 9, 25));
    expect(scale.dateToX(new Date(2026, 9, 26)) - x).toBeCloseTo(40, 6);
  });

  test.each([ViewMode.HOUR, ViewMode.DAY, ViewMode.WEEK])(
    "every half hour around a clock change has its own place in the %s view",
    (viewMode) => {
      const scale = createTimeScale({
        viewMode,
        start: new Date(2026, 2, 23),
        end: new Date(2026, 10, 9),
        unitWidth: 960,
      });
      for (const day of [new Date(2026, 2, 28), new Date(2026, 9, 24)]) {
        let last = -Infinity;
        for (let i = 0; i < 144; i++) {
          const date = new Date(day.getTime() + i * 1_800_000);
          const x = scale.dateToX(date);
          expect(x).toBeGreaterThan(last);
          expect(
            Math.abs(scale.xToDate(x).getTime() - date.getTime()),
          ).toBeLessThanOrEqual(1);
          last = x;
        }
      }
    },
  );

  test("adding columns shifts every date by the same amount", () => {
    const before = scaleFor(ViewMode.WEEK);
    const after = createTimeScale({
      viewMode: ViewMode.WEEK,
      start: new Date(2024, 5, 3),
      end: new Date(2028, 0, 1),
      unitWidth: 73.3,
    });
    const shift = after.dateToX(before.start);
    for (let day = 0; day < 700; day += 13) {
      const date = new Date(2026, 0, 1 + day, 5);
      expect(after.dateToX(date) - before.dateToX(date)).toBeCloseTo(shift, 5);
    }
  });

  test("renders only the columns that were asked for", () => {
    const scale = scaleFor(ViewMode.DAY, 50);
    const units = scale.unitsBetween(1010, 1240);
    expect(units[0].x).toBe(1000);
    expect(units).toHaveLength(5);
    expect(scale.unitsBetween(-500, -100)).toHaveLength(0);
  });
});

describe("snapping", () => {
  const day = { unit: "day", step: 1 } as const;

  test("counts and adds are inverse", () => {
    const from = new Date(2026, 2, 27);
    for (const unit of ["minute", "hour", "day", "week", "month"] as const) {
      for (const steps of [-9, -1, 0, 1, 14]) {
        const snap = { unit, step: 1 };
        expect(countSteps(from, addSteps(from, steps, snap), snap)).toBe(steps);
      }
    }
  });

  test("days keep their time across a clock change", () => {
    const moved = addSteps(new Date(2026, 2, 28, 9, 30), 2, day);
    expect(moved).toEqual(new Date(2026, 2, 30, 9, 30));
  });

  test("follows the view unless told otherwise", () => {
    expect(resolveSnap("auto", ViewMode.MONTH)).toEqual(day);
    expect(resolveSnap(undefined, ViewMode.HOUR)).toEqual({
      unit: "minute",
      step: 15,
    });
    expect(resolveSnap({ unit: "week", step: 0 }, ViewMode.DAY)).toEqual({
      unit: "week",
      step: 1,
    });
    const free = resolveSnap("none", ViewMode.DAY);
    const from = new Date(2026, 0, 1);
    expect(addSteps(from, 1234, free).getTime()).toBe(from.getTime() + 1234);
  });
});
