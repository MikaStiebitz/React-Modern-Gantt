import {
  alignToCalendar,
  createTimeScale,
  createWorkCalendar,
  getCriticalPath,
  getSlack,
  getTaskSpan,
  layoutGroup,
  normalizeGroups,
  placeOnCalendar,
  pushDependents,
  resolveDrag,
  resolveLinks,
  resolveNudge,
  schedulePlan,
  shiftByWork,
  DAY_MS,
  HOUR_MS,
} from "../../src/core";
import { ViewMode, type Task, type TaskGroup } from "../../src/types";

// 2 October 2026 is a Friday. On 25 October the clocks go back in Berlin.
const october = (day: number, hour = 0) => new Date(2026, 9, day, hour);
const task = (from: Date, to: Date, more: Partial<Task> = {}): Task => ({
  id: "t",
  name: "t",
  startDate: from,
  endDate: to,
  ...more,
});
const days = ({ startDate, endDate }: Task) => [
  startDate.getDate(),
  endDate.getDate(),
];
const weekdays = createWorkCalendar();
const DAY = { unit: "day", step: 1 } as const;

/** A small generator, so that every run uses the same numbers. */
function random(seed: number) {
  let state = seed;
  return (max: number) => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return Math.floor((state / 2_147_483_648) * max);
  };
}

describe("createWorkCalendar", () => {
  test("knows weekends, holidays and extra days", () => {
    const calendar = createWorkCalendar({
      holidays: [
        "2026-10-05",
        { date: "2026-10-07", endDate: "2026-10-08", name: "Fair" },
      ],
      extraWorkingDays: ["2026-10-10"],
    });
    const working = Array.from({ length: 12 }, (_, i) => i + 1).filter((day) =>
      calendar.isWorkingDay(october(day, 13)),
    );
    expect(working).toEqual([1, 2, 6, 9, 10, 12]);
    expect(calendar.getHoliday(october(8, 5))).toBe("Fair");
    expect(calendar.getHoliday(october(5))).toBe("");
    expect(calendar.getHoliday(october(6))).toBeNull();
  });

  test("other working weeks are possible", () => {
    const calendar = createWorkCalendar({ workingDays: [0, 1, 2, 3, 4] });
    expect(calendar.isWorkingDay(october(2))).toBe(false);
    expect(calendar.isWorkingDay(october(4))).toBe(true);
  });

  test("a calendar without working days falls back to weekdays", () => {
    const calendar = createWorkCalendar({ workingDays: [] });
    expect(calendar.addWork(october(2), DAY_MS)).toEqual(october(3));
  });

  test("agrees with counting hour by hour, also when the clocks change", () => {
    const next = random(7);
    const calendar = createWorkCalendar({ holidays: ["2026-10-21"] });
    for (let i = 0; i < 300; i++) {
      const from = new Date(2026, 9, 14 + next(16), next(24));
      const to = new Date(2026, 9, 14 + next(16), next(24));
      let hours = 0;
      const [a, b] = from < to ? [from, to] : [to, from];
      // Hours on the clock: the day with 25 hours still counts as 24.
      for (let h = 0; ; h++) {
        const at = new Date(Date.UTC(2026, 9, a.getDate(), a.getHours() + h));
        const end = Date.UTC(2026, 9, b.getDate(), b.getHours());
        if (at.getTime() >= end) break;
        const day = at.getUTCDay();
        if (day !== 0 && day !== 6 && at.getUTCDate() !== 21) hours++;
      }
      const expected = hours * HOUR_MS * (from <= to ? 1 : -1);
      expect(calendar.workBetween(from, to) + 0).toBe(expected + 0);
    }
  });

  test("adding work is the inverse of measuring it", () => {
    const next = random(11);
    const calendar = createWorkCalendar({
      workingDays: [1, 2, 4, 5, 6],
      holidays: [{ date: "2026-10-22", endDate: "2026-10-27" }],
    });
    for (let i = 0; i < 300; i++) {
      const from = new Date(2026, 9, 1 + next(40), next(24), next(60));
      const work = (next(400) - 200) * HOUR_MS;
      const to = calendar.addWork(from, work);
      expect(calendar.workBetween(from, to) + 0).toBe(work + 0);
    }
  });
});

