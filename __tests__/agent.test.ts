import {
  applyGanttOperations,
  describeGantt,
  ganttTools,
  parseGantt,
  serializeGantt,
  type GanttOperation,
} from "../src/agent";
import { createTemplate, ganttTemplates } from "../src/templates";

const NOW = new Date(2026, 9, 14);
const { tasks } = createTemplate("launch", NOW);

const find = (groups: typeof tasks, id: string) =>
  groups.flatMap((group) => group.tasks).find((task) => task.id === id);

describe("operations", () => {
  test("builds a plan from nothing", () => {
    const { tasks: plan, results } = applyGanttOperations(
      [],
      [
        { type: "add_group", name: "Büro Umzug" },
        {
          type: "add_task",
          groupId: "buro-umzug",
          name: "Pack boxes",
          startDate: "2026-11-02",
          endDate: "2026-11-04",
        },
        {
          type: "add_task",
          groupId: "buro-umzug",
          name: "Move",
          startDate: "2026-11-03",
        },
        { type: "link_tasks", from: "pack-boxes", to: "move" },
      ],
      { autoSchedule: true },
    );
    expect(results.every(({ ok }) => ok)).toBe(true);
    expect(find(plan, "move")?.startDate).toEqual(new Date(2026, 10, 5));
  });

  test("does not change the input", () => {
    const before = JSON.stringify(tasks);
    applyGanttOperations(tasks, [
      { type: "move_task", taskId: "build", days: 3 },
      { type: "remove_group", groupId: "marketing" },
    ]);
    expect(JSON.stringify(tasks)).toBe(before);
  });

  test("moves, regroups, updates, removes and unlinks", () => {
    const { tasks: plan, results } = applyGanttOperations(tasks, [
      { type: "move_task", taskId: "press", days: 2, groupId: "product" },
      { type: "move_task", taskId: "site", startDate: "2026-12-01" },
      { type: "update_task", taskId: "build", percent: 80 },
      { type: "update_group", groupId: "product", name: "Core" },
      { type: "unlink_tasks", from: "build", to: "beta-test" },
      { type: "remove_task", taskId: "story" },
      { type: "remove_group", groupId: "go-live" },
    ]);
    expect(results.map(({ error }) => error).filter(Boolean)).toEqual([]);
    expect(plan.map(({ name }) => name)).toEqual(["Core", "Marketing"]);
    expect(plan[0].tasks.map(({ id }) => id)).toContain("press");
    expect(find(plan, "site")?.startDate).toEqual(new Date(2026, 11, 1));
    expect(find(plan, "build")?.percent).toBe(80);
    expect(find(plan, "beta-test")?.dependencies).toEqual([]);
    // Links to removed tasks go, too.
    expect(find(plan, "site")?.dependencies).toEqual([]);
  });

  test.each<[GanttOperation, RegExp]>([
    [{ type: "remove_task", taskId: "nope" }, /no task "nope".*Known ids/],
    [{ type: "add_group", name: " " }, /"name" must be/],
    [
      { type: "move_task", taskId: "build", startDate: "soon" },
      /must be a date/,
    ],
    [{ type: "update_task", taskId: "build", percent: 140 }, /0 to 100/],
    [{ type: "link_tasks", from: "launch", to: "scope" }, /./],
    [{ type: "link_tasks", from: "build", to: "build" }, /./],
    [{ type: "explode" } as unknown as GanttOperation, /./],
  ])("explains what is wrong with %j", (operation, message) => {
    const { tasks: plan, results } = applyGanttOperations(tasks, [operation]);
    expect(results[0].ok).toBe(false);
    expect(results[0].error).toMatch(message);
    expect(plan).toEqual(tasks);
  });

  test("there is one tool for every operation", () => {
    expect(ganttTools.map(({ name }) => name).sort()).toEqual([
      "add_group",
      "add_task",
      "arrange_tasks",
      "link_tasks",
      "move_task",
      "remove_group",
      "remove_task",
      "unlink_tasks",
      "update_group",
      "update_task",
    ]);
  });
});

