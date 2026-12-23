import { useEffect, useState } from "react";

const SOURCE = "https://api.github.com/repos/MikaStiebitz/React-Modern-Gantt";
const KEY = "stars";

const isCount = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0;

function readStored(): number | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return isCount(value) ? value : null;
  } catch {
    return null;
  }
}

let request: Promise<number | null> | null = null;

/** Asked once per visit. GitHub allows 60 requests an hour without a login. */
function loadStars(): Promise<number | null> {
  request ??= fetch(SOURCE)
    .then((response) => (response.ok ? response.json() : null))
    .then((data: { stargazers_count?: unknown } | null) => {
      const count = data?.stargazers_count;
      if (!isCount(count)) return null;
      try {
        sessionStorage.setItem(KEY, String(count));
      } catch {
        // Private windows may refuse. The number is still shown.
      }
      return count;
    })
    // Without the number, the link is still there.
    .catch(() => null);
  return request;
}

/** Stars of the repository, or null until they are known. */
export function useStars(): number | null {
  const [stars, setStars] = useState(readStored);
  useEffect(() => {
    if (stars !== null) return;
    let isCurrent = true;
    loadStars().then((count) => isCurrent && setStars(count));
    return () => {
      isCurrent = false;
    };
  }, [stars]);
  return stars;
}

export const formatStars = (count: number) =>
  new Intl.NumberFormat("en", { notation: "compact" }).format(count);
