import {
  computeLinkPaths,
  createTimeScale,
  createsCycle,
  findDependencyCycle,
  formatDependency,
  getCriticalPath,
  layoutGroup,
  normalizeGroups,
  parseDependency,
  pushDependents,
  resolveLinks,
} from "../../src/core";
import { ViewMode, type TaskGroup } from "../../src/types";

/** Tasks as [id, first day, last day, ...dependencies], in October 2026. */
const plan = (...tasks: [string, number, number, ...string[]][]): TaskGroup[] =>
  normalizeGroups([
    {
      id: "g",
      name: "G",
      tasks: tasks.map(([id, from, to, ...dependencies]) => ({
        id,
        name: id,
        startDate: new Date(2026, 9, from),
        endDate: new Date(2026, 9, to),
        dependencies,
      })),
    },
  ]);

const moved = (groups: TaskGroup[], id: string) =>
  Object.fromEntries(
    pushDependents(groups, id).map(({ task }) => [
      task.id,
      [task.startDate.getDate(), task.endDate.getDate()],
    ]),
  );

describe("dependency notation", () => {
  test.each(["a", "a:SS", "a:FF+2", "a:SF-1", "a:FS+0.5", "team:x"])(
    "%s survives a round trip",
    (value) => {
      expect(formatDependency(parseDependency(value, "b"))).toBe(value);
    },
  );
});

describe("pushDependents", () => {
  test("moves a whole chain, keeping lengths", () => {
    expect(
      moved(plan(["a", 1, 6], ["b", 4, 5, "a"], ["c", 6, 8, "b"]), "a"),
    ).toEqual({ b: [7, 8], c: [9, 11] });
  });

  test("leaves tasks alone that still fit", () => {
    expect(moved(plan(["a", 1, 3], ["b", 10, 12, "a"]), "a")).toEqual({});
  });

  test.each([
    ["a:SS", [5, 6]],
    ["a:SS+2", [7, 8]],
    ["a:FF", [8, 9]],
    ["a:FS+3", [13, 14]],
  ])("respects %s", (link, expected) => {
    expect(moved(plan(["a", 5, 9], ["b", 1, 2, link]), "a")).toEqual({
      b: expected,
    });
  });

  test("does nothing when tasks depend on each other", () => {
    const groups = plan(["a", 5, 9, "b"], ["b", 1, 2, "a"]);
    expect(pushDependents(groups, "a")).toEqual([]);
    expect(findDependencyCycle(groups)).toEqual(["b", "a", "b"]);
  });

  test("does not move locked tasks", () => {
    const groups = plan(["a", 5, 9], ["b", 1, 2, "a"]);
    groups[0].tasks[1].locked = true;
    expect(pushDependents(groups, "a")).toEqual([]);
  });
});

test("a link that would close a circle is recognised", () => {
  const links = resolveLinks(
    plan(["a", 1, 2], ["b", 3, 4, "a"], ["c", 5, 6, "b"]),
  );
  expect(createsCycle({ from: "c", to: "a" }, links)).toBe(true);
  expect(createsCycle({ from: "a", to: "c" }, links)).toBe(false);
});

test("the critical path leaves out tasks with slack", () => {
  const groups = plan(
    ["a", 1, 4],
    ["long", 5, 10, "a"],
    ["short", 5, 6, "a"],
    ["end", 11, 12, "long", "short"],
  );
  expect([...getCriticalPath(groups)].sort()).toEqual(["a", "end", "long"]);
});

test("a free weekend does not interrupt the critical path", () => {
  // 2 October 2026 is a Friday.
  const weekend = plan(["a", 1, 2], ["end", 5, 6, "a"]);
  expect(getCriticalPath(weekend)).toEqual(["a", "end"]);
  const freeMonday = plan(["a", 1, 2], ["end", 6, 7, "a"]);
  expect(getCriticalPath(freeMonday)).toEqual(["end"]);
});

test("a very long chain does not overflow the stack", () => {
  const tasks = Array.from({ length: 5000 }, (_, i) => ({
    id: `t${i}`,
    name: "t",
    startDate: new Date(2026, 0, 1),
    endDate: new Date(2026, 0, 1),
    dependencies: i ? [`t${i - 1}`] : [],
  }));
  expect(findDependencyCycle([{ id: "g", name: "G", tasks }])).toBeNull();
});

test("link lines start and end at their bars", () => {
  const groups = plan(
    ["a", 1, 4],
    ["next", 5, 6, "a"],
    ["far", 12, 14, "a"],
    ["back", 1, 2, "a"],
    ["ss", 2, 5, "a:SS"],
  );
  const scale = createTimeScale({
    viewMode: ViewMode.DAY,
    start: new Date(2026, 9, 1),
    end: new Date(2026, 9, 20),
    unitWidth: 40,
  });
  const layouts = groups.map((group) =>
    layoutGroup(group, { scale, layout: "stacked", rowHeight: 40 }),
  );
  const paths = computeLinkPaths(resolveLinks(groups), layouts, 40);
  expect(paths).toHaveLength(4);
  const [a, , far] = layouts[0].boxes;
  const path = paths.find(({ to }) => to === "far")!;
  expect(path.d.startsWith(`M${a.x + a.width},${a.top + a.height / 2}`)).toBe(
    true,
  );
  expect(path.d.endsWith(`L${far.x},${far.top + far.height / 2}`)).toBe(true);
  paths.forEach(({ d }) => expect(d).not.toMatch(/NaN|undefined/));
});
