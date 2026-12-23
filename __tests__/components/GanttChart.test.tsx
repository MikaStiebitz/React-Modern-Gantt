import React from "react";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  GanttChart,
  ViewMode,
  useGanttState,
  type GanttChartProps,
  type GanttChartRef,
  type TaskGroup,
} from "../../src";
import { createTemplate, ganttTemplates } from "../../src/templates";
import { mockGeometry } from "./geometry";

const NOW = new Date(2026, 9, 14, 10);
const october = (day: number) => new Date(2026, 9, day);

const plan = (): TaskGroup[] => [
  {
    id: "one",
    name: "One",
    description: "First",
    tasks: [
      {
        id: "a",
        name: "Alpha",
        startDate: october(12),
        endDate: october(16),
        percent: 40,
      },
      {
        id: "b",
        name: "Beta",
        startDate: october(17),
        endDate: october(18),
        dependencies: ["a"],
      },
    ],
  },
  {
    id: "two",
    name: "Two",
    tasks: [
      {
        id: "c",
        name: "Gamma",
        startDate: october(13),
        endDate: october(13),
        milestone: true,
      },
    ],
  },
];

const bar = (id: string) => screen.getByTestId(`task-${id}`);
const px = (id: string, side: "left" | "width") =>
  parseFloat(bar(id).style[side]);
const scroller = () =>
  document.querySelector<HTMLElement>('[data-rmg-component="container"]')!;

let restore: () => void;
beforeEach(() => {
  restore = mockGeometry();
});
afterEach(() => restore());

function Editable(props: Partial<GanttChartProps>) {
  const gantt = useGanttState(plan);
  return (
    <>
      <button onClick={gantt.undo} disabled={!gantt.canUndo}>
        Undo
      </button>
      <button onClick={gantt.redo} disabled={!gantt.canRedo}>
        Redo
      </button>
      <output>
        {gantt.tasks
          .flatMap(({ id, tasks }) =>
            tasks.map(
              (task) =>
                `${id}/${task.id}:${task.startDate.getDate()}-${task.endDate.getDate()}`,
            ),
          )
          .join(" ")}
      </output>
      <GanttChart
        viewMode={ViewMode.DAY}
        unitWidth={50}
        currentDate={NOW}
        startDate={october(1)}
        endDate={new Date(2026, 10, 15)}
        {...gantt.chartProps}
        {...props}
      />
    </>
  );
}
const dates = () => screen.getByRole("status").textContent;

/** Presses, moves in small steps, and lets go. */
function drag(element: Element, dx: number, dy = 0) {
  const at = (x: number, y: number) => ({
    clientX: x,
    clientY: y,
    pointerId: 1,
    button: 0,
    isPrimary: true,
  });
  fireEvent.pointerDown(element, at(500, 100));
  for (let i = 1; i <= 5; i++) {
    fireEvent.pointerMove(window, at(500 + (dx * i) / 5, 100 + (dy * i) / 5));
  }
  fireEvent.pointerUp(window, at(500 + dx, 100 + dy));
}

describe("positions", () => {
  test("bars, columns and the today line share one grid", () => {
    render(<Editable />);
    expect(px("b", "left") - px("a", "left")).toBeCloseTo(250, 5);
    expect(px("a", "width")).toBeCloseTo(250, 5);
    const column = document.querySelector<HTMLElement>(
      `[data-timeunit="${october(12).toISOString()}"]`,
    )!;
    expect(parseFloat(column.style.left)).toBeCloseTo(px("a", "left"), 5);
    const today = parseFloat(screen.getByTestId("today-marker").style.left);
    expect(today - px("a", "left")).toBeCloseTo(100 + (50 * 10) / 24, 3);
  });

  test("infinite scroll keeps dates in place in both directions", () => {
    render(
      <Editable infiniteScroll startDate={undefined} endDate={undefined} />,
    );
    const onScreen = () => px("a", "left") - scroller().scrollLeft;
    for (const direction of [-1, -1, -1, 1, 1, 1, 1, -1]) {
      act(() => {
        scroller().scrollLeft += direction * 100;
      });
      const before = onScreen();
      fireEvent.scroll(scroller());
      // Only the part near the viewport is rendered.
      if (screen.queryByTestId("task-a")) {
        expect(onScreen()).toBeCloseTo(before, 5);
      }
    }
  });
});

