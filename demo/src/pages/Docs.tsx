import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { CopyButton } from "../components/Code";
import { Markdown } from "../docs/Markdown";
import { DOC_GROUPS, DOC_PAGES, getContent } from "../docs/pages";
import { usePageTitle } from "../lib/title";
import NotFound from "./NotFound";

function DocsNav({
  slug,
  onNavigate,
}: {
  slug: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="docs-nav" aria-label="Documentation">
      {DOC_GROUPS.map(({ title, pages }) => (
        <div key={title}>
          <h2>{title}</h2>
          <ul>
            {pages.map((page) => (
              <li key={page.slug}>
                <Link
                  to={`/docs/${page.slug}`}
                  aria-current={page.slug === slug ? "page" : undefined}
                  onClick={onNavigate}
                >
                  {page.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default function Docs() {
  const { slug = "" } = useParams();
  const { hash } = useLocation();
  const [isMenuOpen, setMenuOpen] = useState(false);
  const index = DOC_PAGES.findIndex((page) => page.slug === slug);
  const page = DOC_PAGES[index];
  const text = getContent(slug);
  usePageTitle(page?.title);

  useEffect(() => {
    if (!hash) return;
    // Charts above the target change its position once they are drawn.
    const go = () =>
      document
        .getElementById(decodeURIComponent(hash.slice(1)))
        ?.scrollIntoView();
    const frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [hash, slug]);

  if (!page || !text) return <NotFound />;
  const previous = DOC_PAGES[index - 1];
  const next = DOC_PAGES[index + 1];
  return (
    <div className="wrap docs">
      <details
        className="docs-menu"
        open={isMenuOpen}
        onToggle={(event) => setMenuOpen(event.currentTarget.open)}
      >
        <summary>
          {page.title}
          <ChevronDown aria-hidden />
        </summary>
        <DocsNav slug={slug} onNavigate={() => setMenuOpen(false)} />
      </details>
      <aside className="docs-side">
        <DocsNav slug={slug} />
      </aside>
      <article className="docs-article">
        <Markdown key={slug} text={text} />
        <footer>
          <CopyButton text={text} label="Copy this page as Markdown" />
          <div className="docs-pager">
            {previous ? (
              <Link to={`/docs/${previous.slug}`}>Back: {previous.title}</Link>
            ) : (
              <span />
            )}
            {next && <Link to={`/docs/${next.slug}`}>Next: {next.title}</Link>}
          </div>
        </footer>
      </article>
    </div>
  );
}
