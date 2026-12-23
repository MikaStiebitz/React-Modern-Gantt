import { useSyncExternalStore } from "react";

export type ColorMode = "light" | "dark";

const listeners = new Set<() => void>();
const root = document.documentElement;
const read = () => (root.dataset.mode === "dark" ? "dark" : "light");

function apply(mode: ColorMode) {
  root.dataset.mode = mode;
  listeners.forEach((listener) => listener());
}

/** Follows the system until someone chooses a mode. */
matchMedia("(prefers-color-scheme: dark)").addEventListener(
  "change",
  (event) => {
    if (!localStorage.getItem("color-mode"))
      apply(event.matches ? "dark" : "light");
  },
);

export function setColorMode(mode: ColorMode) {
  localStorage.setItem("color-mode", mode);
  apply(mode);
}

export function useColorMode(): ColorMode {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, read);
}
