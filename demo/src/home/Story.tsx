import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { GanttChart, type GanttChartProps } from "react-modern-gantt";
import { Code } from "../components/Code";
import { useColorMode } from "../lib/colorMode";
import { prefersReducedMotion, usePhone } from "../lib/media";
import { createPlan, phoneRange } from "./plan";

interface Step {
  title: string;
  text: string;
  props: Partial<GanttChartProps>;
  code: string;
}

const STEPS: Step[] = [
  {
    title: "Start with bars on a timeline",
    text: "Groups on the left, tasks on the right. If tasks overlap, they get rows of their own.",
    props: {},
    code: "<GanttChart tasks={tasks} />",
  },
  {
    title: "Show what depends on what",
    text: "Lines connect tasks from end to start, start to start, or with days in between. The critical path marks the tasks that decide the end date.",
    props: { showDependencyLinks: true, showCriticalPath: true },
    code: `<GanttChart
  tasks={tasks}
  showDependencyLinks
  showCriticalPath
/>`,
  },
  {
    title: "Turn the list into a table",
    text: "Every task gets a row, groups can be folded, and the columns are yours to choose.",
    props: {
      layout: "tree",
      columns: ["duration", "progress"],
      density: "compact",
      showDependencyLinks: true,
    },
    code: `<GanttChart
  tasks={tasks}
  layout="tree"
  columns={["duration", "progress"]}
  density="compact"
/>`,
  },
  {
    title: "Move the parts around",
    text: "List on the right, dates at the bottom, names above the bars. Each part has its own place and can be left out.",
    props: {
      taskListPosition: "right",
      timelineHeaderPosition: "bottom",
      taskLabels: "above",
      theme: "minimal",
      showBaselines: true,
    },
    code: `<GanttChart
  tasks={tasks}
  taskListPosition="right"
  timelineHeaderPosition="bottom"
  taskLabels="above"
  theme="minimal"
/>`,
  },
  {
    title: "Give it another look",
    text: "Seven themes, each for light and dark. Or set your own colours and corners.",
    props: {
      theme: "glass",
      taskListPosition: "inline",
      showDependencyLinks: true,
    },
    code: `<GanttChart
  tasks={tasks}
  theme="glass"
  taskListPosition="inline"
/>`,
  },
];

/** One chart that rebuilds itself while the reader scrolls through the steps. */
export function Story() {
  const colorMode = useColorMode();
  const isPhone = usePhone();
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const [tasks, setTasks] = useState(createPlan);

  useEffect(() => {
    const items = [...(list.current?.children ?? [])];
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.find(({ isIntersecting }) => isIntersecting);
        if (!entry) return;
        const next = items.indexOf(entry.target);
        const change = () => flushSync(() => setActive(next));
        // Only the chart takes part in the transition, see styles.css.
        if (document.startViewTransition && !prefersReducedMotion()) {
          document.startViewTransition(change).finished.catch(() => {});
        } else setActive(next);
      },
      // A step counts while it crosses this line: the middle of the free space.
      { rootMargin: isPhone ? "-70% 0px -30% 0px" : "-50% 0px -50% 0px" },
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [isPhone]);

  return (
    <section className="story wrap" aria-labelledby="story-title">
      <h2 id="story-title">One chart, arranged the way you need it</h2>
      <div className="story-body">
        <div className="story-stage">
          <GanttChart
            tasks={tasks}
            onTasksChange={setTasks}
            {...phoneRange}
            viewMode="week"
            toolbar={false}
            unitWidth={isPhone ? 48 : 88}
            density={isPhone ? "comfortable" : "spacious"}
            focusMode={false}
            showProgress
            colorMode={colorMode}
            maxHeight={isPhone ? 300 : undefined}
            {...STEPS[active].props}
          />
        </div>
        <ol ref={list} className="story-steps">
          {STEPS.map(({ title, text, code }, index) => (
            <li key={title} data-active={index === active}>
              <h3>{title}</h3>
              <p>{text}</p>
              <Code code={code} copy={false} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
