import { addDays, addMinutes, startOfDay, startOfWeek } from "date-fns";
import { toDate } from "../core/dates";
import { ViewMode } from "../types/enums";
import type { GanttChartProps, GanttColumn } from "../types/components";
import type { DateInput, Task, TaskGroup } from "../types/core";

/** Dark enough for white text on top, distinct from one another. */
const BLUE = "#2563eb";
const VIOLET = "#7c3aed";
const TEAL = "#0f766e";
const ROSE = "#be123c";
const AMBER = "#b45309";
const GREEN = "#15803d";
const SLATE = "#475569";

type TemplateProps = GanttChartProps & { tasks: TaskGroup[] };
type Extra = Partial<Task>;

/** Helpers that count in days from an anchor. */
function planner(anchor: Date) {
  const day = (offset: number) => addDays(anchor, offset);
  const task = (
    id: string,
    name: string,
    from: number,
    days: number,
    extra: Extra = {},
  ): Task => ({
    id,
    name,
    startDate: day(from),
    endDate: day(from + days - 1),
    ...extra,
  });
  const milestone = (
    id: string,
    name: string,
    at: number,
    extra: Extra = {},
  ): Task => ({
    id,
    name,
    startDate: day(at),
    endDate: day(at),
    milestone: true,
    ...extra,
  });
  const group = (
    id: string,
    name: string,
    description: string,
    tasks: Task[],
  ): TaskGroup => ({ id, name, description, tasks });
  return { day, task, milestone, group };
}

function roadmap(now: Date): TemplateProps {
  const { task, milestone, group } = planner(
    startOfWeek(now, { weekStartsOn: 1 }),
  );
  return {
    title: "Product roadmap",
    headerLabel: "Teams",
    theme: "soft",
    // Team names sit above their rows, so the bars get the full width.
    taskListPosition: "inline",
    toolbar: ["title", "spacer", "viewModes", "navigation"],
    viewMode: ViewMode.MONTH,
    showProgress: true,
    tasks: [
      group("platform", "Platform", "Reliability and scale", [
        task("search", "Search rewrite", -70, 98, { color: BLUE, percent: 72 }),
        task("api", "Public API", 42, 84, { color: BLUE, percent: 0 }),
        task("regions", "Second region", 0, 70, { color: BLUE, percent: 18 }),
      ]),
      group("growth", "Growth", "Activation and pricing", [
        task("onboarding", "New onboarding", -42, 63, {
          color: VIOLET,
          percent: 55,
        }),
        task("pricing", "Usage-based pricing", 28, 77, {
          color: VIOLET,
          percent: 5,
        }),
      ]),
      group("mobile", "Mobile", "iOS and Android", [
        task("offline", "Offline mode", -21, 91, { color: TEAL, percent: 34 }),
        task("widgets", "Home screen widgets", 77, 49, {
          color: TEAL,
          percent: 0,
        }),
      ]),
      group("milestones", "Milestones", "Company-wide", [
        milestone("beta", "Public beta", 28, { color: ROSE }),
        milestone("release", "Version 3", 105, { color: ROSE }),
      ]),
    ],
  };
}

function sprint(now: Date): TemplateProps {
  const { day, task, group } = planner(startOfWeek(now, { weekStartsOn: 1 }));
  return {
    title: "Sprint 24",
    headerLabel: "People",
    toolbar: ["navigation", "title", "spacer", "today", "viewModes"],
    viewMode: ViewMode.DAY,
    viewModes: [ViewMode.DAY, ViewMode.WEEK],
    showProgress: true,
    allowRegroup: true,
    startDate: day(-2),
    endDate: day(15),
    markers: [
      { id: "review", date: day(11), endDate: day(12), label: "Review" },
    ],
    tasks: [
      group("amara", "Amara", "Backend", [
        task("rate-limits", "Rate limits", 0, 3, { color: BLUE, percent: 100 }),
        task("webhooks", "Webhook retries", 3, 5, { color: BLUE, percent: 40 }),
        task("cleanup", "Remove old queue", 9, 2, { color: SLATE, percent: 0 }),
      ]),
      group("jonas", "Jonas", "Frontend", [
        task("table", "Table filters", 0, 4, { color: VIOLET, percent: 85 }),
        task("shortcuts", "Keyboard shortcuts", 4, 5, {
          color: VIOLET,
          percent: 10,
        }),
      ]),
      group("mei", "Mei", "Design", [
        task("empty", "Empty states", 1, 2, { color: TEAL, percent: 100 }),
        task("icons", "Icon set", 3, 4, { color: TEAL, percent: 30 }),
        task("handoff", "Settings handoff", 8, 3, { color: TEAL, percent: 0 }),
      ]),
      group("luis", "Luis", "Quality", [
        task("regression", "Regression run", 7, 4, {
          color: AMBER,
          percent: 0,
        }),
      ]),
    ],
  };
}

