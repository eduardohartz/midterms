"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  THEME_STORAGE_KEY,
  themePreference,
  type ThemePreference,
} from "@/lib/theme";

const CHANGE_EVENT = "midterms-theme-change";
let preference: ThemePreference | undefined;

function readPreference() {
  if (preference) return preference;
  try {
    return themePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

function applyPreference(value: ThemePreference) {
  if (value === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = value;
}

function subscribe(onChange: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    preference = undefined;
    applyPreference(readPreference());
    onChange();
  };
  window.addEventListener("storage", sync);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function ThemeSelect() {
  const selected = useSyncExternalStore(
    subscribe,
    readPreference,
    () => "system",
  );
  useEffect(() => {
    const current = readPreference();
    applyPreference(current);
    // Match mobile browser chrome to the resolved theme, including OS changes.
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateChrome = () => {
      const dark =
        current === "dark" || (current === "system" && media.matches);
      document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
        meta.setAttribute("content", dark ? "#141b25" : "#f6f7f9");
      });
    };
    updateChrome();
    media.addEventListener("change", updateChrome);
    return () => media.removeEventListener("change", updateChrome);
  }, [selected]);

  return (
    <label className="flex shrink-0 items-center gap-2 text-sm text-muted">
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <circle cx="12" cy="12" r="8" />
        <path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" stroke="none" />
      </svg>
      <span className="sr-only">Color theme</span>
      <select
        value={selected}
        onChange={(event) => {
          preference = themePreference(event.target.value);
          applyPreference(preference);
          try {
            localStorage.setItem(THEME_STORAGE_KEY, preference);
          } catch {
            /* Keep the choice for this visit. */
          }
          window.dispatchEvent(new Event(CHANGE_EVENT));
        }}
        className="min-h-11 rounded-md border border-control bg-surface px-2 text-base text-ink"
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
