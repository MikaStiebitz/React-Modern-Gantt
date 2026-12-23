import { useState } from "react";
import { Link } from "react-router";
import {
  GANTT_THEME_NAMES,
  GanttChart,
  useGanttState,
  type GanttThemeName,
} from "react-modern-gantt";
import {
  createTemplate,
  ganttTemplates,
  type GanttTemplateName,
} from "react-modern-gantt/templates";
import { useColorMode } from "../lib/colorMode";
import { Choice } from "./Choice";
import { Code } from "./Code";

const themeLabel = (name: string) => name[0].toUpperCase() + name.slice(1);
const THEMES = GANTT_THEME_NAMES.map((value) => ({
  value,
  label: themeLabel(value),
}));

/** One template with working data. Remount it with a key to switch. */
export function TemplateChart({
  name,
  theme,
  maxHeight,
}: {
  name: GanttTemplateName;
  theme?: GanttThemeName;
  maxHeight?: number;
}) {
  const [template] = useState(() => createTemplate(name));
  const gantt = useGanttState(template.tasks);
  const colorMode = useColorMode();
  return (
    <GanttChart
      {...template}
      {...gantt.chartProps}
      theme={theme ?? template.theme}
      colorMode={colorMode}
      maxHeight={maxHeight}
    />
  );
}

export function TemplateViewer({
  name,
  onNameChange,
}: {
  name: GanttTemplateName;
  onNameChange: (name: GanttTemplateName) => void;
}) {
  // A chosen theme belongs to its template. The next one shows its own look first.
  const [choice, setChoice] = useState<{
    name: string;
    theme: GanttThemeName;
  } | null>(null);
  const own = createTemplate(name).theme;
  const ownTheme = typeof own === "string" ? own : "default";
  const theme = choice?.name === name ? choice.theme : ownTheme;
  const info = ganttTemplates.find((template) => template.name === name)!;
  const override = theme === ownTheme ? "" : ` theme="${theme}"`;

  return (
    <div className="viewer">
      <Choice
        label="Template"
        value={name}
        options={ganttTemplates.map(({ name: value, title }) => ({
          value,
          label: title,
        }))}
        onChange={onNameChange}
      />
      <div className="viewer-chart">
        <TemplateChart key={name} name={name} theme={theme} />
      </div>
      <Choice
        label="Theme"
        value={theme}
        options={THEMES}
        onChange={(next) => setChoice({ name, theme: next })}
      />
      <div className="viewer-use">
        <p>{info.description}</p>
        <Code
          code={`<GanttChart {...createTemplate("${name}")}${override} />`}
        />
        <Link
          className="button quiet"
          to={`/playground?template=${name}${override ? `&theme=${theme}` : ""}`}
        >
          Change it in the playground
        </Link>
      </div>
    </div>
  );
}
