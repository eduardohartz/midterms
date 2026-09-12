// Reference data for 2026 races (plan.md "Reference data for seeding races") and the
// race id / title / ordering helpers built on it.
// Pure module: no database and no I/O, so pages, scripts, the worker and tests can all import it.

/** Election Day. Date-only strings: store as `new Date(value)` (UTC midnight) and format with `timeZone: "UTC"`. */
export const ELECTION_DAY = "2026-11-03";

/** Louisiana House runoff date, if no candidate wins a majority on November 3. */
export const LA_HOUSE_RUNOFF_DATE = "2026-12-12";

/** Georgia's general-election runoff, held if no candidate wins a majority (plan.md "After Election Day"). */
export const GA_RUNOFF_DATE = "2026-12-01";

/** The 50 states, ordered by name. */
export const STATE_NAMES = {
  AL: "Alabama",
  AK: "Alaska",
  AZ: "Arizona",
  AR: "Arkansas",
  CA: "California",
  CO: "Colorado",
  CT: "Connecticut",
  DE: "Delaware",
  FL: "Florida",
  GA: "Georgia",
  HI: "Hawaii",
  ID: "Idaho",
  IL: "Illinois",
  IN: "Indiana",
  IA: "Iowa",
  KS: "Kansas",
  KY: "Kentucky",
  LA: "Louisiana",
  ME: "Maine",
  MD: "Maryland",
  MA: "Massachusetts",
  MI: "Michigan",
  MN: "Minnesota",
  MS: "Mississippi",
  MO: "Missouri",
  MT: "Montana",
  NE: "Nebraska",
  NV: "Nevada",
  NH: "New Hampshire",
  NJ: "New Jersey",
  NM: "New Mexico",
  NY: "New York",
  NC: "North Carolina",
  ND: "North Dakota",
  OH: "Ohio",
  OK: "Oklahoma",
  OR: "Oregon",
  PA: "Pennsylvania",
  RI: "Rhode Island",
  SC: "South Carolina",
  SD: "South Dakota",
  TN: "Tennessee",
  TX: "Texas",
  UT: "Utah",
  VT: "Vermont",
  VA: "Virginia",
  WA: "Washington",
  WV: "West Virginia",
  WI: "Wisconsin",
  WY: "Wyoming",
} as const;

export type StateCode = keyof typeof STATE_NAMES;

/** State codes ordered by state name. */
export const STATE_CODES = Object.keys(STATE_NAMES) as StateCode[];

/** True for the 50 state codes (uppercase). DC and the territories elect no voting members. */
export function isStateCode(value: string): value is StateCode {
  return Object.hasOwn(STATE_NAMES, value);
}

/** Regular Senate elections (33). */
export const SENATE_REGULAR: readonly StateCode[] = [
  "AL", "AK", "AR", "CO", "DE", "GA", "ID", "IL", "IA", "KS", "KY",
  "LA", "ME", "MA", "MI", "MN", "MS", "MT", "NE", "NH", "NJ", "NM",
  "NC", "OK", "OR", "RI", "SC", "SD", "TN", "TX", "VA", "WV", "WY",
];

/** Special Senate elections (2). They are the only 2026 Senate races in these states. */
export const SENATE_SPECIAL: readonly StateCode[] = ["OH", "FL"];

/** Governor elections (36). */
export const GOVERNOR_STATES: readonly StateCode[] = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "FL", "GA", "HI", "ID", "IL",
  "IA", "KS", "ME", "MD", "MA", "MI", "MN", "NE", "NV", "NH", "NM", "NY",
  "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "VT", "WI", "WY",
];

/** House seats per state; sums to 435. */
export const HOUSE_SEATS: Readonly<Record<StateCode, number>> = {
  AL: 7, AK: 1, AZ: 9, AR: 4, CA: 52, CO: 8, CT: 5, DE: 1, FL: 28, GA: 14,
  HI: 2, ID: 2, IL: 17, IN: 9, IA: 4, KS: 4, KY: 6, LA: 6, ME: 2, MD: 8,
  MA: 9, MI: 13, MN: 8, MS: 4, MO: 8, MT: 2, NE: 3, NV: 4, NH: 2, NJ: 12,
  NM: 3, NY: 26, NC: 14, ND: 1, OH: 15, OK: 5, OR: 6, PA: 17, RI: 2, SC: 7,
  SD: 1, TN: 9, TX: 38, UT: 4, VT: 1, VA: 11, WA: 10, WV: 2, WI: 8, WY: 1,
};

/** States with one at-large House seat: district 0, id suffix "-00". */
export const AT_LARGE: readonly StateCode[] = ["AK", "DE", "ND", "SD", "VT", "WY"];

