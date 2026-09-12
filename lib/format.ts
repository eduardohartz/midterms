// Display formatting for money, counts, percents, dates, Eastern-time clocks and race labels.
// Pure: no DB or I/O, safe in client components. Output is en-US with plain ASCII spaces,
// so server and browser render identical strings whatever their ICU version.

import { ordinal } from "@/lib/races";

/** A number, or a Prisma Decimal (anything with toNumber). */
export type Numeric = number | { toNumber(): number };

/** A Date, an ISO string ("2026-11-03" or a full timestamp), or epoch milliseconds. */
export type DateInput = Date | string | number;

function toNumber(value: Numeric): number {
  return typeof value === "number" ? value : value.toNumber();
}

function toDate(value: DateInput): Date {
  return value instanceof Date ? value : new Date(value);
}

/** Older ICU versions put U+202F or U+00A0 before AM/PM; normalize so server and client agree. */
function plainSpaces(text: string): string {
  return text.replace(/[  ]/g, " ");
}

// --- Money ------------------------------------------------------------------

const MONEY_WHOLE = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const MONEY_CENTS = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const MONEY_COMPACT = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
});

/**
 * Short money: "$950", "$1.2K", "$12K", "$1.2M", "$123M", "$1.2B".
 * Two significant digits below 100 of a unit, whole units above; whole dollars below $1,000.
 */
export function formatMoney(value: Numeric): string {
  const n = toNumber(value);
  const dollars = Math.round(n) || 0; // `|| 0` turns -0 into 0
  if (Math.abs(dollars) < 1000) return plainSpaces(MONEY_WHOLE.format(dollars));
  return plainSpaces(MONEY_COMPACT.format(n));
}

/** Full money: "$1,234,568", or "$1,234,567.89" with `cents: true`. */
export function formatMoneyFull(value: Numeric, options: { cents?: boolean } = {}): string {
  const n = toNumber(value);
  if (options.cents) return plainSpaces(MONEY_CENTS.format(Math.round(n * 100) / 100 || 0));
  return plainSpaces(MONEY_WHOLE.format(Math.round(n) || 0));
}

// --- Counts and percents -------------------------------------------------------

const INTEGER = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** "1,234,567". Rounds to the nearest whole number. */
export function formatInteger(value: Numeric): string {
  return INTEGER.format(Math.round(toNumber(value)) || 0);
}

