import { format } from "date-fns";
import {
  ChevronDown,
  Download,
  Link2,
  Redo2,
  RotateCcw,
  Undo2,
} from "lucide-react";
import { startTransition, useMemo, useOptimistic, useState } from "react";
import { useSearchParams } from "react-router";
import {
  GanttChart,
  useGanttExport,
  useGanttState,
  type GanttChartProps,
  type Task,
} from "react-modern-gantt";
import {
  createTemplate,
  ganttTemplates,
  type GanttTemplateName,
} from "react-modern-gantt/templates";
import { Code } from "../components/Code";
import { Switch } from "../components/Choice";
import { useColorMode } from "../lib/colorMode";
import { useMedia } from "../lib/media";
import { usePageTitle } from "../lib/title";
import { OPTION_GROUPS, OPTIONS, type Option } from "./playground-options";

type Values = Record<string, string | boolean>;

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/** What a template sets for an option, in the form the controls use. */
function initialValue(
  option: Option,
  props: GanttChartProps,
): string | boolean {
  const value = props[option.prop];
  if (option.kind === "switch")
    return typeof value === "boolean" ? value : option.default;
  if (value === undefined) return option.default;
  // Templates may have lists that are not among the choices, for example own columns.
  return (
    option.values.find((choice) => same(choice.value, value))?.id ?? "template"
  );
}

const propValue = (option: Option, value: string | boolean) =>
  option.kind === "switch"
    ? value
    : option.values.find(({ id }) => id === value)?.value;

function toJsx(prop: string, value: unknown): string {
  if (value === true) return prop;
  if (typeof value === "string") return `${prop}="${value}"`;
  const source = JSON.stringify(value) ?? "undefined";
  return `${prop}={${source
    .replace(/"(\w+)":/g, " $1: ")
    .replace(/}$/, " }")
    .replace(/,/g, ", ")}}`;
}

function createCode(
  template: GanttTemplateName,
  changes: [string, unknown][],
): string {
  const props = [
    "{...template}",
    "{...gantt.chartProps}",
    ...changes.map(([k, v]) => toJsx(k, v)),
  ];
  return `import { GanttChart, useGanttState } from "react-modern-gantt";
import { createTemplate } from "react-modern-gantt/templates";
import "react-modern-gantt/styles.css";

const template = createTemplate("${template}");

export function Plan() {
  const gantt = useGanttState(template.tasks);
  return (
    <GanttChart
      ${props.join("\n      ")}
    />
  );
}`;
}

const range = ({ startDate, endDate }: Pick<Task, "startDate" | "endDate">) => {
  const isMidnight = [startDate, endDate].every(
    (date) => format(date, "HH:mm:ss") === "00:00:00",
  );
  const pattern = isMidnight ? "d MMM" : "d MMM HH:mm:ss";
  return `${format(startDate, pattern)} to ${format(endDate, pattern)}`;
};