describe("tasks on the calendar", () => {
  test("a moved task keeps its working days", () => {
    // Wednesday to Friday becomes Friday to Tuesday.
    const next = placeOnCalendar(
      task(october(7), october(9)),
      october(9),
      weekdays,
    );
    expect(days(next)).toEqual([9, 13]);
  });

  test("a task that lies on free days only keeps its length", () => {
    const next = placeOnCalendar(
      task(october(3), october(4)),
      october(10),
      weekdays,
    );
    expect(days(next)).toEqual([10, 11]);
  });

  test("shifting by work skips weekends in both directions", () => {
    const friday = task(october(9), october(9));
    expect(days(shiftByWork(friday, DAY_MS, weekdays))).toEqual([12, 12]);
    const monday = task(october(12), october(12));
    expect(days(shiftByWork(monday, -DAY_MS, weekdays))).toEqual([9, 9]);
  });

  test("a time of day is kept", () => {
    const meeting = task(october(9, 10), october(9, 12));
    const next = shiftByWork(meeting, DAY_MS, weekdays);
    expect(next.startDate).toEqual(october(12, 10));
    expect(next.endDate).toEqual(october(12, 12));
  });

  test("an edge on a free day goes to the closest working day", () => {
    const base = task(october(7), october(9));
    const pull = (end: number) =>
      days(
        alignToCalendar(
          base,
          { ...base, endDate: october(end) },
          "resize-right",
          weekdays,
        ),
      );
    expect(pull(10)).toEqual([7, 9]);
    expect(pull(11)).toEqual([7, 12]);
  });
});

describe("dragging with a calendar", () => {
  const scale = createTimeScale({
    viewMode: ViewMode.DAY,
    start: october(1),
    end: october(31),
    unitWidth: 10,
  });
  const drag = (subject: Task, to: number, more = {}) =>
    resolveDrag({
      task: subject,
      type: "move",
      edgeX: scale.dateToX(october(to)),
      scale,
      snap: DAY,
      calendar: weekdays,
      ...more,
    }).task;

  test("tasks never start on a free day", () => {
    const subject = task(october(7), october(8));
    for (let day = 1; day <= 28; day++) {
      const moved = drag(subject, day);
      expect(weekdays.isWorkingDay(moved.startDate)).toBe(true);
      const span = getTaskSpan(moved);
      expect(weekdays.workBetween(span.start, span.end)).toBe(2 * DAY_MS);
    }
  });

  test("a task that grows over a weekend still ends at the limit", () => {
    const bounds = { start: null, end: october(13) };
    const moved = drag(task(october(5), october(7)), 9, { bounds });
    expect(days(moved)).toEqual([8, 12]);
  });

  test("one key press reaches the next working day", () => {
    const friday = task(october(9), october(9));
    const move = (subject: Task, direction: 1 | -1, limits = {}) =>
      days(
        resolveNudge(subject, "move", direction, DAY, "auto", {
          calendar: weekdays,
          limits: { start: null, end: null, ...limits },
        }).task,
      );
    expect(move(friday, 1)).toEqual([12, 12]);
    expect(move(task(october(12), october(12)), -1)).toEqual([9, 9]);
    expect(move(friday, 1, { end: october(12) })).toEqual([9, 9]);
  });

  test("limits hold without a calendar as well", () => {
    const bounds = { start: october(5), end: null };
    const moved = drag(task(october(7), october(8)), 2, {
      bounds,
      calendar: null,
    });
    expect(days(moved)).toEqual([5, 6]);
  });
});

/** Tasks as [id, first day, last day, ...dependencies]. */
const plan = (...tasks: [string, number, number, ...string[]][]): TaskGroup[] =>
  normalizeGroups([
    {
      id: "g",
      name: "G",
      tasks: tasks.map(([id, from, to, ...dependencies]) => ({
        id,
        name: id,
        startDate: october(from),
        endDate: october(to),
        dependencies,
      })),
    },
  ]);
const dates = (groups: TaskGroup[]) =>
  Object.fromEntries(groups[0].tasks.map((t) => [t.id, days(t)]));

