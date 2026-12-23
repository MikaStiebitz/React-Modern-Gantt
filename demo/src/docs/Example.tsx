import { useMemo, type ComponentType } from "react";
import { Code } from "../components/Code";

const components = import.meta.glob<ComponentType>("./examples/*.tsx", {
  import: "default",
  eager: true,
});
const sources = import.meta.glob<string>("./examples/*.tsx", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** A running example and the file it comes from. */
export function Example({ name }: { name: string; code?: string }) {
  const path = `./examples/${name}.tsx`;
  const Component = components[path];
  const source = useMemo(
    () =>
      (sources[path] ?? "")
        // The switch for light and dark belongs to this website, not to the example.
        .split("\n")
        .filter((line) => !line.includes("useColorMode"))
        .join("\n")
        .trim(),
    [path],
  );
  if (!Component) return <p>Example “{name}” is missing.</p>;
  return (
    <div className="docs-example">
      <Component />
      <Code code={source} />
    </div>
  );
}