/** Seats not up in 2026 and the control thresholds. */
export const BALANCE = {
  senate: {
    seats: 100,
    holdoverRep: 31,
    holdoverDemInd: 34, // Democrats plus the independents who caucus with them
    repControl: 50, // the Vice President breaks ties
    demControl: 51,
  },
  house: {
    seats: 435,
    control: 218,
  },
} as const;

export type RaceOffice = "H" | "S" | "G";
export type RaceStage = "general" | "primary-dem" | "primary-rep" | "runoff";

/** Everything that determines a race's id and title. */
export interface RaceKey {
  office: RaceOffice;
  state: StateCode;
  district: number | null; // House only; 0 = at-large
  special: boolean;
  stage: RaceStage;
}

/** One row of the Race table, as seeded (data/races.json). */
export interface RaceRecord extends RaceKey {
  id: string;
  electionDate: string; // "YYYY-MM-DD", see ELECTION_DAY
  title: string;
}

const STAGE_SUFFIX: Record<RaceStage, string> = {
  general: "",
  "primary-dem": "-DP",
  "primary-rep": "-RP",
  runoff: "-RO",
};

/**
 * Formats a race id: "H-TX-28", "H-AK-00", "H-LA-06-DP", "H-LA-06-RP", "S-GA", "S-OH-SP", "G-AZ".
 * Pure formatting; it does not check that the race exists.
 */
export function raceId(key: RaceKey): string {
  let id = `${key.office}-${key.state}`;
  if (key.office === "H") id += "-" + String(key.district ?? 0).padStart(2, "0");
  if (key.special) id += "-SP";
  return id + STAGE_SUFFIX[key.stage];
}

/** House race id. Pass district 0 for at-large seats. */
export function houseRaceId(state: StateCode, district: number, stage: RaceStage = "general"): string {
  return raceId({ office: "H", state, district, special: false, stage });
}

/** The 2026 Senate race id for a state: "S-OH-SP" and "S-FL-SP" for the special elections, "S-GA" otherwise. */
export function senateRaceId(state: StateCode): string {
  return raceId({ office: "S", state, district: null, special: SENATE_SPECIAL.includes(state), stage: "general" });
}

export function governorRaceId(state: StateCode): string {
  return raceId({ office: "G", state, district: null, special: false, stage: "general" });
}

const RACE_ID_PATTERN = /^([HSG])-([A-Z]{2})(?:-(\d{2}))?(-SP)?(?:-(DP|RP|RO))?$/;

const SUFFIX_STAGE: Record<string, RaceStage> = { DP: "primary-dem", RP: "primary-rep", RO: "runoff" };

/**
 * Parses a race id (case-insensitive) into its parts. Returns null when the id is malformed:
 * unknown state, a House id without a district, or a Senate/governor id with one.
 * It does not check that the race exists; the Race table decides that.
 */
export function parseRaceId(id: string): RaceKey | null {
  const match = RACE_ID_PATTERN.exec(id.toUpperCase());
  if (!match) return null;
  const [, office, state, district, special, suffix] = match;
  if (!isStateCode(state)) return null;
  if ((office === "H") !== (district !== undefined)) return null;
  return {
    office: office as RaceOffice,
    state,
    district: district === undefined ? null : Number(district),
    special: special !== undefined,
    stage: suffix === undefined ? "general" : SUFFIX_STAGE[suffix],
  };
}

/** 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st, 22nd, 23rd, ... */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

const STAGE_TITLE: Record<RaceStage, string> = {
  general: "",
  "primary-dem": " — Democratic primary",
  "primary-rep": " — Republican primary",
  runoff: " — runoff",
};

/**
 * Display title: "Texas's 28th District", "Alaska's at-large district", "Texas Senate",
 * "Ohio Senate (special)", "Texas governor", "Louisiana's 6th District — Democratic primary".
 */
export function raceTitle(key: RaceKey): string {
  const name = STATE_NAMES[key.state];
  let title: string;
  if (key.office === "H") {
    title = key.district ? `${name}'s ${ordinal(key.district)} District` : `${name}'s at-large district`;
  } else if (key.office === "S") {
    title = `${name} Senate`;
  } else {
    title = `${name} governor`;
  }
  if (key.special) title += " (special)";
  return title + STAGE_TITLE[key.stage];
}

/**
 * Every 2026 race row: 435 House, 35 Senate and 36 governor contests on November 3.
 * Louisiana uses an all-party ballot; conditional runoff rows are added by an editor.
 */
