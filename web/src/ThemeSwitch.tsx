import type { ReactNode } from "react";
import { setTheme, THEMES, useTheme, type Theme } from "./theme.ts";
import { cx } from "./ui.tsx";

const SHOWN: Record<Theme, { label: string; title: string; icon: ReactNode }> = {
  light: {
    label: "Light",
    title: "Light",
    icon: (
      <>
        <circle cx="10" cy="10" r="3.5" fill="currentColor" />
        <path d="M10 1.8v2M10 16.2v2M1.8 10h2M16.2 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M4.2 15.8l1.4-1.4M14.4 5.6l1.4-1.4" />
      </>
    ),
  },
  auto: {
    label: "Auto",
    title: "Auto: as this device is set",
    icon: (
      <>
        <circle cx="10" cy="10" r="7" />
        <path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor" />
      </>
    ),
  },
  dark: { label: "Dark", title: "Dark", icon: <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7z" fill="currentColor" /> },
};

/** The header's light/dark switch: all three choices in view, the one in use
 *  filled in. Radio buttons, so the arrow keys move between them. The words
 *  give way to the icons where the header is short of room. Larger under a finger. */
export function ThemeSwitch() {
  const theme = useTheme();
  return (
    <fieldset data-theme-switch={theme} className="flex shrink-0 rounded-lg border border-line-strong p-0.5">
      <legend className="sr-only">Light or dark</legend>
      {THEMES.map((t) => (
        <label
          key={t}
          title={SHOWN[t].title}
          className={cx(
            "relative flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 sm:px-2 pointer-coarse:py-2 pointer-coarse:min-[22.5rem]:px-2.5 text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
            t === theme ? "bg-accent text-accent-ink" : "text-fg-2 hover:bg-raised",
          )}
        >
          <input type="radio" name="theme" value={t} checked={t === theme} onChange={() => setTheme(t)} className="sr-only" />
          <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            {SHOWN[t].icon}
          </svg>
          <span className="sr-only @5xl:not-sr-only">{SHOWN[t].label}</span>
        </label>
      ))}
    </fieldset>
  );
}
