import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Party } from "@/lib/generated/prisma/enums";
import { ON_PARTY_COLOR, PARTIES, partyColor, partyLabel, partyShort, partyTints } from "@/lib/party";

const PAPER = "#F6F7F9";

// WCAG 2 relative luminance and contrast ratio.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("PARTIES", () => {
  it("covers every Party enum value", () => {
    expect(Object.keys(PARTIES).sort()).toEqual(Object.values(Party).sort());
  });

  it("uses the plan's party colors and tints", () => {
    expect(partyColor("DEM")).toBe("#2459C7");
    expect(partyTints("DEM")).toEqual(["#6B8FDB", "#A9BFEA"]);
    expect(partyColor("REP")).toBe("#C2352B");
    expect(partyTints("REP")).toEqual(["#DB6F66", "#EDB0AB"]);
    for (const party of ["IND", "LIB", "GRN", "OTH"] as const) {
      expect(partyColor(party)).toBe("#8C6A1C");
    }
  });

  it("labels parties", () => {
    expect(partyLabel("DEM")).toBe("Democratic");
    expect(partyLabel("REP")).toBe("Republican");
    expect(PARTIES.DEM.member).toBe("Democrat");
    expect(partyShort("DEM")).toBe("D");
    expect(partyShort("REP")).toBe("R");
    expect(partyShort("IND")).toBe("I");
    expect(partyShort("OTH")).toBe("Other");
  });

  it("passes WCAG AA for text on party color and party color as text", () => {
    for (const party of Object.values(Party)) {
      expect(contrast(ON_PARTY_COLOR, partyColor(party))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(partyColor(party), PAPER)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("orders tints from strongest to lightest", () => {
    for (const party of Object.values(Party)) {
      const [strong, light] = partyTints(party);
      expect(luminance(partyColor(party))).toBeLessThan(luminance(strong));
      expect(luminance(strong)).toBeLessThan(luminance(light));
    }
  });
});

describe("design tokens", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const token = (name: string) => {
    const match = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
    return match?.[1].toUpperCase();
  };

  it("match the party colors in app/globals.css", () => {
    expect(token("dem")).toBe(PARTIES.DEM.color);
    expect(token("dem-2")).toBe(PARTIES.DEM.tints[0]);
    expect(token("dem-3")).toBe(PARTIES.DEM.tints[1]);
    expect(token("rep")).toBe(PARTIES.REP.color);
    expect(token("rep-2")).toBe(PARTIES.REP.tints[0]);
    expect(token("rep-3")).toBe(PARTIES.REP.tints[1]);
    expect(token("other")).toBe(PARTIES.OTH.color);
    expect(token("other-2")).toBe(PARTIES.OTH.tints[0]);
    expect(token("other-3")).toBe(PARTIES.OTH.tints[1]);
  });

  it("keep the plan's neutral colors", () => {
    expect(token("paper")).toBe(PAPER);
    expect(token("ink")).toBe("#16202E");
    expect(token("muted")).toBe("#5B6575");
    expect(token("rule")).toBe("#D9DEE5");
    expect(token("not-up")).toBe("#E4E7EC");
    // Secondary text must stay readable on the page background.
    expect(contrast("#5B6575", PAPER)).toBeGreaterThanOrEqual(4.5);
  });
});
