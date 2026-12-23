import { Search as SearchIcon, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { DOC_PAGES, getContent, toAnchor } from "../docs/pages";
import { PROPS } from "../docs/props";

interface Entry {
  title: string;
  text: string;
  to: string;
  weight: number;
}

const plain = (text: string) =>
  text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*|#]|-{3,}/g, "")
    .replace(/\s+/g, " ")
    .trim();

const ENTRIES: Entry[] = [
  ...DOC_PAGES.flatMap(({ slug, title }) => {
    const [intro = "", ...sections] = (getContent(slug) ?? "").split(/^##+ /m);
    return [
      {
        title,
        text: plain(intro.replace(/^# .*$/m, "")),
        to: `/docs/${slug}`,
        weight: 3,
      },
      ...sections.map((section) => {
        const [heading, ...rest] = section.split("\n");
        return {
          title: `${title}: ${plain(heading)}`,
          text: plain(rest.join("\n")),
          to: `/docs/${slug}#${toAnchor(heading)}`,
          weight: 2,
        };
      }),
    ];
  }),
  ...PROPS.map(({ name, description, type }) => ({
    title: name,
    text: plain(description) || type,
    to: `/docs/props#${name}`,
    weight: 2,
  })),
];

function find(query: string): Entry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ENTRIES.filter(({ weight }) => weight === 3);
  return ENTRIES.map((entry) => {
    const title = entry.title.toLowerCase();
    const text = entry.text.toLowerCase();
    let score = entry.weight;
    for (const word of words) {
      if (title === word) score += 60;
      else if (title.startsWith(word)) score += 30;
      else if (title.includes(word)) score += 20;
      else if (text.includes(word)) score += 4;
      else return { entry, score: 0 };
    }
    return { entry, score };
  })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
    .map(({ entry }) => entry);
}

export default function Search({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const results = find(query);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index]);

  return (
    <dialog
      ref={dialog}
      className="search"
      aria-label="Search the docs"
      onCancel={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!results[index]) return;
          navigate(results[index].to);
          onClose();
        }}
      >
        <SearchIcon aria-hidden />
        <input
          type="search"
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="search-results"
          aria-activedescendant={results[index] ? `result-${index}` : undefined}
          aria-label="Search"
          placeholder="Search the docs"
          enterKeyHint="go"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIndex(0);
          }}
          onKeyDown={(event) => {
            const step =
              event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
            if (!step) return;
            event.preventDefault();
            setIndex((old) =>
              Math.min(results.length - 1, Math.max(0, old + step)),
            );
          }}
        />
        <button
          type="button"
          className="icon-button"
          aria-label="Close search"
          onClick={onClose}
        >
          <X aria-hidden />
        </button>
      </form>
      {results.length === 0 ? (
        <p>
          Nothing found for “{query}”. Try one word, such as “drag” or “theme”.
        </p>
      ) : (
        <ul id="search-results" ref={list} role="listbox" aria-label="Results">
          {results.map(({ title, text, to }, i) => (
            <li
              key={to}
              id={`result-${i}`}
              role="option"
              aria-selected={i === index}
            >
              <Link
                to={to}
                tabIndex={-1}
                onClick={onClose}
                onPointerMove={() => setIndex(i)}
              >
                <strong>{title}</strong>
                <span>{text}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </dialog>
  );
}
