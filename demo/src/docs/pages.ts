/** Order of the documentation. The slug is also the file name in ./content. */
export const DOC_GROUPS = [
  {
    title: "Start",
    pages: [
      { slug: "installation", title: "Installation" },
      { slug: "quick-start", title: "Quick start" },
      { slug: "data", title: "Tasks and groups" },
    ],
  },
  {
    title: "Build",
    pages: [
      { slug: "editing", title: "Editing" },
      { slug: "dependencies", title: "Dependencies" },
      { slug: "planning-rules", title: "Working days and rules" },
      { slug: "arrangement", title: "Arrangement" },
      { slug: "themes", title: "Themes" },
      { slug: "time", title: "Views, scrolling and zoom" },
      { slug: "languages", title: "Languages and formats" },
      { slug: "templates", title: "Templates" },
      { slug: "custom-parts", title: "Custom parts" },
      { slug: "export", title: "Export" },
      { slug: "agents", title: "AI agents" },
      { slug: "mobile-and-accessibility", title: "Mobile and accessibility" },
    ],
  },
  {
    title: "Look up",
    pages: [
      { slug: "props", title: "All props" },
      { slug: "ref-and-hooks", title: "Ref and hooks" },
      { slug: "core", title: "Core without React" },
      { slug: "upgrade", title: "Upgrade from 0.x" },
      { slug: "questions", title: "Questions and problems" },
    ],
  },
] as const;

export const DOC_PAGES = DOC_GROUPS.flatMap(({ pages }) => [...pages]) as {
  slug: string;
  title: string;
}[];

const files = import.meta.glob<string>("./content/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const getContent = (slug: string): string | undefined =>
  files[`./content/${slug}.md`];

export const toAnchor = (text: string) =>
  text
    .toLowerCase()
    .replace(/[`*_]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