function shifts(now: Date): TemplateProps {
  const today = startOfDay(now);
  const at = (hour: number) => addMinutes(today, hour * 60);
  const shift = (
    id: string,
    name: string,
    from: number,
    to: number,
    color: string,
  ): Task => ({ id, name, startDate: at(from), endDate: at(to), color });
  const person = (id: string, name: string, role: string, tasks: Task[]) => ({
    id,
    name,
    description: role,
    tasks,
  });
  const hours: GanttColumn = {
    id: "hours",
    header: "Hours",
    width: 64,
    align: "right",
    render: ({ group }) =>
      group.tasks
        .reduce(
          (sum, { startDate, endDate }) =>
            sum + (endDate.getTime() - startDate.getTime()) / 3_600_000,
          0,
        )
        .toLocaleString(undefined, { maximumFractionDigits: 1 }),
  };
  return {
    title: "Shift plan",
    headerLabel: "Staff",
    theme: "glass",
    // The list with the totals is on the right, the controls are below.
    taskListPosition: "right",
    columns: [hours],
    toolbar: ["title", "spacer", "zoom", "viewModes"],
    toolbarPosition: "bottom",
    viewMode: ViewMode.HOUR,
    viewModes: [ViewMode.HOUR, ViewMode.DAY],
    allowRegroup: true,
    snap: { unit: "minute", step: 30 },
    // Outside of working hours the chart opens at the first shift.
    startDate: at(5),
    endDate: at(24),
    tasks: [
      person("nora", "Nora", "Bar", [
        shift("n1", "Opening", 6, 10, TEAL),
        shift("n2", "Counter", 10.5, 14.5, BLUE),
      ]),
      person("emre", "Emre", "Kitchen", [
        shift("e1", "Prep", 7, 11, AMBER),
        shift("e2", "Lunch", 11.5, 15.5, AMBER),
      ]),
      person("sofia", "Sofia", "Service", [
        shift("s1", "Lunch", 11, 15, BLUE),
        shift("s2", "Dinner", 17, 22, VIOLET),
      ]),
      person("pavel", "Pavel", "Kitchen", [
        shift("p1", "Dinner", 15, 23, AMBER),
      ]),
      person("ines", "Ines", "Bar", [
        shift("i1", "Counter", 14, 18, BLUE),
        shift("i2", "Closing", 18.5, 23.5, SLATE),
      ]),
    ],
  };
}

function rundown(now: Date): TemplateProps {
  const doors = addMinutes(startOfDay(now), 20 * 60);
  /** Minutes and seconds after eight, written like on a stopwatch. */
  const at = (clock: string) => {
    const [minutes, seconds] = clock.split(":").map(Number);
    return new Date(doors.getTime() + (minutes * 60 + seconds) * 1000);
  };
  const cue = (
    id: string,
    name: string,
    from: string,
    to: string,
    color: string,
    dependencies?: string[],
  ): Task => ({
    id,
    name,
    startDate: at(from),
    endDate: at(to),
    color,
    dependencies,
  });
  return {
    title: "Live show",
    headerLabel: "Crew",
    theme: "blueprint",
    columns: ["start", "duration"],
    layout: "tree",
    density: "compact",
    toolbar: ["title", "spacer", "zoom", "viewModes"],
    viewMode: ViewMode.MINUTE,
    viewModes: [ViewMode.SECOND, ViewMode.MINUTE],
    minuteStep: 1,
    showDependencyLinks: true,
    allowDependencyEdit: true,
    autoSchedule: "push",
    startDate: doors,
    endDate: at("14:00"),
    tasks: [
      {
        id: "stage",
        name: "Stage",
        tasks: [
          cue("welcome", "Welcome", "0:45", "2:15", BLUE, ["titles"]),
          cue("talk", "Interview", "3:00", "7:30", BLUE, ["film"]),
          cue("band", "Band", "8:10", "12:20", BLUE, ["change"]),
        ],
      },
      {
        id: "video",
        name: "Video",
        tasks: [
          cue("titles", "Titles", "0:00", "0:45", ROSE),
          cue("film", "Short film", "2:15", "3:00", ROSE, ["welcome"]),
          cue("credits", "Credits", "12:20", "13:05", ROSE, ["band"]),
        ],
      },
      {
        id: "light",
        name: "Light",
        tasks: [
          cue("change", "Scene change", "7:30", "8:10", AMBER, ["talk"]),
          cue("strobe", "Finale", "11:35", "12:20", AMBER),
        ],
      },
    ],
  };
}

