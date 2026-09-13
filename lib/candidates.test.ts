import { describe, expect, it } from "vitest";
import { candidateRaceId, matchNominee, parseCandidate } from "./candidates";
import { dollars } from "../worker/sources/bulk";
import { extractNominees } from "../worker/sources/wikipedia";
import { readFileSync } from "node:fs";
describe("candidate imports", () => {
  it("maps current races and excludes other cycles and nonvoting districts", () => {
    expect(candidateRaceId("S", "OH", "00")).toBe("S-OH-SP");
    expect(candidateRaceId("S", "FL", "00")).toBe("S-FL-SP");
    expect(candidateRaceId("H", "AK", "01")).toBe("H-AK-00");
    expect(candidateRaceId("H", "TX", "28")).toBe("H-TX-28");
    expect(candidateRaceId("H", "TX", "99")).toBeNull();
    expect(candidateRaceId("H", "DC", "00")).toBeNull();
    expect(candidateRaceId("S", "CA", "00")).toBeNull();
    const row = "S6GA00205|OSSOFF, JON|DEM|2026|GA|S|00|I|C|C00583750|||||".split("|");
    expect(parseCandidate(row)).toMatchObject({ raceId: "S-GA", name: "Jon Ossoff", incumbent: true, party: "DEM" });
    row[3] = "2032"; expect(parseCandidate(row)).toBeNull();
    expect(() => parseCandidate(["bad"])).toThrow();
  });
  it("accepts fractional dollar and negative FEC corrections, rejects invalid amounts", () => {
    expect(dollars(".09")).toBe("0.09"); expect(dollars("-.04")).toBe("-0.04");
    expect(() => dollars("NaN")).toThrow(); expect(() => dollars("1,000")).toThrow();
  });
  it("refuses ambiguous name matches and mismatched parties", () => {
    const cs = [{ name: "John A Smith", fecId: "one", party: "DEM" }, { name: "John B Smith", fecId: "two", party: "DEM" }];
    expect(matchNominee({ name: "John Smith", party: "DEM" }, cs)).toBeNull();
    expect(matchNominee({ name: "John Smith", party: "DEM", fec_id: "one" }, cs)?.fecId).toBe("one");
    expect(matchNominee({ name: "John A Smith", party: "REP" }, cs)).toBeNull();
  });
  it("extracts the recorded Georgia nominees without defeated primary candidates", () => {
    const rows = extractNominees(readFileSync("fixtures/wikipedia.html", "utf8"), "GA", "S-GA", "https://en.wikipedia.org/wiki/2026_United_States_Senate_election_in_Georgia");
    expect(rows.map((r) => [r.name, r.party])).toEqual([["Jon Ossoff", "DEM"], ["Mike Collins", "REP"]]);
  });
});
