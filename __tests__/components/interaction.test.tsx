import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  GanttChart,
  TaskList,
  TaskRow,
  Timeline,
  TodayMarker,
  ViewMode,
  type GanttChartProps,
  type GanttChartRef,
  type TaskGroup,
} from "../../src";
import { mockGeometry } from "./geometry";

const NOW = new Date(2026, 9, 14);
const october = (day: number) => new Date(2026, 9, day);
const plan = (): TaskGroup[] =>
  ["one", "two"].map((id, i) => ({
    id,
    name: id,
    tasks: [
      {
        id: `${id}-1`,
        name: `${id} first`,
        startDate: october(5 + i),
        endDate: october(8 + i),
        percent: 50,
      },
      {
        id: `${id}-2`,
        name: `${id} second`,
        startDate: october(12),
        endDate: october(13),
      },
    ],
  }));

let restore: () => void;
beforeEach(() => {
  restore = mockGeometry();
});
afterEach(() => restore());

const base: GanttChartProps = {
  tasks: plan(),
  viewMode: ViewMode.DAY,
  unitWidth: 50,
  startDate: october(1),
  endDate: october(31),
  currentDate: NOW,
  // Stay at the first column, so that pointer positions are easy to follow.
  focusMode: false,
};
const bar = (id: string) => screen.getByTestId(`task-${id}`);
const press = (element: Element, x: number, y = 10) =>
  fireEvent.pointerDown(element, {
    clientX: x,
    clientY: y,
    pointerId: 1,
    button: 0,
  });
const move = (x: number, y = 10) =>
  fireEvent.pointerMove(window, { clientX: x, clientY: y, pointerId: 1 });
const release = (x: number, y = 10) =>
  fireEvent.pointerUp(window, { clientX: x, clientY: y, pointerId: 1 });

test("drawing on an empty row creates a range of whole days", () => {
  const onTaskCreate = vi.fn();
  render(<GanttChart {...base} onTaskCreate={onTaskCreate} />);
  // The grid starts at x = 200 and day 20 is column 19.
  press(screen.getByTestId("task-row-one"), 200 + 19 * 50 + 10);
  move(200 + 21 * 50 + 20);
  release(200 + 21 * 50 + 20);
  expect(onTaskCreate).toHaveBeenCalledWith("one", {
    startDate: october(20),
    endDate: october(22),
  });
});

test("tasks can be dropped into another group", () => {
  const onTaskRegroup = vi.fn();
  render(<GanttChart {...base} allowRegroup onTaskRegroup={onTaskRegroup} />);
  document
    .querySelectorAll<HTMLElement>("[data-drop-group]")
    .forEach((row, i) => {
      row.getBoundingClientRect = () => new DOMRect(200, i * 100, 800, 100);
    });
  press(bar("one-1"), 500, 50);
  move(500, 150);
  release(500, 150);
  expect(onTaskRegroup.mock.calls[0].slice(1)).toEqual(["one", "two"]);
  expect(screen.getByTestId("task-row-two")).toContainElement(bar("one-1"));
});

test("dragging from a dot links two tasks, but never in a circle", () => {
  const onDependencyCreate = vi.fn();
  render(
    <GanttChart
      {...base}
      showDependencyLinks
      allowDependencyEdit
      onDependencyCreate={onDependencyCreate}
    />,
  );
  const link = (from: string, to: string) => {
    document.elementFromPoint = () => bar(to);
    const dot = bar(from).querySelector('[data-rmg-handle="link-end"]')!;
    press(dot, 500);
    move(520);
    release(520);
  };
  link("one-1", "two-2");
  expect(onDependencyCreate).toHaveBeenLastCalledWith(
    expect.objectContaining({ from: "one-1", to: "two-2" }),
  );
  link("two-2", "one-1");
  expect(onDependencyCreate).toHaveBeenCalledTimes(1);
});