function launch(now: Date): TemplateProps {
  const { task, milestone, group } = planner(
    startOfWeek(now, { weekStartsOn: 1 }),
  );
  return {
    title: "Product launch",
    headerLabel: "Workstreams",
    layout: "tree",
    density: "compact",
    columns: ["start", "duration", "progress"],
    toolbar: ["title", "spacer", "today", "zoom", "fit", "viewModes"],
    viewMode: ViewMode.WEEK,
    showProgress: true,
    showDependencyLinks: true,
    allowDependencyEdit: true,
    autoSchedule: "push",
    tasks: [
      group("product", "Product", "", [
        task("scope", "Scope and goals", -14, 7, { color: BLUE, percent: 100 }),
        task("build", "Build", -7, 28, {
          color: BLUE,
          percent: 45,
          dependencies: ["scope"],
        }),
        task("beta-test", "Beta test", 21, 14, {
          color: BLUE,
          percent: 0,
          dependencies: ["build"],
        }),
        milestone("freeze", "Code freeze", 35, {
          color: ROSE,
          dependencies: ["beta-test"],
        }),
      ]),
      group("marketing", "Marketing", "", [
        task("story", "Positioning", -7, 14, {
          color: VIOLET,
          percent: 80,
          dependencies: ["scope"],
        }),
        task("site", "Launch page", 7, 21, {
          color: VIOLET,
          percent: 15,
          dependencies: ["story"],
        }),
        task("press", "Press kit", 14, 14, {
          color: VIOLET,
          percent: 0,
          dependencies: ["story"],
        }),
      ]),
      group("go-live", "Go live", "", [
        task("rehearsal", "Rehearsal", 36, 3, {
          color: TEAL,
          percent: 0,
          dependencies: ["freeze", "site"],
        }),
        milestone("launch", "Launch day", 42, {
          color: ROSE,
          dependencies: ["rehearsal", "press"],
        }),
      ]),
    ],
  };
}

function construction(now: Date): TemplateProps {
  const { day, task, milestone, group } = planner(
    addDays(startOfWeek(now, { weekStartsOn: 1 }), -28),
  );
  const planned = (from: number, days: number) => ({
    startDate: day(from),
    endDate: day(from + days - 1),
  });
  return {
    title: "House build",
    headerLabel: "Phases",
    theme: "blueprint",
    layout: "tree",
    columns: ["start", "end"],
    toolbar: ["viewModes", "spacer", "title", "spacer", "zoom", "fit"],
    viewMode: ViewMode.WEEK,
    showProgress: true,
    showDependencyLinks: true,
    allowDependencyEdit: true,
    showCriticalPath: true,
    showBaselines: true,
    autoSchedule: "push",
    tasks: [
      group("shell", "Shell", "", [
        task("groundwork", "Groundwork", 0, 14, {
          color: SLATE,
          percent: 100,
          baseline: planned(0, 14),
        }),
        task("foundation", "Foundation", 14, 14, {
          color: SLATE,
          percent: 70,
          baseline: planned(14, 10),
          dependencies: ["groundwork"],
        }),
        task("walls", "Walls", 28, 21, {
          color: SLATE,
          percent: 0,
          baseline: planned(24, 21),
          dependencies: ["foundation"],
        }),
        task("roof", "Roof", 49, 14, {
          color: SLATE,
          percent: 0,
          baseline: planned(45, 14),
          dependencies: ["walls"],
        }),
        milestone("topping-out", "Topping out", 63, {
          color: ROSE,
          dependencies: ["roof"],
        }),
      ]),
      group("services", "Services", "", [
        task("plumbing", "Plumbing", 49, 14, {
          color: TEAL,
          percent: 0,
          baseline: planned(45, 14),
          dependencies: ["walls"],
        }),
        task("electrics", "Electrics", 52, 14, {
          color: TEAL,
          percent: 0,
          baseline: planned(48, 14),
          dependencies: ["plumbing:SS+3"],
        }),
      ]),
      group("finish", "Finish", "", [
        task("windows", "Windows", 63, 7, {
          color: AMBER,
          percent: 0,
          baseline: planned(59, 7),
          dependencies: ["roof"],
        }),
        task("interior", "Interior", 70, 28, {
          color: AMBER,
          percent: 0,
          baseline: planned(66, 28),
          dependencies: ["windows", "electrics"],
        }),
        milestone("handover", "Handover", 98, {
          color: ROSE,
          dependencies: ["interior"],
        }),
      ]),
    ],
  };
}

