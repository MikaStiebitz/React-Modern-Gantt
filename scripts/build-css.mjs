import { readFileSync, writeFileSync } from "node:fs";
import { transform } from "lightningcss";

const source = "src/styles/gantt.css";
const { code } = transform({
  filename: source,
  code: readFileSync(source),
  minify: true,
});
writeFileSync("dist/index.css", code);
console.log(`dist/index.css  ${(code.length / 1024).toFixed(2)} kB`);
