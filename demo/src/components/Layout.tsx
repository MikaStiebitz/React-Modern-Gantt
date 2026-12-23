import { Menu, Moon, Search as SearchIcon, Star, Sun, X } from "lucide-react";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, NavLink, useLocation } from "react-router";
import { setColorMode, useColorMode } from "../lib/colorMode";
import { formatStars, useStars } from "../lib/stars";

const Search = lazy(() => import("./Search"));
export const REPOSITORY = "https://github.com/MikaStiebitz/React-Modern-Gantt";
const PACKAGE = "https://www.npmjs.com/package/react-modern-gantt";

const LINKS = [
  { to: "/docs", label: "Docs" },
  { to: "/templates", label: "Templates" },
  { to: "/playground", label: "Playground" },
];

function GitHubMark() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

function NpmMark() {
  return (
    <svg viewBox="0 7.33 24 9.34" aria-hidden="true" fill="currentColor">
      <path d="M0 7.334v8h6.666v1.332H12v-1.332h12v-8H0zm6.666 6.664H5.334v-4H3.999v4H1.335V8.667h5.331v5.331zm4 0v1.336H8.001V8.667h5.334v5.332h-2.669v-.001zm12.001 0h-1.33v-4h-1.336v4h-1.335v-4h-1.33v4h-2.671V8.667h8.002v5.331zM10.665 10H12v2.667h-1.335V10z" />
    </svg>
  );
}

/** Both places where the package lives. In the bar, and in the menu of phones. */
function ProjectLinks({ className }: { className: string }) {
  const stars = useStars();
  return (
    <div className={`project-links ${className}`}>
      <a
        href={REPOSITORY}
        aria-label={
          stars === null
            ? "GitHub repository"
            : `GitHub repository, ${stars} ${stars === 1 ? "star" : "stars"}`
        }
      >
        <GitHubMark />
        {stars !== null && (
          <span className="stars" aria-hidden="true">
            <Star /> {formatStars(stars)}
          </span>
        )}
      </a>
      <a href={PACKAGE} aria-label="Package on npm">
        <NpmMark />
      </a>
    </div>
  );
}

function Header({ onSearch }: { onSearch: () => void }) {
  const mode = useColorMode();
  const { pathname } = useLocation();
  // The menu belongs to the page it was opened on, so it closes on navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const isOpen = openOn === pathname;
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenOn(null);
      toggle.current?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [isOpen]);

  return (
    <header className="site-header">
      <div className="wrap">
        <Link to="/" className="brand" aria-label="React Modern Gantt, home">
          <img src="/logo.svg" alt="" width="28" height="28" />
          <span>React Modern Gantt</span>
        </Link>
        <nav id="site-nav" aria-label="Main" data-open={isOpen}>
          {LINKS.map(({ to, label }) => (
            <NavLink key={to} to={to} onClick={() => setOpenOn(null)}>
              {label}
            </NavLink>
          ))}
          <ProjectLinks className="narrow-only" />
        </nav>
        <div className="site-tools">
          <button
            type="button"
            className="icon-button"
            onClick={onSearch}
            aria-label="Search the docs"
          >
            <SearchIcon aria-hidden />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => setColorMode(mode === "dark" ? "light" : "dark")}
            aria-label={
              mode === "dark" ? "Use light colours" : "Use dark colours"
            }
          >
            {mode === "dark" ? <Sun aria-hidden /> : <Moon aria-hidden />}
          </button>
          <ProjectLinks className="wide-only" />
          <button
            ref={toggle}
            type="button"
            className="icon-button menu-button"
            aria-expanded={isOpen}
            aria-controls="site-nav"
            aria-label={isOpen ? "Close menu" : "Open menu"}
            onClick={() => setOpenOn(isOpen ? null : pathname)}
          >
            {isOpen ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>
      </div>
      <div className="page-today" aria-hidden="true" />
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <p>React Modern Gantt is open source under the MIT licence.</p>
        <nav aria-label="Footer">
          <Link to="/docs/installation">Installation</Link>
          <Link to="/docs/props">All props</Link>
          <Link to="/docs/upgrade">Upgrade from 0.x</Link>
          <a href="/llms.txt">llms.txt</a>
          <a href={REPOSITORY}>GitHub</a>
          <a href={PACKAGE}>npm</a>
        </nav>
      </div>
    </footer>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const [isSearching, setSearching] = useState(false);
  const { pathname, hash } = useLocation();
  const main = useRef<HTMLElement>(null);
  const isFirst = useRef(true);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearching(true);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!hash) scrollTo({ top: 0, behavior: "instant" });
    // Screen readers continue at the new page. Not on the first load, though.
    if (!isFirst.current) main.current?.focus({ preventScroll: true });
    isFirst.current = false;
  }, [pathname, hash]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header onSearch={() => setSearching(true)} />
      <main id="main" ref={main} tabIndex={-1}>
        {children}
      </main>
      <Footer />
      {isSearching && (
        <Suspense>
          <Search onClose={() => setSearching(false)} />
        </Suspense>
      )}
    </>
  );
}