function thesis(now: Date): TemplateProps {
  const { task, milestone, group } = planner(
    addDays(startOfWeek(now, { weekStartsOn: 1 }), -21),
  );
  return {
    title: "Thesis plan",
    headerLabel: "Chapters",
    theme: "minimal",
    layout: "stacked",
    density: "spacious",
    // Slim bars with the name above, and the dates at the bottom.
    taskLabels: "above",
    timelineHeaderPosition: "bottom",
    toolbar: ["title", "spacer", "fit", "viewModes"],
    viewMode: ViewMode.WEEK,
    showProgress: true,
    tasks: [
      group("research", "Research", "Read and collect", [
        task("literature", "Literature review", 0, 28, {
          color: GREEN,
          percent: 75,
        }),
        task("interviews", "Interviews", 14, 21, { color: GREEN, percent: 30 }),
      ]),
      group("analysis", "Analysis", "Make sense of it", [
        task("coding", "Code transcripts", 35, 14, {
          color: BLUE,
          percent: 0,
        }),
        task("evaluation", "Evaluate", 45, 14, { color: BLUE, percent: 0 }),
      ]),
      group("writing", "Writing", "One chapter at a time", [
        task("draft", "First draft", 28, 49, { color: VIOLET, percent: 5 }),
        task("revision", "Revision", 77, 14, { color: VIOLET, percent: 0 }),
        milestone("hand-in", "Hand in", 91, { color: ROSE }),
      ]),
    ],
  };
}

const TEMPLATES = {
  roadmap,
  sprint,
  shifts,
  rundown,
  launch,
  construction,
  thesis,
};

export type GanttTemplateName = keyof typeof TEMPLATES;

export interface GanttTemplateInfo {
  name: GanttTemplateName;
  title: string;
  description: string;
}

/** Name and purpose of every template, for example for a picker. */
export const ganttTemplates: GanttTemplateInfo[] = [
  {
    name: "roadmap",
    title: "Product roadmap",
    description:
      "Several teams over the next quarters. Names above the lanes, full width for the bars.",
  },
  {
    name: "sprint",
    title: "Sprint",
    description: "Two weeks by day. Drag work from one person to another.",
  },
  {
    name: "shifts",
    title: "Shift plan",
    description:
      "One day in steps of 30 minutes, with the hours of every person on the right.",
  },
  {
    name: "rundown",
    title: "Live show",
    description:
      "A quarter of an hour, planned to the second. What comes next moves along.",
  },
  {
    name: "launch",
    title: "Product launch",
    description:
      "Compact table with start, duration and progress. Dependencies keep themselves in order.",
  },
  {
    name: "construction",
    title: "House build",
    description: "Critical path, and the original plan below every bar.",
  },
  {
    name: "thesis",
    title: "Thesis plan",
    description: "Slim bars with names above, and the dates along the bottom.",
  },
];

/**
 * Ready-made props for a chart, with example data around `anchor`.
 *
 * @example
 * <GanttChart {...createTemplate("roadmap")} />
 */
export function createTemplate(
  name: GanttTemplateName,
  anchor: DateInput = new Date(),
): TemplateProps {
  const create = TEMPLATES[name] as
    (typeof TEMPLATES)[GanttTemplateName] | undefined;
  if (!create) {
    throw new Error(
      `Unknown template "${String(name)}". Available: ${Object.keys(TEMPLATES).join(", ")}`,
    );
  }
  return create(toDate(anchor) ?? new Date());
}
