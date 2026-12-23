import { useSearchParams } from "react-router";
import {
  ganttTemplates,
  type GanttTemplateName,
} from "react-modern-gantt/templates";
import { TemplateViewer } from "../components/TemplateViewer";
import { usePageTitle } from "../lib/title";

export default function Templates() {
  usePageTitle("Templates");
  const [search, setSearch] = useSearchParams();
  const wanted = search.get("name");
  const name =
    ganttTemplates.find((template) => template.name === wanted)?.name ??
    ganttTemplates[0].name;
  return (
    <div className="wrap templates-page">
      <header>
        <h1>Templates</h1>
        <p>
          Each template has example data, a theme and its own arrangement. Try
          it here, then copy one line and replace the tasks.
        </p>
      </header>
      <TemplateViewer
        name={name}
        onNameChange={(next: GanttTemplateName) =>
          setSearch({ name: next }, { replace: true })
        }
      />
    </div>
  );
}
