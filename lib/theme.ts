export const THEME_STORAGE_KEY = "midterms-theme";
export type ThemePreference = "system" | "light" | "dark";

export function themePreference(value: unknown): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

// Only trusted, constant code is inserted into the document. System stays unset
// so CSS handles OS changes immediately, including when JavaScript is unavailable.
export const THEME_SCRIPT = `(function(){var t="system";try{t=localStorage.getItem("${THEME_STORAGE_KEY}")}catch(e){}if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme;})()`;
