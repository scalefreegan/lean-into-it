import { useSyncExternalStore } from "react";

// Light or dark: as the system is, or as the learner chose with the header's
// switch (ThemeSwitch.tsx). The choice is this browser's, kept in
// localStorage. What is shown is data-theme on <html>, which index.css's
// colours follow.

export const THEMES = ["light", "auto", "dark"] as const;
export type Theme = (typeof THEMES)[number];

const KEY = "lean-into-it:theme";
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

function kept(): Theme {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "auto";
  } catch {
    return "auto"; // storage is off: the choice lasts as long as the page
  }
}

let theme = kept();

function apply() {
  const root = document.documentElement;
  root.dataset.theme = theme === "auto" ? (systemDark.matches ? "dark" : "light") : theme;
  // The browser bar takes the header's colour.
  const panel = getComputedStyle(root).getPropertyValue("--panel").trim();
  if (panel) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", panel);
}

function show(next: Theme) {
  theme = next;
  apply();
  for (const changed of listeners) changed();
}

/** Show the kept choice, and follow the system and the app's other tabs. Called once, before the first render. */
export function startTheme() {
  apply();
  systemDark.addEventListener("change", apply);
  window.addEventListener("storage", (e) => {
    if (e.key === KEY || e.key === null) show(kept());
  });
}

export function setTheme(next: Theme) {
  try {
    if (next === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // Not kept; still shown.
  }
  show(next);
}

const subscribe = (changed: () => void) => {
  listeners.add(changed);
  return () => listeners.delete(changed);
};

export const useTheme = (): Theme => useSyncExternalStore(subscribe, () => theme);
