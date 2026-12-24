import { list } from "./list";
import type { GanttTexts } from "./types";

export const englishTexts: GanttTexts = {
  title: "Project Timeline",
  resources: "Resources",
  today: "Today",
  noTasks: "No tasks yet",
  noMatches: "No task matches the filter",
  viewMode: "Timeline view",
  viewModes: {
    second: "Second",
    minute: "Minute",
    hour: "Hour",
    day: "Day",
    week: "Week",
    month: "Month",
    quarter: "Quarter",
    year: "Year",
  },
  earlier: "Earlier",
  later: "Later",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  showEverything: "Show everything",
  resizeList: "Width of the list",

  week: (week) => `W${week}`,
  quarter: (quarter) => `Q${quarter}`,

  group: "Group",
  date: "Date",
  start: "Start",
  end: "End",
  duration: "Duration",
  progress: "Progress",
  done: "Done",
  predecessors: "After",
  slack: "Slack",
  deadline: "Deadline",

  days: (days) => `${days} ${days === 1 ? "day" : "days"}`,
  workingDays: (days) => `${days} working ${days === 1 ? "day" : "days"}`,
  hours: (hours) => `${hours} h`,
  minutes: (minutes) => `${minutes} min`,
  seconds: (seconds) => `${seconds} s`,

  unnamedTask: "Unnamed Task",
  unnamedGroup: "Unnamed",
  taskCount: (count) => `${count} ${count === 1 ? "task" : "tasks"}`,
  expand: (group) => `Expand ${group}`,
  collapse: (group) => `Collapse ${group}`,
  groupProgress: (group, percent) => `${group}: ${percent}% complete`,
  describeTask: ({ name, start, end, percent, isMilestone, isLate }) =>
    [
      `${isMilestone ? "Milestone: " : ""}${name}`,
      start === end ? start : `${start} to ${end}`,
      percent !== undefined && `${percent}% complete`,
      isLate && "after its deadline",
    ]
      .filter(Boolean)
      .join(", "),

  moving: "Moving task",
  changingStart: "Changing start",
  changingEnd: "Changing end",
  progressHandle: "Drag to adjust progress",
  heldBack: (names) => `Held back by ${names.join(", ")}`,
  notAllowed: "This change is not allowed",
  outsideLimits: (name) => `${name} would leave its allowed time`,
  deleted: (name) => `${name} deleted`,
  rename: (name) => `New name for ${name}`,

  linkHints: {
    FS: (from, to) => `${to} starts after ${from}`,
    SS: (from, to) => `${to} starts together with ${from}, or later`,
    FF: (from, to) => `${to} ends together with ${from}, or later`,
    SF: (from, to) => `${to} ends after ${from} starts`,
  },
  linkBefore: "Drag to the task that comes before",
  linkAfter: "Drag to the task that comes next",
  linkCircle: "This link would close a circle",
  linkSelectFirst:
    "Select the task that comes first, then press the same key here",
  linkCreated: (from, to) => `${from} linked to ${to}`,
  linkRemoved: "Link removed",
  linkLabel: (from, to) =>
    `Link from ${from} to ${to}. Press Delete to remove it.`,
  removeLink: (from, to) => `Remove link from ${from} to ${to}`,

  keyboardHelp: ({ move, resize, link, rename }) =>
    [
      move.length > 0 && `${list(move, "and")} move the task.`,
      resize.length > 0 && `${list(resize, "and")} change its end.`,
      link.length > 0 &&
        `Select a task, then press ${list(link, "or")} on another one to link or unlink them.`,
      rename.length > 0 && `${list(rename, "or")} renames it.`,
    ]
      .filter(Boolean)
      .join(" "),
};
