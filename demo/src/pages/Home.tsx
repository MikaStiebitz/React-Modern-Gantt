import { useState } from "react";
import { Link } from "react-router";
import type { GanttTemplateName } from "react-modern-gantt/templates";
import { Code, Install } from "../components/Code";
import { TemplateViewer } from "../components/TemplateViewer";
import { Agent } from "../home/Agent";
import { Endless } from "../home/Endless";
import { Hero } from "../home/Hero";
import { Story } from "../home/Story";
import { usePageTitle } from "../lib/title";

const QUICK_START = `import { GanttChart, useGanttState } from "react-modern-gantt";
import { createTemplate } from "react-modern-gantt/templates";
import "react-modern-gantt/styles.css";

const template = createTemplate("launch");

export function Plan() {
  const gantt = useGanttState(template.tasks);
  return <GanttChart {...template} {...gantt.chartProps} />;
}`;

export default function Home() {
  usePageTitle();
  const [template, setTemplate] = useState<GanttTemplateName>("launch");
  return (
    <>
      <Hero />
      <Story />
      <Endless />
      <section
        className="templates-teaser wrap"
        aria-labelledby="templates-title"
      >
        <h2 id="templates-title">Seven plans to start from</h2>
        <TemplateViewer name={template} onNameChange={setTemplate} />
      </section>
      <Agent />
      <section className="begin" aria-labelledby="begin-title">
        <div className="wrap">
          <div>
            <h2 id="begin-title">Three steps to a working plan</h2>
            <ol>
              <li>Install the package.</li>
              <li>Paste the code and look at the example data.</li>
              <li>Replace the tasks with your own.</li>
            </ol>
            <Install />
            <div className="actions">
              <Link className="button" to="/docs/quick-start">
                Read the quick start
              </Link>
            </div>
          </div>
          <Code code={QUICK_START} />
        </div>
      </section>
    </>
  );
}
