import React, { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { de } from "date-fns/locale";
import {
  GanttChart,
  ViewMode,
  type GanttChartProps,
  type GanttChartRef,
  type TaskGroup,
} from "../../src";
import { germanTexts } from "../../src/locales";
import { mockGeometry } from "./geometry";

// 5 October 2026 is a Monday.
const october = (day: number) => new Date(2026, 9, day);
const plan = (): TaskGroup[] => [
  {
    id: "one",
    name: "One",
    tasks: [
      {
        id: "a",
        name: "Alpha",
        startDate: october(5),
        endDate: october(8),
        percent: 50,
      },
      {
        id: "b",
        name: "Beta",
        startDate: october(12),
        endDate: october(13),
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
        startDate: october(6),
        endDate: october(7),
      },
    ],
  },
];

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
  currentDate: october(14),
  focusMode: false,
};
const bar = (id: string) => screen.getByTestId(`task-${id}`);
const pointer = (x: number, y = 10) => ({
  clientX: x,
  clientY: y,
  pointerId: 1,
  button: 0,
});
/** Drags a bar by whole days and leaves the button pressed. */
const pick = (id: string, days: number) => {
  fireEvent.pointerDown(bar(id), pointer(500));
  fireEvent.pointerMove(window, pointer(500 + days * 50));
};
const drop = (id: string, days: number) => {
  pick(id, days);
  fireEvent.pointerUp(window, pointer(500 + days * 50));
};
const dates = (call: unknown[]) => {
  const task = call[1] as { startDate: Date; endDate: Date };
  return [task.startDate, task.endDate];
};
const key = (id: string, name: string, more = {}) =>
  fireEvent.keyDown(bar(id), { key: name, ...more });
const announcement = () =>
  document.querySelector('[aria-live="polite"]')!.textContent;
const names = (group: string) =>
  [
    ...screen
      .getByTestId(`task-row-${group}`)
      .querySelectorAll<HTMLElement>("[data-task-id]"),
  ].map((element) => element.dataset.taskId);

describe("calendar", () => {
  test("a dragged task keeps its working days and skips free ones", () => {
    const onTaskUpdate = vi.fn();
    render(<GanttChart {...base} calendar={{}} onTaskUpdate={onTaskUpdate} />);
    // Thursday 8 to Tuesday 13 October are four working days.
    drop("a", 3);
    expect(dates(onTaskUpdate.mock.calls[0])).toEqual([
      october(8),
      october(13),
    ]);
  });

  test("the keyboard steps over the weekend", () => {
    const onTaskUpdate = vi.fn();
    render(<GanttChart {...base} calendar={{}} onTaskUpdate={onTaskUpdate} />);
    key("b", "ArrowLeft");
    expect(dates(onTaskUpdate.mock.calls[0])).toEqual([
      october(9),
      october(12),
    ]);
  });

  test("linked tasks are pushed to a working day", () => {
    const onTaskUpdate = vi.fn();
    render(
      <GanttChart
        {...base}
        calendar={{ holidays: ["2026-10-13"] }}
        autoSchedule="push"
        onTaskUpdate={onTaskUpdate}
      />,
    );
    key("a", "ArrowRight");
    key("a", "ArrowRight");
    // Alpha now ends on Monday 12, and the 13th is a holiday. That leaves
    // Beta with a single working day.
    expect(onTaskUpdate).toHaveBeenLastCalledWith(
      "one",
      expect.objectContaining({
        id: "b",
        startDate: october(14),
        endDate: october(14),
      }),
    );
  });

  test("lengths count working days, and holidays are shaded and named", () => {
    const { container } = render(
      <GanttChart
        {...base}
        calendar={{ holidays: [{ date: "2026-10-07", name: "Company day" }] }}
        layout="tree"
        columns={["duration"]}
      />,
    );
    // Monday to Thursday without the Wednesday.
    expect(screen.getAllByText("3 days").length).toBeGreaterThan(0);
    const free = [
      ...container.querySelectorAll<HTMLElement>(".rmg-weekend"),
    ].map(({ style }) => parseInt(style.left) / 50 + 1);
    expect(free.slice(0, 5)).toEqual([3, 4, 7, 10, 11]);
    expect(screen.getByTitle(/Company day/)).toBeInTheDocument();
  });
});

