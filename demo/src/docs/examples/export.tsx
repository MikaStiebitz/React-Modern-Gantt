import { GanttChart, useGanttExport, useGanttState } from "react-modern-gantt";
import { createTemplate } from "react-modern-gantt/templates";
import { useColorMode } from "../../lib/colorMode";

const template = createTemplate("launch");

export default function Download() {
  const { ganttRef, exportAsPng, exportAsPdf } = useGanttExport();
  const gantt = useGanttState(template.tasks);
  return (
    <>
      <div className="example-tools">
        <button
          className="button quiet small"
          onClick={() => exportAsPng("plan")}
        >
          Save as PNG
        </button>
        <button
          className="button quiet small"
          onClick={() => exportAsPdf("plan")}
        >
          Save as PDF
        </button>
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
