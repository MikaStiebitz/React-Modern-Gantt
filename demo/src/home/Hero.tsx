import { MousePointer2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import { GanttChart } from "react-modern-gantt";
import { applyGanttOperations } from "react-modern-gantt/agent";
import { Choice } from "../components/Choice";
import { Install } from "../components/Code";
import { useColorMode } from "../lib/colorMode";
import { prefersReducedMotion, useMedia, usePhone } from "../lib/media";
import { createPlan, phoneRange, planRange } from "./plan";

type Mode = "off" | "push" | "chain";

const MODES = [
  { value: "off", label: "Only that task" },
  { value: "push", label: "Push what overlaps" },
  { value: "chain", label: "Move the whole chain" },
] as const;

const DEMO_TASK = "screens";
const DEMO_DAYS = 6;

/**
 * Shows once how a task takes its followers along. The chart does the real
 * thing, day by day. Any touch of the chart ends it.
 */
function useDemonstration(
  stage: React.RefObject<HTMLDivElement | null>,
  move: (days: number) => void,
) {
  const [pointer, setPointer] = useState<{
    x: number;
    y: number;
    isDown: boolean;
  } | null>(null);
  const stop = useRef(() => {});

  useEffect(() => {
    const element = stage.current;
    if (!element || prefersReducedMotion()) return;
    const timers: number[] = [];
    const after = (ms: number, run: () => void) =>
      timers.push(window.setTimeout(run, ms));
    const place = (isDown: boolean) => {
      const bar = element.querySelector(`[data-task-id="${DEMO_TASK}"]`);
      if (!bar) return;
      const box = bar.getBoundingClientRect();
      const origin = element.getBoundingClientRect();
      setPointer({
        x: box.left - origin.left + Math.min(box.width * 0.6, 90),
        y: box.top - origin.top + box.height * 0.5,
        isDown,
      });
    };
    const play = () => {
      place(false);
      after(700, () => place(true));
      for (let days = 1; days <= DEMO_DAYS; days += 1) {
        after(900 + days * 130, () => {
          flushSync(() => move(days));
          place(true);
        });
      }
      after(900 + DEMO_DAYS * 130 + 350, () => place(false));
      after(900 + DEMO_DAYS * 130 + 1100, () => setPointer(null));
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        after(900, play);
      },
      { threshold: 0.5 },
    );
    observer.observe(element);
    stop.current = () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
      setPointer(null);
    };
    return () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [stage, move]);

  const end = useCallback(() => stop.current(), []);
  return { pointer, end };
}

export function Hero() {
  const colorMode = useColorMode();
  const isPhone = usePhone();
  const isTouch = useMedia("(pointer: coarse)");
  const stage = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("push");
  const [tasks, setTasks] = useState(createPlan);

  const move = useCallback((days: number) => {
    const { tasks: next } = applyGanttOperations(
      createPlan(),
      [{ type: "move_task", taskId: DEMO_TASK, days }],
      { autoSchedule: "push" },
    );
    setTasks(next);
  }, []);
  const { pointer, end } = useDemonstration(stage, move);

  return (
    <section className="hero">
      <div className="wrap hero-text">
        <h1>Move one task. The plan follows.</h1>
        <div>
          <p>
            React Modern Gantt is an interactive Gantt chart for React 17, 18
            and 19. Drag, resize and link tasks, scroll through time without
            end, and start from a finished template.
          </p>
          <Install />
          <div className="actions">
            <Link className="button" to="/docs/quick-start">
              Build your first chart
            </Link>
            <Link className="button quiet" to="/playground">
              Open the playground
            </Link>
          </div>
        </div>
      </div>
      <div className="wrap hero-demo">
        <div className="hero-bar">
          <Choice
            label="When a task moves"
            value={mode}
            options={MODES}
            onChange={(next) => {
              end();
              setMode(next);
            }}
          />
          <button
            type="button"
            className="button quiet small"
            onClick={() => {
              end();
              setTasks(createPlan());
            }}
          >
            Reset the plan
          </button>
        </div>
        <div
          ref={stage}
          className="stage"
          onPointerDownCapture={end}
          onKeyDownCapture={end}
          onWheelCapture={end}
        >
          <GanttChart
            tasks={tasks}
            onTasksChange={setTasks}
            {...(isPhone ? phoneRange : planRange)}
            title="New app"
            toolbar={
              isPhone
                ? ["title", "spacer", "zoom"]
                : ["title", "spacer", "zoom", "viewModes"]
            }
            viewModes={["day", "week", "month"]}
            viewMode="week"
            unitWidth={isPhone ? 48 : 132}
            taskListPosition={isPhone ? "inline" : "left"}
            focusMode={false}
            autoSchedule={mode === "off" ? false : mode}
            showDependencyLinks
            allowDependencyEdit
            allowRegroup
            showProgress
            colorMode={colorMode}
          />
          {pointer && (
            <span
              className="demo-pointer"
              data-down={pointer.isDown}
              style={{ transform: `translate(${pointer.x}px, ${pointer.y}px)` }}
              aria-hidden="true"
            >
              <MousePointer2 />
            </span>
          )}
        </div>
        <p className="stage-note">
          {isTouch
            ? "This is the real component. Tap a task, then drag it or pull its ends. The dots link it to other tasks."
            : "This is the real component. Drag a bar or pull its ends. To link two tasks, drag from the dot at the end of a bar. Arrow keys work, too."}
        </p>
      </div>
    </section>
  );
}