describe("limits and rules", () => {
  test("tasks stay between minDate and maxDate", () => {
    const onTaskUpdate = vi.fn();
    const { container } = render(
      <GanttChart
        {...base}
        minDate="2026-10-04"
        maxDate="2026-10-15"
        onTaskUpdate={onTaskUpdate}
      />,
    );
    expect(container.querySelectorAll(".rmg-outside")).toHaveLength(2);
    drop("a", -3);
    expect(dates(onTaskUpdate.mock.calls[0])).toEqual([october(4), october(7)]);
    drop("b", 6);
    expect(dates(onTaskUpdate.mock.calls[1])).toEqual([
      october(14),
      october(15),
    ]);
    key("b", "ArrowRight");
    expect(onTaskUpdate).toHaveBeenCalledTimes(2);
  });

  test("a change is refused when it would push another task too far", () => {
    const onTaskUpdate = vi.fn();
    const tasks = plan();
    tasks[0].tasks[1].maxDate = october(14);
    const { container } = render(
      <GanttChart
        {...base}
        tasks={tasks}
        autoSchedule="push"
        onTaskUpdate={onTaskUpdate}
      />,
    );
    pick("a", 6);
    expect(screen.getByText("Beta would leave its allowed time")).toBeVisible();
    expect(container.querySelector(".rmg-is-refused")).not.toBeNull();
    fireEvent.pointerUp(window, pointer(800));
    expect(onTaskUpdate).not.toHaveBeenCalled();
    expect(announcement()).toBe("Beta would leave its allowed time");
    drop("a", 4);
    expect(onTaskUpdate).toHaveBeenCalledTimes(2);
  });

  test("a deadline is marked, and red once it is missed", () => {
    const tasks = plan();
    tasks[0].tasks[0].deadline = october(8);
    const { container } = render(<GanttChart {...base} tasks={tasks} />);
    const marker = () => container.querySelector(".rmg-deadline")!;
    expect(marker()).not.toHaveAttribute("data-late");
    key("a", "ArrowRight");
    expect(marker()).toHaveAttribute("data-late", "true");
    expect(bar("a")).toHaveAccessibleName(/after its deadline/);
  });

  test("validateChange sees the result and can refuse it with a reason", () => {
    const onTaskUpdate = vi.fn();
    const validateChange = vi.fn<
      NonNullable<GanttChartProps["validateChange"]>
    >(({ task }) => task.startDate < october(7) || "The room is taken");
    render(
      <GanttChart
        {...base}
        onTaskUpdate={onTaskUpdate}
        validateChange={validateChange}
      />,
    );
    drop("a", 1);
    expect(onTaskUpdate).toHaveBeenCalledTimes(1);
    pick("a", 1);
    expect(screen.getByText("The room is taken")).toBeVisible();
    fireEvent.pointerUp(window, pointer(550));
    key("a", "ArrowRight");
    expect(onTaskUpdate).toHaveBeenCalledTimes(1);
    expect(announcement()).toBe("The room is taken");
    const change = validateChange.mock.lastCall![0];
    expect(change).toMatchObject({ type: "move", groupId: "one", others: [] });
    expect(change.previous.startDate).toEqual(october(6));
    expect(change.tasks[0].tasks[0]).toBe(change.task);
  });

  test("canEditTask decides for every task", () => {
    const onTaskUpdate = vi.fn();
    render(
      <GanttChart
        {...base}
        canEditTask={(task, _group, action) =>
          task.id !== "a" || action === "resize"
        }
        onTaskUpdate={onTaskUpdate}
      />,
    );
    drop("a", 1);
    key("a", "ArrowRight");
    expect(onTaskUpdate).not.toHaveBeenCalled();
    key("a", "ArrowRight", { shiftKey: true });
    expect(onTaskUpdate).toHaveBeenCalledTimes(1);
    drop("c", 1);
    expect(onTaskUpdate).toHaveBeenCalledTimes(2);
  });

  test("a protected task does not move along with a selection", () => {
    const onTaskUpdate = vi.fn();
    render(
      <GanttChart
        {...base}
        defaultSelectedTaskIds={["a", "c"]}
        canEditTask={(task) => task.id !== "a"}
        onTaskUpdate={onTaskUpdate}
      />,
    );
    drop("c", 1);
    expect(onTaskUpdate).toHaveBeenCalledTimes(1);
  });
});