describe("editing", () => {
  test("moves by whole days, and undo and redo work", async () => {
    render(<Editable />);
    drag(bar("a"), 104);
    expect(dates()).toContain("one/a:14-18");
    await userEvent.click(screen.getByText("Undo"));
    expect(dates()).toContain("one/a:12-16");
    await userEvent.click(screen.getByText("Redo"));
    expect(dates()).toContain("one/a:14-18");
  });

  test("resizes at both ends", () => {
    render(<Editable />);
    drag(bar("a").querySelector('[data-rmg-handle="right"]')!, -100);
    expect(dates()).toContain("one/a:12-14");
    drag(bar("a").querySelector('[data-rmg-handle="left"]')!, 50);
    expect(dates()).toContain("one/a:13-14");
  });

  test("pushes linked tasks, or leaves them alone", () => {
    const { rerender } = render(<Editable autoSchedule="push" />);
    drag(bar("a"), 100);
    expect(dates()).toContain("one/a:14-18 one/b:19-20");
    rerender(<Editable autoSchedule={false} />);
    drag(bar("a"), 100);
    expect(dates()).toContain("one/a:16-20 one/b:19-20");
  });

  test("Escape cancels and a click does not move anything", () => {
    const onTasksChange = vi.fn();
    render(<Editable onTasksChange={onTasksChange} />);
    fireEvent.pointerDown(bar("a"), { clientX: 500, pointerId: 1, button: 0 });
    fireEvent.pointerMove(window, { clientX: 700, pointerId: 1 });
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.pointerUp(window, { clientX: 700, pointerId: 1 });
    fireEvent.pointerDown(bar("a"), { clientX: 500, pointerId: 1, button: 0 });
    fireEvent.pointerUp(window, { clientX: 500, pointerId: 1 });
    expect(onTasksChange).not.toHaveBeenCalled();
  });

  test("works with the keyboard", async () => {
    const onTaskDelete = vi.fn();
    render(<Editable onTaskDelete={onTaskDelete} />);
    bar("a").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(dates()).toContain("one/a:13-17");
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    expect(dates()).toContain("one/a:13-18");
    await userEvent.keyboard("{Delete}");
    expect(onTaskDelete.mock.calls[0][0].id).toBe("a");
  });

  test("editMode and locked tasks prevent changes", () => {
    const { rerender } = render(<Editable editMode={false} />);
    drag(bar("a"), 200);
    expect(dates()).toContain("one/a:12-16");
    const locked = plan();
    locked[0].tasks[0].locked = true;
    const onTaskUpdate = vi.fn();
    rerender(<Editable tasks={locked} onTaskUpdate={onTaskUpdate} />);
    drag(bar("a"), 200);
    expect(onTaskUpdate).not.toHaveBeenCalled();
  });

  test("links can be removed only when that is allowed", async () => {
    const onDependencyDelete = vi.fn();
    const { rerender } = render(<Editable showDependencyLinks />);
    expect(document.querySelector("[data-link]")).toBeInTheDocument();
    expect(document.querySelector("[data-link-hit]")).toBeNull();
    rerender(
      <Editable
        showDependencyLinks
        allowDependencyEdit
        onDependencyDelete={onDependencyDelete}
      />,
    );
    fireEvent.click(document.querySelector("[data-link-hit]")!);
    await userEvent.click(
      screen.getByRole("button", { name: "Remove link from Alpha to Beta" }),
    );
    expect(document.querySelector("[data-link]")).toBeNull();
    expect(onDependencyDelete).toHaveBeenCalledWith(
      expect.objectContaining({ from: "a", to: "b" }),
    );
  });

  test("several changes in one go build on each other", () => {
    const { result: gantt } = renderHook(() => useGanttState(plan));
    act(() => {
      gantt.current.apply({ type: "add_group", id: "new", name: "New" });
      const [result] = gantt.current.apply({
        type: "add_task",
        groupId: "new",
        name: "Task",
        startDate: "2026-10-20",
      });
      expect(result).toMatchObject({ ok: true, id: "task" });
    });
    expect(gantt.current.tasks[2].tasks).toHaveLength(1);
  });
});

