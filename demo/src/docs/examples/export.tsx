import { useState } from "react";
import { GanttChart, useGanttExport, useGanttState } from "react-modern-gantt";
import { createTemplate } from "react-modern-gantt/templates";
import { useColorMode } from "../../lib/colorMode";

const template = createTemplate("launch");

export default function Download() {
  const { ganttRef, exportAsPng, exportAsPdf } = useGanttExport();
  const gantt = useGanttState(template.tasks);
  const [includeToday, setIncludeToday] = useState(true);
  return (
    <>
      <div className="example-tools">
        <button
          className="button quiet small"
          onClick={() => exportAsPng("plan", { includeToday })}
        >
          Save as PNG
        </button>
        <button
          className="button quiet small"
          onClick={() => exportAsPdf("plan", { includeToday })}
        >
          Save as PDF
        </button>
        <label>
          <input
            type="checkbox"
            checked={includeToday}
            onChange={(event) => setIncludeToday(event.target.checked)}
          />{" "}
          With the line for today
        </label>
      </div>
      <GanttChart
        ref={ganttRef}
        {...template}
        {...gantt.chartProps}
        colorMode={useColorMode()}
      />
    </>
  );
}
