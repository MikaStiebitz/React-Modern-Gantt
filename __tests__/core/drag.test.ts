import {
  createTimeScale,
  layoutGroup,
  normalizeGroups,
  shiftTaskBySteps,
} from "../../src/core";
import { ViewMode, type Task } from "../../src/types";

const task: Task = {
  id: "a",
  name: "A",
  startDate: new Date(2026, 9, 12),
  endDate: new Date(2026, 9, 16),
};
const day = { unit: "day", step: 1 } as const;

describe("shiftTaskBySteps", () => {
  test("moving there and back restores the dates", () => {
    for (const steps of [1, 17, 200, -33]) {
      const moved = shiftTaskBySteps(task, "move", steps, day);
      const back = shiftTaskBySteps(moved, "move", -steps, day);
      expect(back).toEqual(task);
    }
  });

  test("moving by months keeps the length in days", () => {
    const moved = shiftTaskBySteps(task, "move", 4, { unit: "month", step: 1 });
    expect(moved.startDate).toEqual(new Date(2027, 1, 12));
    expect(moved.endDate).toEqual(new Date(2027, 1, 16));
  });

  test("resizing never makes a task shorter than one day", () => {
    const left = shiftTaskBySteps(task, "resize-left", 99, day);
    expect(left.startDate).toEqual(task.endDate);
    expect(left.endDate).toEqual(task.endDate);
    const right = shiftTaskBySteps(task, "resize-right", -99, day);
    expect(right.startDate).toEqual(task.startDate);
    expect(right.endDate).toEqual(task.startDate);
  });
});

describe("layoutGroup", () => {
  const scale = createTimeScale({
    viewMode: ViewMode.DAY,
    start: new Date(2026, 9, 1),
    end: new Date(2026, 10, 1),
    unitWidth: 30,
  });
  const [group] = normalizeGroups([
    {
      id: "g",
      name: "G",
      tasks: [
        { id: "a", name: "A", startDate: "2026-10-01", endDate: "2026-10-03" },
        { id: "b", name: "B", startDate: "2026-10-03", endDate: "2026-10-05" },
        { id: "c", name: "C", startDate: "2026-10-04", endDate: "2026-10-04" },
      ],
    },
  ]);

  test("an end date covers its whole day", () => {
    const { boxes } = layoutGroup(group, { scale });
    expect(boxes.map(({ x, width }) => [x, width])).toEqual([
      [0, 90],
      [60, 90],
      [90, 30],
    ]);
    // A ends where C begins, so both share a row.
    expect(boxes.map(({ row }) => row)).toEqual([0, 1, 0]);
  });

  test("tree rows can be collapsed into their summary", () => {
    const open = layoutGroup(group, { scale, layout: "tree", rowHeight: 40 });
    expect(open.height).toBe(160);
    expect(open.summary).toMatchObject({ x: 0, width: 150 });
    const closed = layoutGroup(group, {
      scale,
      layout: "tree",
      rowHeight: 40,
      collapsed: true,
    });
    expect(closed).toMatchObject({ height: 40, boxes: [] });
  });

  test("lane headers and names above the bars get their space", () => {
    const plain = layoutGroup(group, { scale });
    const lane = layoutGroup(group, { scale, laneHeader: true });
    expect(lane.height).toBeGreaterThan(plain.height);
    expect(lane.boxes[0].top - plain.boxes[0].top).toBe(
      lane.height - plain.height,
    );
    const above = layoutGroup(group, { scale, labels: "above", rowHeight: 52 });
    expect(above.boxes[0].height).toBeLessThanOrEqual(14);
  });
});

describe("normalizeGroups", () => {
  test("keeps identity when nothing has to change", () => {
    const groups = [{ id: "g", name: "G", tasks: [task] }];
    expect(normalizeGroups(groups)[0]).toBe(groups[0]);
  });

  test("reads strings as local dates and skips broken tasks", () => {
    const problems: string[] = [];
    const [result] = normalizeGroups(
      [
        {
          id: "g",
          name: "G",
          tasks: [
            {
              id: "ok",
              name: "Ok",
              startDate: "2026-03-01",
              endDate: "2026-03-02",
            },
            { id: "bad", name: "Bad", startDate: "soon", endDate: "later" },
          ],
        },
      ],
      (problem) => problems.push(problem),
    );
    expect(result.tasks.map(({ id }) => id)).toEqual(["ok"]);
    expect(result.tasks[0].startDate).toEqual(new Date(2026, 2, 1));
    expect(problems).toHaveLength(1);
  });
});