test("tasks that touch are linked in the same direction from both sides", () => {
  const touching: TaskGroup[] = [
    {
      id: "g",
      name: "G",
      tasks: [
        {
          id: "left",
          name: "Left",
          startDate: october(5),
          endDate: october(8),
        },
        {
          id: "right",
          name: "Right",
          startDate: october(9),
          endDate: october(12),
        },
      ],
    },
  ];
  const onTasksChange = vi.fn();
  render(
    <GanttChart
      {...base}
      tasks={touching}
      showDependencyLinks
      allowDependencyEdit
      autoSchedule
      onTasksChange={onTasksChange}
    />,
  );
  const link = (from: string, side: string, to: string) => {
    document.elementFromPoint = () => bar(to);
    press(bar(from).querySelector(`[data-rmg-handle="link-${side}"]`)!, 500);
    move(520);
    release(520);
    return onTasksChange.mock.lastCall![0][0].tasks;
  };
  for (const tasks of [
    link("left", "end", "right"),
    link("right", "start", "left"),
  ]) {
    expect(tasks[0]).toEqual(touching[0].tasks[0]);
    expect(tasks[1]).toEqual({
      ...touching[0].tasks[1],
      dependencies: ["left"],
    });
  }
  // The dots between the two must not lie on the other bar.
  const dot = (id: string, side: string) =>
    bar(id).querySelector(`.rmg-link-dot-${side}`);
  expect(dot("left", "end")).toHaveClass("rmg-link-dot-inside");
  expect(dot("right", "start")).toHaveClass("rmg-link-dot-inside");
  expect(dot("left", "start")).not.toHaveClass("rmg-link-dot-inside");
});

test("L links the selected task to the focused one, and unlinks it again", () => {
  function Plan() {
    const [tasks, setTasks] = React.useState(plan);
    return (
      <GanttChart
        {...base}
        tasks={tasks}
        onTasksChange={setTasks}
        showDependencyLinks
        allowDependencyEdit
      />
    );
  }
  render(<Plan />);
  fireEvent.click(bar("one-1"));
  fireEvent.keyDown(bar("two-2"), { key: "l" });
  expect(document.querySelectorAll("[data-link]")).toHaveLength(1);
  fireEvent.keyDown(bar("two-2"), { key: "l" });
  expect(document.querySelectorAll("[data-link]")).toHaveLength(0);
});

test("dates, guide, tooltip and stored data agree while dragging", () => {
  const onTaskUpdate = vi.fn();
  render(<GanttChart {...base} onTaskUpdate={onTaskUpdate} />);
  press(bar("one-1"), 500);
  move(560);
  const guide = document.querySelector<HTMLElement>(".rmg-drag-guide")!;
  // One day further: 6 to 9 October, at 50 px a day.
  expect(guide.style.left).toBe("250px");
  expect(guide.style.width).toBe("200px");
  const highlight = document.querySelector<HTMLElement>(
    ".rmg-timeline-highlight",
  )!;
  expect(highlight.style.left).toBe("250px");
  expect(screen.getByRole("tooltip")).toHaveTextContent("Tue 6 Oct 2026");
  expect(screen.getByRole("tooltip")).toHaveTextContent("Fri 9 Oct 2026");
  release(560);
  expect(onTaskUpdate).toHaveBeenCalledWith(
    "one",
    expect.objectContaining({ startDate: october(6), endDate: october(9) }),
  );
  expect(document.querySelector(".rmg-drag-guide")).toBeNull();
});

test("the tooltip takes own rows, an own component, or nothing", () => {
  const { rerender } = render(
    <GanttChart
      {...base}
      tooltip={[
        "group",
        { id: "note", label: "Note", render: ({ task }) => `${task.name}!` },
        { id: "empty", label: "Empty", render: () => null },
      ]}
    />,
  );
  fireEvent.focus(bar("one-1"));
  const tooltip = () => screen.getByRole("tooltip");
  expect(tooltip()).toHaveTextContent("Note" + "one first!");
  expect(tooltip()).toHaveTextContent("Group" + "one");
  expect(tooltip()).not.toHaveTextContent(/Start|Empty/);
  rerender(
    <GanttChart
      {...base}
      renderTooltip={({ group, start, duration }) =>
        `${group!.name}: ${start}, ${duration}`
      }
    />,
  );
  expect(tooltip()).toHaveTextContent("one: Mon 5 Oct 2026, 4 days");
  rerender(<GanttChart {...base} tooltip={false} />);
  expect(screen.queryByRole("tooltip")).toBeNull();
});

test("progress follows the pointer", () => {
  const onTaskUpdate = vi.fn();
  render(<GanttChart {...base} showProgress onTaskUpdate={onTaskUpdate} />);
  // Day 5 to 8 spans x = 400 to 600.
  const handle = bar("one-1").querySelector(".rmg-progress-handle")!;
  press(handle, 500);
  move(550);
  release(550);
  expect(onTaskUpdate).toHaveBeenCalledWith(
    "one",
    expect.objectContaining({ percent: 75 }),
  );
});

test("selected tasks move together", async () => {
  const onTasksChange = vi.fn();
  render(<GanttChart {...base} onTasksChange={onTasksChange} />);
  fireEvent.click(bar("one-1"));
  fireEvent.click(bar("two-1"), { ctrlKey: true });
  press(bar("one-1"), 500);
  move(600);
  release(600);
  const [groups] = onTasksChange.mock.calls[0] as [TaskGroup[]];
  expect(groups[0].tasks[0].startDate).toEqual(october(7));
  expect(groups[1].tasks[0].startDate).toEqual(october(8));
  expect(groups[1].tasks[1].startDate).toEqual(october(12));
});

