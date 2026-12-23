import source from "../../../src/types/components.ts?raw";

export interface PropInfo {
  name: string;
  type: string;
  isRequired: boolean;
  description: string;
}

/** Reads the props from the library's own types, so the list cannot be outdated. */
function readProps(): PropInfo[] {
  const body =
    /export interface GanttChartProps \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? "";
  const pattern =
    /(?:\/\*\*([\s\S]*?)\*\/\s*)?^ {2}(\w+)(\??):\s*([\s\S]*?);[ \t]*(?:\/\/[ \t]*(.*))?$/gm;
  return [...body.matchAll(pattern)].map(
    ([, doc, name, optional, type, comment]) => ({
      name,
      type: type.replace(/\s+/g, " ").replace(/^\| /, ""),
      isRequired: optional === "",
      description: (doc ?? comment ?? "").replace(/^\s*\* ?/gm, "").trim(),
    }),
  );
}

export const PROPS = readProps();
