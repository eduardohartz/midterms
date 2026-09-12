import { describe, expect, it } from "vitest";
import {
  daysUntil,
  formatCount,
  formatDate,
  formatDateTimeET,
  formatDistrict,
  formatInteger,
  formatMoney,
  formatMoneyFull,
  formatOffice,
  formatPercent,
  formatRaceSummary,
  formatStage,
  formatTimeET,
  todayET,
} from "@/lib/format";
import { buildRaces, type StateCode } from "@/lib/races";

// Stands in for a Prisma Decimal.
const decimal = (value: number) => ({ toNumber: () => value });

describe("formatMoney", () => {
  it("uses whole dollars below $1,000", () => {
    expect(formatMoney(0)).toBe("$0");
    expect(formatMoney(5)).toBe("$5");
    expect(formatMoney(950)).toBe("$950");
    expect(formatMoney(0.4)).toBe("$0");
    expect(formatMoney(-0.4)).toBe("$0");
  });

  it("abbreviates thousands, millions and billions", () => {
    expect(formatMoney(999.5)).toBe("$1K");
    expect(formatMoney(1234)).toBe("$1.2K");
    expect(formatMoney(12_345)).toBe("$12K");
    expect(formatMoney(123_456)).toBe("$123K");
    expect(formatMoney(999_950)).toBe("$1M");
    expect(formatMoney(1_234_567)).toBe("$1.2M");
    expect(formatMoney(12_345_678)).toBe("$12M");
    expect(formatMoney(1_234_567_890)).toBe("$1.2B");
    expect(formatMoney(-1_234_567)).toBe("-$1.2M");
  });

  it("accepts Prisma Decimals", () => {
    expect(formatMoney(decimal(1_200_000))).toBe("$1.2M");
  });
});

describe("formatMoneyFull", () => {
  it("groups digits and rounds to whole dollars", () => {
    expect(formatMoneyFull(1_234_567.89)).toBe("$1,234,568");
    expect(formatMoneyFull(0)).toBe("$0");
    expect(formatMoneyFull(-0.2)).toBe("$0");
    expect(formatMoneyFull(-25_000)).toBe("-$25,000");
    expect(formatMoneyFull(decimal(5000))).toBe("$5,000");
  });

  it("shows cents when asked", () => {
    expect(formatMoneyFull(1_234_567.891, { cents: true })).toBe("$1,234,567.89");
    expect(formatMoneyFull(5000, { cents: true })).toBe("$5,000.00");
  });
});

describe("formatInteger and formatCount", () => {
  it("groups digits and rounds", () => {
    expect(formatInteger(1_234_567)).toBe("1,234,567");
    expect(formatInteger(12.6)).toBe("13");
    expect(formatInteger(-0.2)).toBe("0");
    expect(formatInteger(decimal(435))).toBe("435");
  });

  it("pluralizes", () => {
    expect(formatCount(1, "race")).toBe("1 race");
    expect(formatCount(40, "race")).toBe("40 races");
    expect(formatCount(0, "race")).toBe("0 races");
    expect(formatCount(12, "House primary", "House primaries")).toBe("12 House primaries");
    expect(formatCount(1500, "vote")).toBe("1,500 votes");
  });
});

describe("formatPercent", () => {
  it("formats a fraction as a whole percent by default", () => {
    expect(formatPercent(0.624)).toBe("62%");
    expect(formatPercent(1)).toBe("100%");
    expect(formatPercent(0)).toBe("0%");
    expect(formatPercent(-0.001)).toBe("0%");
  });

  it("fixes the number of decimals", () => {
    expect(formatPercent(0.624, 1)).toBe("62.4%");
    expect(formatPercent(0.62, 1)).toBe("62.0%");
    expect(formatPercent(0.8, 2)).toBe("80.00%");
  });
});

describe("formatDate", () => {
  it("formats date-only strings in UTC, so the day doesn't shift", () => {
    expect(formatDate("2026-11-03")).toBe("Nov 3, 2026");
    expect(formatDate("2026-11-03", "short")).toBe("Nov 3");
    expect(formatDate("2026-11-03", "long")).toBe("Tuesday, November 3, 2026");
    expect(formatDate("2026-12-12", "long")).toBe("Saturday, December 12, 2026");
  });

  it("formats Date objects stored at UTC midnight", () => {
    expect(formatDate(new Date("2026-12-03"), "short")).toBe("Dec 3");
    expect(formatDate(Date.UTC(2026, 10, 3))).toBe("Nov 3, 2026");
  });
});