describe("arrangement", () => {
  const chart = () => screen.getByTestId("gantt-chart");

  test("the list can move, sit in the lanes, or go away", () => {
    const { rerender } = render(<Editable taskListPosition="right" />);
    expect(document.querySelector(".rmg-task-list")).toHaveAttribute(
      "data-side",
      "right",
    );
    rerender(<Editable taskListPosition="inline" />);
    expect(document.querySelector(".rmg-task-list")).toBeNull();
    expect(screen.getByText("One")).toHaveClass("rmg-lane-name");
    rerender(<Editable taskListPosition="hidden" />);
    expect(screen.queryByText("One")).toBeNull();
  });

  test("the toolbar shows what it is given, in that order", async () => {
    const onViewModeChange = vi.fn();
    const { rerender } = render(
      <Editable
        title="Plan"
        toolbar={["viewModes", "title", <b key="x">Mine</b>, "zoom", "today"]}
        onViewModeChange={onViewModeChange}
      />,
    );
    const toolbar = document.querySelector('[data-rmg-component="toolbar"]')!;
    expect(toolbar.textContent).toMatch(/^Day.*YearPlanMineToday$/);
    const width = px("a", "width");
    await userEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(px("a", "width")).toBeCloseTo(width * 1.25, 3);
    await userEvent.click(screen.getByRole("button", { name: "Week" }));
    expect(onViewModeChange).toHaveBeenCalledWith(ViewMode.WEEK);
    rerender(<Editable title="Plan" toolbar={false} />);
    expect(screen.queryByText("Plan")).toBeNull();
  });

  test("columns show built-in and custom values", () => {
    render(
      <Editable
        layout="tree"
        columns={[
          "start",
          "duration",
          "progress",
          "predecessors",
          {
            id: "owner",
            header: "Owner",
            render: ({ task }) => (task ? `owner of ${task.id}` : null),
          },
        ]}
      />,
    );
    const row = document.querySelector('[data-tree-task="a"]')!;
    expect(row.textContent).toBe("Alpha12 Oct5 days40%owner of a");
    expect(
      document.querySelector(
        '[data-tree-task="b"] [data-column="predecessors"]',
      ),
    ).toHaveTextContent("a");
  });

  test("groups of the tree collapse", async () => {
    render(<Editable layout="tree" />);
    await userEvent.click(screen.getByRole("button", { name: "Collapse One" }));
    expect(screen.queryByTestId("task-a")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Expand One" }));
    expect(bar("a")).toBeInTheDocument();
  });

  test("names stay inside their bars unless told otherwise", () => {
    const { rerender } = render(<Editable unitWidth={12} />);
    expect(
      screen.getByText("Alpha", { selector: ".rmg-task-item-name" }),
    ).not.toHaveClass("rmg-task-item-name-outside");
    rerender(<Editable unitWidth={8} taskLabels="outside" />);
    expect(
      screen.getByText("Alpha", { selector: ".rmg-task-item-name" }),
    ).toHaveClass("rmg-task-item-name-outside");
    rerender(<Editable taskLabels="none" />);
    expect(document.querySelector(".rmg-task-item-name")).toBeNull();
  });

  test("today is marked in the header, with a flag on request", () => {
    const { rerender } = render(<Editable />);
    expect(
      document.querySelector(".rmg-timeline-unit-current"),
    ).toHaveTextContent("14");
    expect(document.querySelector(".rmg-today-marker-label")).toBeNull();
    rerender(<Editable todayLabel="Heute" />);
    expect(screen.getByText("Heute")).toBeInTheDocument();
  });

  test("themes and dark mode are attributes of the chart", () => {
    const { rerender } = render(<Editable theme="glass" colorMode="dark" />);
    expect(chart()).toHaveAttribute("data-rmg-theme", "glass");
    expect(chart()).toHaveClass("rmg-dark");
    rerender(<Editable theme={{ accentColor: "#ff0000" }} darkMode={false} />);
    expect(chart()).not.toHaveClass("rmg-dark");
    expect(chart().style.getPropertyValue("--rmg-accent-color")).toBe(
      "#ff0000",
    );
  });

  test.each(ganttTemplates.map(({ name }) => name))(
    "the %s template renders",
    (name) => {
      const error = vi.spyOn(console, "error");
      render(<GanttChart {...createTemplate(name, NOW)} currentDate={NOW} />);
      expect(
        document.querySelectorAll("[data-task-id]").length,
      ).toBeGreaterThan(3);
      expect(error).not.toHaveBeenCalled();
      error.mockRestore();
    },
  );
});

describe("robustness", () => {
  test("broken data does not take the chart down", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const broken = [
      null,
      { id: "x", name: "No tasks" },
      { id: "y", name: "Y", tasks: [{ id: "z", name: "Z", startDate: "?" }] },
      ...plan(),
    ] as unknown as TaskGroup[];
    render(<GanttChart tasks={broken} currentDate={NOW} />);
    expect(bar("a")).toBeInTheDocument();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test("an empty chart says so", () => {
    render(<GanttChart tasks={[]} emptyState="Nothing planned" />);
    expect(screen.getByText("Nothing planned")).toBeInTheDocument();
  });

  test("icons cannot inject scripts", () => {
    const [group] = plan();
    group.icon =
      '<svg viewBox="0 0 8 8" onload="alert(1)"><script>alert(1)</script><path d="M0 0h8" onclick="alert(1)"/><a href="javascript:alert(1)"/></svg>';
    render(<GanttChart tasks={[group]} currentDate={NOW} />);
    expect(
      document.querySelector(".rmg-task-group-icon svg path"),
    ).toBeInTheDocument();
    expect(document.querySelector("script")).toBeNull();
    expect(document.body.innerHTML).not.toMatch(/onload|onclick|javascript:/);
  });

  test("the ref scrolls and zooms", () => {
    const ref = React.createRef<GanttChartRef>();
    render(
      <GanttChart
        ref={ref}
        tasks={plan()}
        viewMode={ViewMode.DAY}
        viewModes={[ViewMode.DAY]}
        infiniteScroll
        currentDate={NOW}
      />,
    );
    act(() => ref.current!.scrollToDate(new Date(2027, 5, 1)));
    expect(
      document.querySelector(
        `[data-timeunit="${new Date(2027, 5, 1).toISOString()}"]`,
      ),
    ).toBeInTheDocument();
    act(() => ref.current!.zoomToFit());
  });
});