describe("keyboard", () => {
  test("does what the pointer can do", () => {
    const onTaskUpdate = vi.fn();
    const onTaskRegroup = vi.fn();
    const onTaskCreate = vi.fn();
    render(
      <GanttChart
        {...base}
        showProgress
        allowRegroup
        onTaskUpdate={onTaskUpdate}
        onTaskRegroup={onTaskRegroup}
        onTaskCreate={onTaskCreate}
      />,
    );
    key("a", "ArrowLeft", { shiftKey: true, altKey: true });
    expect(dates(onTaskUpdate.mock.lastCall!)).toEqual([
      october(4),
      october(8),
    ]);
    // On many keyboards "+" needs Shift.
    key("a", "+", { shiftKey: true });
    expect(onTaskUpdate.mock.lastCall![1].percent).toBe(55);
    key("a", "-");
    expect(onTaskUpdate.mock.lastCall![1].percent).toBe(50);
    key("a", "n");
    expect(onTaskCreate).toHaveBeenCalledWith("one", {
      startDate: october(9),
      endDate: october(9),
    });
    key("a", "ArrowDown", { altKey: true });
    expect(onTaskRegroup.mock.lastCall!.slice(1)).toEqual(["one", "two"]);
    expect(names("two")).toContain("a");
  });

  test("keys can be changed and turned off", () => {
    const onTaskUpdate = vi.fn();
    const onTaskDelete = vi.fn();
    const props = { ...base, onTaskUpdate, onTaskDelete };
    const { rerender } = render(
      <GanttChart
        {...props}
        shortcuts={{ moveLater: ["Mod+ArrowRight", "x"], delete: false }}
      />,
    );
    key("a", "ArrowRight");
    key("a", "Delete");
    expect(onTaskUpdate).not.toHaveBeenCalled();
    expect(onTaskDelete).not.toHaveBeenCalled();
    key("a", "ArrowRight", { metaKey: true });
    key("a", "x");
    expect(onTaskUpdate).toHaveBeenCalledTimes(2);
    expect(document.querySelector('[id$="-help"]')).toHaveTextContent(
      "Mod+ArrowRight",
    );
    rerender(<GanttChart {...props} shortcuts={false} />);
    key("a", "ArrowLeft");
    expect(onTaskUpdate).toHaveBeenCalledTimes(2);
  });

  test("Delete removes the focused task, with Ctrl the whole selection", () => {
    const onTaskDelete = vi.fn();
    const onTasksChange = vi.fn();
    render(
      <GanttChart
        {...base}
        onTaskDelete={onTaskDelete}
        onTasksChange={onTasksChange}
      />,
    );
    key("a", "a", { ctrlKey: true });
    key("a", "Delete");
    expect(onTaskDelete).toHaveBeenCalledTimes(1);
    key("b", "Delete", { ctrlKey: true });
    expect(onTaskDelete).toHaveBeenCalledTimes(3);
    expect(onTasksChange).toHaveBeenCalledTimes(2);
    expect(document.querySelectorAll("[data-task-id]")).toHaveLength(0);
  });
});

describe("selection", () => {
  test("can be controlled", async () => {
    const onSelectionChange = vi.fn();
    const App = () => {
      const [ids, setIds] = useState(["a"]);
      return (
        <GanttChart
          {...base}
          selectedTaskIds={ids}
          onSelectionChange={(next) => {
            onSelectionChange(next);
            // Gamma cannot be selected here.
            setIds(next.filter((id) => id !== "c"));
          }}
        />
      );
    };
    render(<App />);
    expect(bar("a")).toHaveAttribute("aria-pressed", "true");
    const user = userEvent.setup();
    await user.keyboard("{Control>}");
    await user.click(bar("b"));
    await user.click(bar("c"));
    await user.keyboard("{/Control}");
    expect(onSelectionChange.mock.calls).toEqual([
      [["a", "b"]],
      [["a", "b", "c"]],
    ]);
    expect(bar("c")).toHaveAttribute("aria-pressed", "false");
  });

  test("can be limited to one task, or turned off", () => {
    const onSelectionChange = vi.fn();
    const onTaskClick = vi.fn();
    const props = { ...base, onSelectionChange, onTaskClick };
    const { rerender } = render(
      <GanttChart {...props} selectionMode="single" />,
    );
    fireEvent.click(bar("a"));
    fireEvent.click(bar("b"), { ctrlKey: true });
    expect(onSelectionChange).toHaveBeenLastCalledWith(["b"]);
    rerender(<GanttChart {...props} selectionMode="none" />);
    fireEvent.click(bar("c"));
    expect(onSelectionChange).toHaveBeenCalledTimes(2);
    expect(onTaskClick).toHaveBeenCalledTimes(3);
    expect(bar("c")).not.toHaveAttribute("aria-pressed");
  });

  test("a right click reports the task", () => {
    const onTaskContextMenu = vi.fn();
    render(<GanttChart {...base} onTaskContextMenu={onTaskContextMenu} />);
    fireEvent.contextMenu(bar("c"));
    const [event, task, group] = onTaskContextMenu.mock.calls[0];
    expect(event.type).toBe("contextmenu");
    expect([task.id, group.id]).toEqual(["c", "two"]);
  });
});