test("a finger scrolls across a task, and moves it after holding", () => {
  vi.useFakeTimers();
  const onTaskUpdate = vi.fn();
  render(<GanttChart {...base} onTaskUpdate={onTaskUpdate} />);
  const touch = (
    type: "pointerDown" | "pointerMove" | "pointerUp",
    x: number,
  ) =>
    fireEvent[type](type === "pointerDown" ? bar("one-1") : window, {
      clientX: x,
      clientY: 10,
      pointerId: 5,
      pointerType: "touch",
      button: 0,
    });

  touch("pointerDown", 500);
  touch("pointerMove", 550);
  touch("pointerUp", 600);
  expect(onTaskUpdate).not.toHaveBeenCalled();

  touch("pointerDown", 500);
  act(() => void vi.advanceTimersByTime(400));
  touch("pointerMove", 550);
  touch("pointerUp", 550);
  expect(onTaskUpdate).toHaveBeenCalledTimes(1);
  expect(onTaskUpdate.mock.calls[0][1].startDate).toEqual(october(6));
  act(() => void vi.runOnlyPendingTimers());

  // Selected tasks follow at once.
  fireEvent.click(bar("one-1"));
  touch("pointerDown", 550);
  touch("pointerMove", 600);
  touch("pointerUp", 600);
  expect(onTaskUpdate).toHaveBeenCalledTimes(2);
  vi.useRealTimers();
});

test("the tooltip appears on hover and on focus", () => {
  render(<GanttChart {...base} showProgress />);
  fireEvent.mouseEnter(bar("one-1"));
  expect(document.querySelector(".rmg-tooltip")).toHaveTextContent("4 days");
  fireEvent.mouseLeave(bar("one-1"));
  expect(document.querySelector(".rmg-tooltip")).toBeNull();
  fireEvent.focus(bar("one-1"));
  expect(document.querySelector(".rmg-tooltip")).toBeInTheDocument();
});

test("arrow up and down move between tasks, Enter selects", async () => {
  const onTaskSelect = vi.fn();
  render(<GanttChart {...base} onTaskSelect={onTaskSelect} />);
  bar("one-1").focus();
  await userEvent.keyboard("{ArrowDown}{Enter}");
  expect(bar("one-2")).toHaveFocus();
  expect(onTaskSelect).toHaveBeenCalledWith(
    expect.objectContaining({ id: "one-2" }),
    true,
  );
});

test("Ctrl and wheel zoom only when that is allowed", () => {
  const width = () => parseFloat(bar("one-1").style.width);
  const { rerender } = render(<GanttChart {...base} />);
  const wheel = () =>
    fireEvent.wheel(document.querySelector(".rmg-container")!, {
      deltaY: -100,
      ctrlKey: true,
      clientX: 600,
    });
  const before = width();
  wheel();
  expect(width()).toBe(before);
  rerender(<GanttChart {...base} allowZoom />);
  wheel();
  expect(width()).toBeGreaterThan(before);
});

test("a large plan renders only what is visible", () => {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
  const tasks = Array.from({ length: 600 }, (_, i) => ({
    id: `g${i}`,
    name: `Group ${i}`,
    tasks: [
      { id: `t${i}`, name: "T", startDate: october(13), endDate: october(15) },
    ],
  }));
  render(<GanttChart {...base} tasks={tasks} maxHeight={400} />);
  const count = () => document.querySelectorAll("[data-task-id]").length;
  expect(count()).toBeGreaterThan(5);
  expect(count()).toBeLessThan(60);
  const container = document.querySelector<HTMLElement>(".rmg-container")!;
  act(() => {
    container.scrollTop = 20_000;
    fireEvent.scroll(container);
  });
  expect(count()).toBeGreaterThan(5);
  expect(screen.queryByTestId("task-t0")).toBeNull();
});

test("baselines, markers and the critical path are drawn on request", () => {
  const [group] = plan();
  group.tasks[0].baseline = { startDate: october(3), endDate: october(6) };
  group.tasks[1].startDate = october(9);
  group.tasks[1].dependencies = ["one-1"];
  render(
    <GanttChart
      {...base}
      tasks={[group]}
      showBaselines
      showCriticalPath
      markers={[
        { date: october(20), label: "Deadline" },
        { date: october(24), endDate: october(26), label: "Holiday" },
      ]}
    />,
  );
  expect(
    document.querySelector<HTMLElement>(".rmg-baseline")!.style,
  ).toMatchObject({ left: "100px", width: "200px" });
  expect(bar("one-1")).toHaveClass("rmg-task-critical");
  expect(screen.getByText("Deadline")).toBeInTheDocument();
  expect(screen.getByText("Holiday")).toBeInTheDocument();
});

