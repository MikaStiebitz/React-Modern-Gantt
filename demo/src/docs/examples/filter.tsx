import { useState } from "react";
import { GanttChart, useGanttState } from "react-modern-gantt";
import { createTemplate } from "react-modern-gantt/templates";
import { useColorMode } from "../../lib/colorMode";

const { tasks, ...options } = createTemplate("launch");

export default function Search() {
  const gantt = useGanttState(tasks);
  const [text, setText] = useState("");
  const [isByDate, setIsByDate] = useState(false);
  return (
    <>
      <div className="example-tools">
        <input
          type="search"
          aria-label="Find a task"
          placeholder="Find a task"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button
          className="button quiet small"
          aria-pressed={isByDate}
          onClick={() => setIsByDate(!isByDate)}
        >
          Latest first
        </button>
      </div>
      <GanttChart
        {...options}
        {...gantt.chartProps}
        filterTask={(task) =>
          task.name.toLowerCase().includes(text.toLowerCase())
        }
        sortTasks={
          isByDate
            ? (a, b) => b.startDate.getTime() - a.startDate.getTime()
            : undefined
        }
        hideEmptyGroups
        allowListResize
        colorMode={useColorMode()}
      />
    </>
  );
}