describe("names", () => {
  test("a double click or F2 opens a text field", async () => {
    const onTaskUpdate = vi.fn();
    render(<GanttChart {...base} allowRename onTaskUpdate={onTaskUpdate} />);
    const user = userEvent.setup();
    fireEvent.doubleClick(bar("a"));
    await user.keyboard("Kickoff{Enter}");
    expect(onTaskUpdate).toHaveBeenLastCalledWith(
      "one",
      expect.objectContaining({ id: "a", name: "Kickoff" }),
    );
    expect(bar("a")).toHaveFocus();
    expect(screen.queryByRole("textbox")).toBeNull();

    await user.keyboard("{F2}");
    await user.keyboard("Nothing{Escape}");
    expect(onTaskUpdate).toHaveBeenCalledTimes(1);
    expect(bar("a")).toHaveTextContent("Kickoff");
  });

  test("nothing happens without allowRename", () => {
    render(<GanttChart {...base} />);
    fireEvent.doubleClick(bar("a"));
    key("a", "F2");
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

describe("rows", () => {
  test("can be filtered and sorted without changing the data", () => {
    const onTasksChange = vi.fn();
    const props = { ...base, layout: "stacked" as const, onTasksChange };
    const { rerender } = render(
      <GanttChart
        {...props}
        sortTasks={(a, b) => b.startDate.getTime() - a.startDate.getTime()}
      />,
    );
    expect(names("one")).toEqual(["b", "a"]);
    // The order stays the same while a bar passes another one.
    pick("a", 10);
    expect(names("one")).toEqual(["b", "a"]);
    fireEvent.pointerUp(window, pointer(1000));
    expect(names("one")).toEqual(["a", "b"]);
    expect(
      onTasksChange.mock.lastCall![0][0].tasks.map((t: { id: string }) => t.id),
    ).toEqual(["a", "b"]);

    rerender(
      <GanttChart
        {...props}
        filterTask={(task) => task.name === "Beta"}
        hideEmptyGroups
      />,
    );
    expect(names("one")).toEqual(["b"]);
    expect(screen.queryByTestId("task-row-two")).toBeNull();
    key("b", "ArrowRight");
    expect(onTasksChange.mock.lastCall![0][1].tasks).toHaveLength(1);

    rerender(
      <GanttChart {...props} filterTask={() => false} hideEmptyGroups />,
    );
    expect(screen.getByText("No task matches the filter")).toBeVisible();
  });

  test("the list can be resized with pointer and keyboard", () => {
    const onTaskListWidthChange = vi.fn();
    render(
      <GanttChart
        {...base}
        allowListResize
        onTaskListWidthChange={onTaskListWidthChange}
      />,
    );
    const edge = screen.getByRole("separator", { name: "Width of the list" });
    fireEvent.keyDown(edge, { key: "ArrowRight" });
    expect(onTaskListWidthChange).toHaveBeenLastCalledWith(216);
    fireEvent.pointerDown(edge, pointer(200));
    fireEvent.pointerMove(window, pointer(300));
    fireEvent.pointerUp(window, pointer(300));
    expect(onTaskListWidthChange).toHaveBeenLastCalledWith(300);
    fireEvent.pointerMove(window, pointer(400));
    expect(onTaskListWidthChange).toHaveBeenCalledTimes(2);
    expect(
      screen
        .getByTestId("gantt-chart")
        .style.getPropertyValue("--rmg-task-list-width"),
    ).toBe("300px");
  });

  test("group names can be replaced", () => {
    render(
      <GanttChart
        {...base}
        renderGroup={({ group }) => <b>{group.name} team</b>}
      />,
    );
    expect(screen.getByText("One team")).toBeVisible();
  });
});

describe("words, dates and lines", () => {
  test("a translation covers everything that is shown and read out", () => {
    const { container } = render(
      <GanttChart
        {...base}
        locale={de}
        texts={germanTexts}
        toolbar={["title", "today", "navigation", "zoom", "fit", "viewModes"]}
        layout="tree"
        columns={["start", "end", "duration", "progress", "predecessors"]}
        showDependencyLinks
        allowDependencyEdit
        allowRename
      />,
    );
    fireEvent.mouseEnter(bar("a"));
    const words = [
      container.textContent,
      ...[...container.querySelectorAll("[aria-label], [title]")].flatMap(
        (element) => [
          element.getAttribute("aria-label"),
          element.getAttribute("title"),
        ],
      ),
    ].join(" ");
    expect(words).not.toMatch(
      /\b(Start |End|Duration|Progress|After|Today|Month|Week|Earlier|Later|Zoom in|Drag|Link|Press|Resources|Project|days|tasks?|complete|Collapse|move)\b/,
    );
  });

  test("single words and formats can be replaced", () => {
    render(
      <GanttChart
        {...base}
        texts={{ resources: "Crew", viewModes: { day: "Daily" } }}
        dateFormats={{
          date: "dd.MM.yyyy",
          columns: { day: (date) => `#${date.getDate()}` },
          bands: { day: "MM/yy" },
        }}
      />,
    );
    expect(screen.getByText("Crew")).toBeVisible();
    expect(screen.getByRole("button", { name: "Daily" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Week" })).toBeVisible();
    expect(screen.getByText("#14")).toBeVisible();
    expect(screen.getByText("10/26")).toBeVisible();
    fireEvent.mouseEnter(bar("a"));
    expect(screen.getByText("05.10.2026")).toBeVisible();
  });

  test("links take a shape and a colour, columns show slack and deadline", () => {
    const tasks = plan();
    tasks[0].tasks[0].deadline = october(9);
    const { container } = render(
      <GanttChart
        {...base}
        tasks={tasks}
        showDependencyLinks
        linkShape="square"
        getLinkColor={({ from }) => (from === "a" ? "teal" : undefined)}
        layout="tree"
        columns={["slack", "deadline"]}
      />,
    );
    const line = container.querySelector<SVGPathElement>("path[marker-end]")!;
    expect(line.getAttribute("d")).not.toContain("Q");
    expect(line.style.stroke).toBe("teal");
    expect(screen.getByText("9 Oct")).toBeVisible();
    expect(screen.getAllByText("0 days").length).toBeGreaterThan(0);
  });

  test("tuning changes the numbers behind the chart", () => {
    const ref = React.createRef<GanttChartRef>();
    const { container } = render(
      <GanttChart
        {...base}
        ref={ref}
        tuning={{ zoomStep: 2, maxUnitWidth: 80 }}
      />,
    );
    const unit = () =>
      container
        .querySelector<HTMLElement>(".rmg-gantt-chart")!
        .style.getPropertyValue("--gantt-unit-width");
    act(() => ref.current!.zoomOut());
    expect(unit()).toBe("25px");
    act(() => ref.current!.zoomIn());
    act(() => ref.current!.zoomIn());
    expect(unit()).toBe("80px");
  });

  test("arrange puts linked tasks right after each other", () => {
    const ref = React.createRef<GanttChartRef>();
    const onTasksChange = vi.fn();
    render(<GanttChart {...base} ref={ref} onTasksChange={onTasksChange} />);
    act(() => ref.current!.arrange());
    expect(onTasksChange).not.toHaveBeenCalled();
    act(() => ref.current!.arrange("earliest"));
    expect(onTasksChange.mock.calls[0][0][0].tasks[1].startDate).toEqual(
      october(9),
    );
  });
});