describe("Eastern time", () => {
  it("formats clock times as ET, in daylight and standard time", () => {
    // 03:42 UTC on Nov 4 is 10:42 PM EST on Nov 3 (standard time since Nov 1).
    expect(formatTimeET("2026-11-04T03:42:00Z")).toBe("10:42 PM ET");
    // 16:05 UTC on Jul 4 is 12:05 PM EDT.
    expect(formatTimeET(new Date("2026-07-04T16:05:00Z"))).toBe("12:05 PM ET");
    expect(formatTimeET("2026-11-03T05:07:00Z")).toBe("12:07 AM ET");
  });

  it("uses only plain spaces", () => {
    expect(formatTimeET("2026-11-04T03:42:00Z")).not.toMatch(/[  ]/);
  });

  it("adds the Eastern calendar day", () => {
    expect(formatDateTimeET("2026-11-04T03:42:00Z")).toBe("Nov 3, 10:42 PM ET");
    expect(formatDateTimeET("2026-09-11T13:00:00Z")).toBe("Sep 11, 9:00 AM ET");
  });

  it("finds today's date in Eastern time", () => {
    expect(todayET(new Date("2026-11-04T03:42:00Z"))).toBe("2026-11-03");
    expect(todayET(new Date("2026-11-04T05:00:00Z"))).toBe("2026-11-04");
  });

  it("counts days until a date", () => {
    expect(daysUntil("2026-11-03", new Date("2026-09-11T14:00:00Z"))).toBe(53);
    expect(daysUntil("2026-11-03", new Date("2026-11-02T12:00:00Z"))).toBe(1);
    // Late evening on Election Day in the East is still Election Day.
    expect(daysUntil("2026-11-03", new Date("2026-11-04T03:42:00Z"))).toBe(0);
    expect(daysUntil("2026-11-03", new Date("2026-11-05T12:00:00Z"))).toBe(-2);
  });
});

describe("race labels", () => {
  it("names offices", () => {
    expect(formatOffice("H")).toBe("House");
    expect(formatOffice("S", "long")).toBe("U.S. Senate");
    expect(formatOffice("G", "long")).toBe("Governor");
    expect(formatOffice("X")).toBe("X");
  });

  it("names stages", () => {
    expect(formatStage("general")).toBe("General election");
    expect(formatStage("primary-dem")).toBe("Democratic primary");
    expect(formatStage("primary-rep")).toBe("Republican primary");
    expect(formatStage("runoff")).toBe("Runoff");
    expect(formatStage("something-new")).toBe("something-new");
  });

  it("names districts", () => {
    expect(formatDistrict(0)).toBe("At-large");
    expect(formatDistrict(1)).toBe("1st");
    expect(formatDistrict(28)).toBe("28th");
  });
});

describe("formatRaceSummary", () => {
  const races = buildRaces();
  const summary = (state: StateCode) => formatRaceSummary(races.filter((r) => r.state === state));

  it("lists Senate, governor and House seats", () => {
    expect(summary("TX")).toBe("Senate, governor, and 38 House seats");
    expect(summary("GA")).toBe("Senate, governor, and 14 House seats");
  });

  it("marks special Senate elections", () => {
    expect(summary("OH")).toBe("Senate (special), governor, and 15 House seats");
    expect(summary("FL")).toBe("Senate (special), governor, and 28 House seats");
  });

  it("capitalizes when the list starts with governor", () => {
    expect(summary("CA")).toBe("Governor and 52 House seats");
  });

  it("handles single-seat states and states with only House races", () => {
    expect(summary("AK")).toBe("Senate, governor, and 1 House seat");
    expect(summary("ND")).toBe("1 House seat");
    expect(summary("WA")).toBe("10 House seats");
  });

  it("counts Louisiana's all-party contests once", () => {
    expect(summary("LA")).toBe("Senate and 6 House seats");
  });

  it("counts runoffs", () => {
    const ga = races.filter((r) => r.state === "GA");
    const withRunoff = [...ga, { office: "S", stage: "runoff", special: false }];
    expect(formatRaceSummary(withRunoff)).toBe("Senate, governor, 14 House seats, and 1 Senate runoff");
  });

  it("returns an empty string for no races", () => {
    expect(formatRaceSummary([])).toBe("");
  });
});
