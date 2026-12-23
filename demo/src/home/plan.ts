import { addDays, startOfWeek } from "date-fns";
import type { TaskGroup } from "react-modern-gantt";

export const monday = startOfWeek(new Date(), { weekStartsOn: 1 });
const day = (offset: number) => addDays(monday, offset);

const PETROL = "#0b6272";
const PLUM = "#7a3e8f";
const RUST = "#a8431f";

/** The plan that every chart on the home page starts from. */
export function createPlan(): TaskGroup[] {
  return [
    {
      id: "design",
      name: "Design",
      description: "Research and screens",
      tasks: [
        {
          id: "research",
          name: "Interviews",
          startDate: day(0),
          endDate: day(4),
          percent: 100,
          color: PETROL,
          baseline: { startDate: day(-2), endDate: day(2) },
        },
        {
          id: "screens",
          name: "Screens",
          startDate: day(7),
          endDate: day(18),
          percent: 45,
          color: PETROL,
          dependencies: ["research"],
          baseline: { startDate: day(3), endDate: day(16) },
        },
      ],
    },
    {
      id: "build",
      name: "Build",
      description: "App and interface",
      tasks: [
        {
          id: "api",
          name: "Interface to the backend",
          startDate: day(4),
          endDate: day(15),
          percent: 30,
          color: PLUM,
          baseline: { startDate: day(4), endDate: day(14) },
        },
        {
          id: "app",
          name: "App",
          startDate: day(21),
          endDate: day(32),
          percent: 0,
          color: PLUM,
          dependencies: ["screens", "api"],
          baseline: { startDate: day(17), endDate: day(28) },
        },
      ],
    },
    {
      id: "release",
      name: "Release",
      description: "Test and launch",
      tasks: [
        {
          id: "beta",
          name: "Beta test",
          startDate: day(35),
          endDate: day(39),
          percent: 0,
          color: RUST,
          dependencies: ["app"],
          baseline: { startDate: day(31), endDate: day(35) },
        },
        {
          id: "launch",
          name: "Launch",
          startDate: day(42),
          endDate: day(42),
          milestone: true,
          color: RUST,
          dependencies: ["beta"],
        },
      ],
    },
  ];
}

export const planRange = { startDate: day(-7), endDate: day(62) };
/** On a phone the whole plan should fit, so there is no empty week before it. */
export const phoneRange = { startDate: day(0), endDate: day(55) };
/** Seven weeks, which fill the chart of the story without scrolling. */
export const storyRange = { startDate: day(0), endDate: day(48) };