describe("calendar and limits", () => {
  const plan = () => [
    {
      id: "g",
      name: "G",
      tasks: [
        // Monday to Friday
        { id: "a", name: "A", startDate: "2026-10-05", endDate: "2026-10-09" },
        {
          id: "b",
          name: "B",
          startDate: "2026-10-26",
          endDate: "2026-10-27",
          dependencies: ["a"],
          maxDate: "2026-10-30",
          deadline: "2026-10-26",
        },
      ],
    },
  ];
  const task = (
    tasks: ReturnType<typeof applyGanttOperations>["tasks"],
    i: number,
  ) => serializeGantt(tasks).groups[0].tasks[i];

  test("operations count in working days", () => {
    const { tasks } = applyGanttOperations(
      plan(),
      [
        { type: "move_task", taskId: "a", days: 1 },
        { type: "arrange_tasks", mode: "earliest" },
      ],
      { calendar: { holidays: ["2026-10-13"] } },
    );
    expect(task(tasks, 0)).toMatchObject({
      startDate: "2026-10-06",
      endDate: "2026-10-12",
    });
    expect(task(tasks, 1)).toMatchObject({
      startDate: "2026-10-14",
      endDate: "2026-10-15",
      maxDate: "2026-10-30",
    });
  });

  test("limits hold, also for tasks that are pushed", () => {
    const { tasks, results } = applyGanttOperations(
      plan(),
      [
        { type: "move_task", taskId: "b", days: 4 },
        { type: "move_task", taskId: "a", days: 21 },
        { type: "move_task", taskId: "b", days: 3 },
      ],
      { autoSchedule: true },
    );
    expect(results.map(({ ok }) => ok)).toEqual([false, false, true]);
    expect(results[1].error).toContain('"b"');
    expect(task(tasks, 0).startDate).toBe("2026-10-05");
  });

  test("the description names limits and missed deadlines", () => {
    const text = describeGantt(plan(), { calendar: {} });
    expect(text).toContain("5 working days");
    expect(text).toContain("has to end by 2026-10-30");
    expect(text).toContain("deadline 2026-10-26 (missed)");
  });
});

describe("text and JSON", () => {
  test.each(ganttTemplates.map(({ name }) => name))(
    "the %s template survives a round trip through JSON",
    (name) => {
      const plan = createTemplate(name, NOW).tasks;
      const text =
        "Here:\n```json\n" + JSON.stringify(serializeGantt(plan)) + "\n```";
      const result = parseGantt(text);
      expect(result.problems).toEqual([]);
      expect(serializeGantt(result.tasks)).toEqual(serializeGantt(plan));
    },
  );

  test("problems are reported, not thrown", () => {
    expect(parseGantt("{oops").problems).toHaveLength(1);
    expect(parseGantt({ nothing: 1 }).problems).toHaveLength(1);
    const task = {
      id: "a",
      name: "A",
      startDate: "2026-01-01",
      endDate: "2026-01-02",
    };
    const { problems } = parseGantt([
      {
        id: "g",
        name: "G",
        tasks: [task, { ...task, dependencies: ["ghost"] }],
      },
    ]);
    expect(problems.join()).toMatch(/more than once.*ghost/);
  });

  test("the description says what the data implies", () => {
    const text = describeGantt(createTemplate("construction", NOW).tasks, {
      now: NOW,
    });
    expect(text).toContain("Today is 2026-10-14");
    expect(text).toContain("overdue");
    expect(text).toMatch(/Critical path: groundwork > foundation/);
  });
});

test("templates are fresh objects and unknown names are explained", () => {
  expect(createTemplate("sprint").tasks).not.toBe(
    createTemplate("sprint").tasks,
  );
  expect(() => createTemplate("nope" as never)).toThrow(/Available: roadmap/);
});
