// Party labels and colors, keyed by the Prisma Party enum. Pure: no DB or I/O, safe in client components.
// The hex values repeat the tokens in app/globals.css; lib/party.test.ts checks that they match.

import type { Party } from "@/lib/generated/prisma/enums";

export interface PartyInfo {
  /** Adjective, for legends and contests: "Democratic", as in "Democratic primary". */
  label: string;
  /** A candidate's party: "Jon Ossoff, Democrat". */
  member: string;
  /** Compact form for tables and "Jon Ossoff (D)". */
  short: string;
  /** Full-strength color. White text on it passes WCAG AA, and so does the color as text on paper. */
  color: string;
  /** Lighter steps of `color`, strongest first, for lean and margin scales. Use ink text on them. */
  tints: readonly [string, string];
}

const DEM = { color: "#2459C7", tints: ["#6B8FDB", "#A9BFEA"] } as const;
const REP = { color: "#C2352B", tints: ["#DB6F66", "#EDB0AB"] } as const;
// The plan gives Other one color; its tints use the same white mix as the Dem and Rep tints.
const OTHER = { color: "#8C6A1C", tints: ["#B29B67", "#D3C6A9"] } as const;

export const PARTIES: Readonly<Record<Party, PartyInfo>> = {
  DEM: { label: "Democratic", member: "Democrat", short: "D", ...DEM },
  REP: { label: "Republican", member: "Republican", short: "R", ...REP },
  IND: { label: "Independent", member: "Independent", short: "I", ...OTHER },
  LIB: { label: "Libertarian", member: "Libertarian", short: "L", ...OTHER },
  GRN: { label: "Green", member: "Green", short: "G", ...OTHER },
  OTH: {
    label: "Other party",
    member: "Other party",
    short: "Other",
    ...OTHER,
  },
};

/** Text color for labels drawn on top of `partyColor`. */
export const ON_PARTY_COLOR = "#FFFFFF";

/** "Democratic", "Republican", "Independent", ... */
export function partyLabel(party: Party): string {
  return PARTIES[party].label;
}

/** "D", "R", "I", "L", "G", "Other". */
export function partyShort(party: Party): string {
  return PARTIES[party].short;
}

/** Full-strength party color as a hex string. Independents and third parties share the Other color. */
export function partyColor(party: Party): string {
  return PARTIES[party].color;
}

/** The two lighter steps of the party color, strongest first. */
export function partyTints(party: Party): readonly [string, string] {
  return PARTIES[party].tints;
}

/** Theme-aware label color; chart fills retain their fixed party scale. */
export function partyTextColor(party: Party): string {
  return `var(--color-${party === "DEM" ? "dem" : party === "REP" ? "rep" : "other"}-text)`;
}