describe("planning with a calendar", () => {
  test("pushed tasks skip the weekend and keep their working days", () => {
    const groups = plan(["a", 6, 9], ["b", 7, 9, "a"], ["c", 9, 9, "b"]);
    const moved = pushDependents(groups, "a", { calendar: weekdays });
    expect(moved.map(({ task: t }) => [t.id, ...days(t)])).toEqual([
      ["b", 12, 14],
      ["c", 15, 15],
    ]);
  });

  test("lag counts working days", () => {
    const groups = plan(["a", 8, 8], ["b", 8, 8, "a:FS+2"]);
    const [moved] = pushDependents(groups, "a", { calendar: weekdays });
    expect(days(moved.task)).toEqual([13, 13]);
  });

  test("ends can be linked, too", () => {
    const groups = plan(["a", 5, 12], ["b", 6, 7, "a:FF"]);
    const [moved] = pushDependents(groups, "a", { calendar: weekdays });
    expect(days(moved.task)).toEqual([9, 12]);
  });

  test("a holiday does not count as slack", () => {
    const groups = plan(["a", 1, 2], ["end", 6, 7, "a"]);
    const calendar = createWorkCalendar({ holidays: ["2026-10-05"] });
    expect(getCriticalPath(groups)).toEqual(["end"]);
    expect(getCriticalPath(groups, { calendar })).toEqual(["a", "end"]);
    expect(getSlack(groups).get("a")).toBe(1);
  });

  test("a whole plan can be repaired or pulled together", () => {
    const groups = plan(["a", 1, 2], ["b", 2, 5, "a"], ["c", 20, 21, "b"]);
    expect(dates(schedulePlan(groups, { calendar: weekdays }))).toEqual({
      a: [1, 2],
      b: [5, 6],
      c: [20, 21],
    });
    const early = schedulePlan(groups, {
      calendar: weekdays,
      mode: "earliest",
    });
    expect(dates(early)).toEqual({ a: [1, 2], b: [5, 6], c: [7, 8] });
    // Nothing to do: the same objects come back.
    expect(schedulePlan(early, { calendar: weekdays })[0]).toBe(early[0]);
  });

  test("no plan breaks a link after it was arranged", () => {
    const next = random(3);
    for (let round = 0; round < 60; round++) {
      const groups = plan(
        ...Array.from(
          { length: 14 },
          (_, i): [string, number, number, ...string[]] => {
            const from = 1 + next(25);
            const types = ["", ":SS", ":FF", ":FS+1", ":SF", ":FS-1"];
            const links = Array.from(
              { length: i ? next(3) : 0 },
              () => `t${next(i)}${types[next(6)]}`,
            );
            return [`t${i}`, from, from + next(6), ...links];
          },
        ),
      );
      const calendar = round % 2 ? weekdays : null;
      const mode = round % 3 ? "fix" : "earliest";
      const done = schedulePlan(groups, { calendar, mode });
      const ids = done[0].tasks.map(({ id }) => id);
      expect(resolveLinks(done).length).toBe(resolveLinks(groups).length);
      expect(pushDependents(done, ids, { calendar })).toEqual([]);
    }
  });
});

test("ten thousand linked tasks are planned quickly", () => {
  const groups = plan(
    ...Array.from(
      { length: 10_000 },
      (_, i): [string, number, number, ...string[]] => [
        `t${i}`,
        1,
        1,
        ...(i ? [`t${i - 1}`] : []),
      ],
    ),
  );
  const started = performance.now();
  expect(pushDependents(groups, "t0")).toHaveLength(9_999);
  expect(performance.now() - started).toBeLessThan(2_000);
});

test("deadlines are placed at the end of their day", () => {
  const [group] = plan(["a", 5, 9]);
  group.tasks[0].deadline = october(7);
  const scale = createTimeScale({
    viewMode: ViewMode.DAY,
    start: october(1),
    end: october(31),
    unitWidth: 10,
  });
  expect(layoutGroup(group, { scale }).boxes[0].deadline).toEqual({
    x: 70,
    isLate: true,
  });
});