export function buildRaces(): RaceRecord[] {
  const races: RaceRecord[] = [];
  const add = (key: RaceKey, electionDate: string) => {
    // Fields listed one by one so data/races.json always has the same key order.
    races.push({
      id: raceId(key),
      office: key.office,
      state: key.state,
      district: key.district,
      special: key.special,
      stage: key.stage,
      electionDate,
      title: raceTitle(key),
    });
  };

  for (const state of STATE_CODES) {
    if (SENATE_REGULAR.includes(state) || SENATE_SPECIAL.includes(state)) {
      const special = SENATE_SPECIAL.includes(state);
      add({ office: "S", state, district: null, special, stage: "general" }, ELECTION_DAY);
    }
    if (GOVERNOR_STATES.includes(state)) {
      add({ office: "G", state, district: null, special: false, stage: "general" }, ELECTION_DAY);
    }
    const districts = AT_LARGE.includes(state)
      ? [0]
      : Array.from({ length: HOUSE_SEATS[state] }, (_, i) => i + 1);
    for (const district of districts) {
      const house = { office: "H", state, district, special: false } as const;
      add({ ...house, stage: "general" }, ELECTION_DAY);
    }
  }
  return races;
}

/** The row counts the seed must produce (plan.md Phase 1). "other" is any row outside the four groups. */
export const EXPECTED_RACE_COUNTS = {
  houseGeneral: 435,
  senate: 35,
  governor: 36,
  louisianaPrimaries: 0,
  other: 0,
} as const;

export type RaceCounts = Record<keyof typeof EXPECTED_RACE_COUNTS, number>;

/** The fields countRaces and checkRaceCounts read. Race rows from Prisma satisfy it as well as RaceRecord. */
export interface CountableRace {
  id: string;
  office: string;
  state: string;
  stage: string;
}

/**
 * Counts rows by group. Senate and governor count general-stage rows only, so a runoff row
 * (which the admin may add after Election Day) lands in "other".
 */
export function countRaces(races: readonly CountableRace[]): RaceCounts {
  const counts: RaceCounts = { houseGeneral: 0, senate: 0, governor: 0, louisianaPrimaries: 0, other: 0 };
  for (const race of races) {
    if (race.stage === "general" && race.office === "H") counts.houseGeneral++;
    else if (race.stage === "general" && race.office === "S") counts.senate++;
    else if (race.stage === "general" && race.office === "G") counts.governor++;
    else if (race.office === "H" && race.state === "LA" && (race.stage === "primary-dem" || race.stage === "primary-rep")) {
      counts.louisianaPrimaries++;
    } else counts.other++;
  }
  return counts;
}

const COUNT_LABELS: Record<keyof RaceCounts, string> = {
  houseGeneral: "House general races",
  senate: "Senate races",
  governor: "governor races",
  louisianaPrimaries: "Louisiana House primary rows",
  other: "other rows",
};

/**
 * Compares rows with EXPECTED_RACE_COUNTS and checks that ids are unique.
 * Returns one message per problem, e.g. "expected 435 House general races, found 434".
 * An empty list means the counts are right.
 */
export function checkRaceCounts(races: readonly CountableRace[]): string[] {
  const counts = countRaces(races);
  const keys = Object.keys(EXPECTED_RACE_COUNTS) as (keyof RaceCounts)[];
  const problems = keys
    .filter((key) => counts[key] !== EXPECTED_RACE_COUNTS[key])
    .map((key) => `expected ${EXPECTED_RACE_COUNTS[key]} ${COUNT_LABELS[key]}, found ${counts[key]}`);
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const { id } of races) (seen.has(id) ? duplicates : seen).add(id);
  if (duplicates.size > 0) problems.push(`duplicate race ids: ${[...duplicates].join(", ")}`);
  return problems;
}

const STATE_RANK = new Map<string, number>(STATE_CODES.map((code, i) => [code, i]));
const OFFICE_RANK: Record<string, number> = { S: 0, G: 1, H: 2 };
const STAGE_RANK: Record<string, number> = { general: 0, "primary-dem": 1, "primary-rep": 2, runoff: 3 };

/** The fields compareRaces reads. Race rows from Prisma satisfy it as well as RaceRecord. */
export interface SortableRace {
  state: string;
  office: string;
  district: number | null;
  special: boolean;
  stage: string;
}

/**
 * Stable listing order: state name, then Senate, governor, House by district.
 * Within one seat: regular before special, and the general before its primaries and runoff
 * (Louisiana: H-LA-06, H-LA-06-DP, H-LA-06-RP). Use with Array.prototype.sort.
 */
export function compareRaces(a: SortableRace, b: SortableRace): number {
  return (
    (STATE_RANK.get(a.state) ?? 99) - (STATE_RANK.get(b.state) ?? 99) ||
    (OFFICE_RANK[a.office] ?? 9) - (OFFICE_RANK[b.office] ?? 9) ||
    (a.district ?? 0) - (b.district ?? 0) ||
    Number(a.special) - Number(b.special) ||
    (STAGE_RANK[a.stage] ?? 9) - (STAGE_RANK[b.stage] ?? 9)
  );
}