/** "5 races", "1 race". Pass the plural when it isn't just singular + "s". */
export function formatCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatInteger(count)} ${count === 1 ? singular : plural}`;
}

const PERCENT_FORMATS = new Map<number, Intl.NumberFormat>();

/**
 * A fraction (0..1) as a percent: formatPercent(0.624) → "62%", formatPercent(0.624, 1) → "62.4%".
 * `digits` fixes the number of decimals, so columns of percents line up.
 */
export function formatPercent(fraction: number, digits = 0): string {
  let format = PERCENT_FORMATS.get(digits);
  if (!format) {
    format = new Intl.NumberFormat("en-US", {
      style: "percent",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    PERCENT_FORMATS.set(digits, format);
  }
  // Round first so a tiny negative value prints "0%", not "-0%".
  const scale = 10 ** (digits + 2);
  return plainSpaces(format.format(Math.round(fraction * scale) / scale || 0));
}

// --- Calendar dates (stored at UTC midnight) ------------------------------------

const DATE_FORMATS = {
  short: new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" }),
  medium: new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  }),
  long: new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }),
} as const;

/**
 * A calendar date: "Nov 3" (short), "Nov 3, 2026" (medium, the default), "Tuesday, November 3, 2026" (long).
 * For date-only values stored at UTC midnight: race dates, report due dates, coverage dates.
 * Formats in UTC so they don't show a day early in U.S. time zones. For moments in time
 * (updated at, called at) use formatTimeET or formatDateTimeET.
 */
export function formatDate(value: DateInput, style: keyof typeof DATE_FORMATS = "medium"): string {
  return plainSpaces(DATE_FORMATS[style].format(toDate(value)));
}

// --- Moments in Eastern time -----------------------------------------------------

const EASTERN = "America/New_York";
const TIME_ET = new Intl.DateTimeFormat("en-US", { timeZone: EASTERN, hour: "numeric", minute: "2-digit" });
const DAY_ET = new Intl.DateTimeFormat("en-US", { timeZone: EASTERN, month: "short", day: "numeric" });
const YMD_ET = new Intl.DateTimeFormat("en-US", {
  timeZone: EASTERN,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Clock time in Eastern time: "10:42 PM ET". Handles daylight saving time. */
export function formatTimeET(value: DateInput): string {
  return `${plainSpaces(TIME_ET.format(toDate(value)))} ET`;
}

/** Day and clock time in Eastern time: "Nov 3, 10:42 PM ET". */
export function formatDateTimeET(value: DateInput): string {
  const date = toDate(value);
  return `${plainSpaces(DAY_ET.format(date))}, ${formatTimeET(date)}`;
}

/** Today's calendar date in Eastern time, as "YYYY-MM-DD". */
export function todayET(now: Date = new Date()): string {
  const parts = Object.fromEntries(YMD_ET.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Whole days from today (Eastern time) until a "YYYY-MM-DD" date: 0 on the day, negative after it. */
export function daysUntil(date: string, now: Date = new Date()): number {
  return Math.round((Date.parse(date) - Date.parse(todayET(now))) / 86_400_000);
}

// --- Race labels ----------------------------------------------------------------

const OFFICE_LABELS: Record<string, { short: string; long: string }> = {
  H: { short: "House", long: "U.S. House" },
  S: { short: "Senate", long: "U.S. Senate" },
  G: { short: "Governor", long: "Governor" },
};

/** "House", "Senate", "Governor"; long: "U.S. House", "U.S. Senate", "Governor". */
export function formatOffice(office: string, style: "short" | "long" = "short"): string {
  return OFFICE_LABELS[office]?.[style] ?? office;
}

const STAGE_LABELS: Record<string, string> = {
  general: "General election",
  "primary-dem": "Democratic primary",
  "primary-rep": "Republican primary",
  runoff: "Runoff",
};

/** "General election", "Democratic primary", "Republican primary", "Runoff". */
export function formatStage(stage: string): string {
  return STAGE_LABELS[stage] ?? stage;
}

/** House district: "28th", or "At-large" for district 0. */
export function formatDistrict(district: number): string {
  return district === 0 ? "At-large" : ordinal(district);
}

/** The fields formatRaceSummary reads; Prisma Race rows and RaceRecord both have them. */
export interface SummarizableRace {
  office: string;
  stage: string;
  special: boolean;
}

const LIST = new Intl.ListFormat("en-US", { style: "long", type: "conjunction" });

/**
 * What's on a state's ballot, in listing order:
 * "Senate, governor, and 38 House seats", "Senate (special), governor, and 15 House seats",
 * "Senate, 6 House seats, and 12 House primaries". Primaries and runoffs are counted separately
 * from the seats they belong to.
 */
export function formatRaceSummary(races: readonly SummarizableRace[]): string {
  const generals = (office: string) => races.filter((r) => r.office === office && r.stage === "general");
  const parts: string[] = [];

  const senate = generals("S");
  if (senate.length === 1) parts.push(senate[0].special ? "Senate (special)" : "Senate");
  else if (senate.length > 1) parts.push(formatCount(senate.length, "Senate race"));

  const governor = generals("G");
  if (governor.length === 1) parts.push("governor");
  else if (governor.length > 1) parts.push(formatCount(governor.length, "governor race"));

  const house = generals("H");
  if (house.length > 0) parts.push(formatCount(house.length, "House seat"));

  for (const office of ["S", "G", "H"]) {
    const others = races.filter((r) => r.office === office && r.stage !== "general");
    const primaries = others.filter((r) => r.stage.startsWith("primary")).length;
    const runoffs = others.length - primaries;
    const name = office === "G" ? "governor" : formatOffice(office);
    if (primaries > 0) parts.push(formatCount(primaries, `${name} primary`, `${name} primaries`));
    if (runoffs > 0) parts.push(formatCount(runoffs, `${name} runoff`));
  }

  const text = LIST.format(parts);
  return text.charAt(0).toUpperCase() + text.slice(1);
}
