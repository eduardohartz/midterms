import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { THEME_SCRIPT, THEME_STORAGE_KEY, themePreference } from "./theme";

describe("theme before the first paint", () => {
  it.each(["light", "dark"])("restores a saved %s preference", (saved) => {
    const dataset: Record<string, string> = {};
    runInNewContext(THEME_SCRIPT, {
      document: { documentElement: { dataset } },
      localStorage: {
        getItem: (key: string) => (key === THEME_STORAGE_KEY ? saved : null),
      },
    });
    expect(dataset.theme).toBe(saved);
  });

  it.each([null, "system", "invalid", "<script>bad</script>"])(
    "lets CSS follow the system for %s",
    (saved) => {
      const dataset: Record<string, string> = { theme: "light" };
      runInNewContext(THEME_SCRIPT, {
        document: { documentElement: { dataset } },
        localStorage: { getItem: () => saved },
      });
      expect(dataset.theme).toBeUndefined();
      expect(themePreference(saved)).toBe("system");
    },
  );

  it("works when browser storage is blocked", () => {
    const dataset: Record<string, string> = {};
    runInNewContext(THEME_SCRIPT, {
      document: { documentElement: { dataset } },
      localStorage: {
        getItem: () => {
          throw new Error("Storage denied");
        },
      },
    });
    expect(dataset.theme).toBeUndefined();
  });
});