function Workbench({ name }: { name: GanttTemplateName }) {
  const colorMode = useColorMode();
  const isWide = useMedia("(min-width: 1000px)");
  const [address, setSearch] = useSearchParams();
  // The router updates the address a moment later. Quick clicks must not wait.
  const [search, showSearch] = useOptimistic(address);
  const [template] = useState(() => createTemplate(name));
  const gantt = useGanttState(template.tasks);
  const { ganttRef, exportChart } = useGanttExport();
  const [includeToday, setIncludeToday] = useState(true);
  const [message, setMessage] = useState(
    "Change something in the chart or in the settings.",
  );

  const start = useMemo(
    () =>
      Object.fromEntries(
        OPTIONS.map((option) => [option.prop, initialValue(option, template)]),
      ),
    [template],
  );
  const values: Values = { ...start };
  const changes: [string, unknown][] = [];
  OPTIONS.forEach((option) => {
    const given = search.get(option.prop);
    if (given === null) return;
    const isValid =
      option.kind === "switch"
        ? given === "true" || given === "false"
        : option.values.some(({ id }) => id === given);
    if (!isValid) return;
    const value = option.kind === "switch" ? given === "true" : given;
    values[option.prop] = value;
    if (value !== start[option.prop])
      changes.push([option.prop, propValue(option, value)]);
  });

  const change = (option: Option, value: string | boolean) =>
    startTransition(() => {
      const next = new URLSearchParams(search);
      if (value === start[option.prop]) next.delete(option.prop);
      else next.set(option.prop, String(value));
      showSearch(next);
      setSearch(next, { replace: true, preventScrollReset: true });
    });

  const download = async (type: "png" | "pdf") => {
    setMessage("Creating the file");
    const result = await exportChart({
      format: type,
      filename: `gantt-${name}`,
      includeToday,
    });
    setMessage(
      result.success
        ? `Saved as ${result.filename}`
        : `The export failed: ${result.error}`,
    );
  };

  return (
    <div className="wrap playground">
      <div className="play-main">
        <div className="play-head">
          <h1>Playground</h1>
          <div className="play-tools">
            <button
              type="button"
              className="icon-button"
              aria-label="Undo"
              disabled={!gantt.canUndo}
              onClick={gantt.undo}
            >
              <Undo2 aria-hidden />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="Redo"
              disabled={!gantt.canRedo}
              onClick={gantt.redo}
            >
              <Redo2 aria-hidden />
            </button>
            <button
              type="button"
              className="button quiet small"
              onClick={() => download("png")}
            >
              <Download aria-hidden /> PNG
            </button>
            <button
              type="button"
              className="button quiet small"
              onClick={() => download("pdf")}
            >
              <Download aria-hidden /> PDF
            </button>
            <button
              type="button"
              className="button quiet small"
              onClick={() =>
                navigator.clipboard.writeText(location.href).then(
                  () => setMessage("Link copied. It opens the same settings."),
                  () =>
                    setMessage(
                      "Copy the address of this page to share the settings.",
                    ),
                )
              }
            >
              <Link2 aria-hidden /> Copy link
            </button>
          </div>
        </div>
        <GanttChart
          {...template}
          {...gantt.chartProps}
          {...(Object.fromEntries(changes) as Partial<GanttChartProps>)}
          ref={ganttRef}
          colorMode={colorMode}
          onTaskUpdate={(_groupId, task) =>
            setMessage(`${task.name}: ${range(task)}`)
          }
          onTaskSelect={(task, isSelected) =>
            setMessage(
              isSelected
                ? `${task.name} selected`
                : `${task.name} no longer selected`,
            )
          }
          onDependencyCreate={({ from, to }) =>
            setMessage(`Linked ${from} to ${to}`)
          }
          onDependencyDelete={({ from, to }) =>
            setMessage(`Removed the link from ${from} to ${to}`)
          }
          onTaskCreate={(groupId, dates) => {
            gantt.apply({
              type: "add_task",
              groupId,
              name: "New task",
              startDate: dates.startDate,
              endDate: dates.endDate,
            });
            setMessage(`New task: ${range(dates)}`);
          }}
          onTaskDelete={(task) => setMessage(`${task.name} deleted`)}
        />
        <p className="play-log" role="status">
          {message}
        </p>
      </div>
      <div className="play-controls" role="group" aria-label="Settings">
        <label className="field">
          <span>Template</span>
          <select
            value={name}
            onChange={(event) =>
              setSearch({ template: event.target.value }, { replace: true })
            }
          >
            {ganttTemplates.map(({ name: value, title }) => (
              <option key={value} value={value}>
                {title}
              </option>
            ))}
          </select>
        </label>
        {OPTION_GROUPS.map(({ title, options }, index) => (
          <details key={title} open={isWide || index === 0}>
            <summary>
              {title}
              <ChevronDown aria-hidden />
            </summary>
            <div className="play-fields">
              {options.map((option) =>
                option.kind === "switch" ? (
                  <Switch
                    key={option.prop}
                    label={option.label}
                    hint={option.hint}
                    checked={values[option.prop] === true}
                    onChange={(checked) => change(option, checked)}
                  />
                ) : (
                  <label key={option.prop} className="field">
                    <span>{option.label}</span>
                    <select
                      value={String(values[option.prop])}
                      onChange={(event) => change(option, event.target.value)}
                    >
                      {start[option.prop] === "template" && (
                        <option value="template">As in the template</option>
                      )}
                      {option.values.map(({ id, label }) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                ),
              )}
            </div>
          </details>
        ))}
        <details open={isWide}>
          <summary>
            Export
            <ChevronDown aria-hidden />
          </summary>
          <div className="play-fields">
            <Switch
              label="Line for today in the file"
              checked={includeToday}
              onChange={setIncludeToday}
            />
          </div>
        </details>
        <button
          type="button"
          className="button quiet"
          style={{ marginTop: "1.25rem" }}
          onClick={() => {
            setSearch({ template: name }, { replace: true });
            gantt.setTasks(createTemplate(name).tasks);
            setMessage("Everything is back to the template.");
          }}
        >
          <RotateCcw aria-hidden /> Reset
        </button>
      </div>
      <section className="play-code" aria-label="Code for these settings">
        <Code code={createCode(name, changes)} />
      </section>
    </div>
  );
}

export default function Playground() {
  usePageTitle("Playground");
  const [search] = useSearchParams();
  const wanted = search.get("template");
  const name =
    ganttTemplates.find((template) => template.name === wanted)?.name ??
    "launch";
  return <Workbench key={name} name={name} />;
}