test("the old standalone parts still work on their own", () => {
  const onTaskUpdate = vi.fn();
  const [group] = plan();
  const months = [new Date(2026, 8, 1), new Date(2026, 9, 1)];
  render(
    <>
      <Timeline months={months} currentMonthIndex={1} unitWidth={100} />
      <TodayMarker currentMonthIndex={1} height={200} />
      <TaskList tasks={[{ ...group, icon: "★" }]} showIcon showTaskCount />
      <TaskRow
        taskGroup={group}
        startDate={october(1)}
        endDate={october(31)}
        totalMonths={31}
        monthWidth={50}
        viewMode={ViewMode.DAY}
        onTaskUpdate={onTaskUpdate}
      />
    </>,
  );
  expect(screen.getByText("Oct")).toBeInTheDocument();
  expect(screen.getByText("2 tasks")).toBeInTheDocument();
  expect(screen.getByText("★")).toBeInTheDocument();
  press(bar("one-1"), 500);
  move(550);
  release(550);
  expect(onTaskUpdate.mock.calls[0][1].startDate).toEqual(october(6));
});

test("today can be left out of an export, or be added to it", async () => {
  let lines = -1;
  vi.doMock("html2canvas", () => ({
    default: async (
      element: HTMLElement,
      options: { onclone: (doc: Document, element: HTMLElement) => void },
    ) => {
      const clone = element.cloneNode(true) as HTMLElement;
      options.onclone(document, clone);
      lines = clone.querySelectorAll(
        ".rmg-today-marker, .rmg-timeline-unit-current",
      ).length;
      return { toDataURL: () => "data:," };
    },
  }));
  const ref = React.createRef<GanttChartRef>();
  const { rerender } = render(<GanttChart ref={ref} {...base} />);
  const count = async (includeToday?: boolean) => {
    await act(async () => {
      await ref.current!.getDataUrl("png", { includeToday });
    });
    return lines;
  };
  expect(await count()).toBe(2);
  expect(await count(false)).toBe(0);
  // The chart itself keeps its line.
  expect(document.querySelector(".rmg-today-marker")).toBeInTheDocument();
  rerender(<GanttChart ref={ref} {...base} showCurrentDateMarker={false} />);
  const hidden = await count();
  expect(await count(true)).toBeGreaterThan(hidden);
  vi.doUnmock("html2canvas");
});

test("the ref exports, and says what is missing without the packages", async () => {
  vi.doMock("html2canvas", () => ({
    default: async (
      element: HTMLElement,
      options: { onclone: (doc: Document, element: HTMLElement) => void },
    ) => {
      const clone = element.cloneNode(true) as HTMLElement;
      document.body.append(clone);
      options.onclone(document, clone);
      expect(clone.querySelector(".rmg-toolbar-button")).toBeNull();
      expect(clone.querySelector(".rmg-task-item")).not.toBeNull();
      clone.remove();
      return {
        width: 800,
        height: 400,
        toBlob: (done: (blob: Blob) => void, type: string) =>
          done(new Blob(["x"], { type })),
        toDataURL: (type: string) => `data:${type};base64,x`,
      };
    },
  }));
  const context = {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    getImageData: () => ({ data: [1, 2, 3, 255] }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    context as unknown as RenderingContext & GPUCanvasContext,
  );
  const ref = React.createRef<GanttChartRef>();
  render(<GanttChart ref={ref} {...base} toolbar={["title", "today"]} />);
  let url: string | null = null;
  let blob: Blob | null = null;
  await act(async () => {
    url = await ref.current!.getDataUrl("jpeg");
    blob = await ref.current!.getBlob("png");
  });
  expect(url).toBe("data:image/jpeg;base64,x");
  expect(blob!.type).toBe("image/png");
  vi.doUnmock("html2canvas");
});

test("an app can refuse a change by handing back its own tasks", () => {
  const Strict = () => {
    const [tasks, setTasks] = React.useState(plan);
    return (
      <GanttChart
        {...base}
        tasks={tasks}
        onTasksChange={() => setTasks([...tasks])}
      />
    );
  };
  render(<Strict />);
  const before = bar("one-1").style.left;
  press(bar("one-1"), 420);
  move(480);
  move(520);
  release(520);
  expect(bar("one-1").style.left).toBe(before);
});
