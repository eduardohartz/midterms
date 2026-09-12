import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AT_LARGE,
  BALANCE,
  ELECTION_DAY,
  EXPECTED_RACE_COUNTS,
  GA_RUNOFF_DATE,
  GOVERNOR_STATES,
  HOUSE_SEATS,
  LA_HOUSE_RUNOFF_DATE,
  SENATE_REGULAR,
  SENATE_SPECIAL,
  STATE_CODES,
  STATE_NAMES,
  buildRaces,
  checkRaceCounts,
  compareRaces,
  countRaces,
  governorRaceId,
  houseRaceId,
  ordinal,
  parseRaceId,
  raceId,
  raceTitle,
  senateRaceId,
} from "@/lib/races";

describe("reference data", () => {
  it("has 435 House seats across 50 states", () => {
    expect(STATE_CODES).toHaveLength(50);
    expect(Object.keys(HOUSE_SEATS)).toHaveLength(50);
    expect(Object.values(HOUSE_SEATS).reduce((sum, n) => sum + n, 0)).toBe(435);
    expect(BALANCE.house.seats).toBe(435);
  });

  it("has 33 regular and 2 special Senate races, and 36 governor races", () => {
    expect(new Set(SENATE_REGULAR).size).toBe(33);
    expect(SENATE_SPECIAL).toEqual(["OH", "FL"]);
    expect(SENATE_REGULAR.some((st) => SENATE_SPECIAL.includes(st))).toBe(false);
    expect(new Set(GOVERNOR_STATES).size).toBe(36);
  });

  it("gives each at-large state exactly one seat", () => {
    for (const st of AT_LARGE) expect(HOUSE_SEATS[st]).toBe(1);
    const oneSeat = STATE_CODES.filter((st) => HOUSE_SEATS[st] === 1);
    expect([...oneSeat].sort()).toEqual([...AT_LARGE].sort());
  });

  it("adds up to 100 senators", () => {
    const up = SENATE_REGULAR.length + SENATE_SPECIAL.length;
    expect(BALANCE.senate.holdoverRep + BALANCE.senate.holdoverDemInd + up).toBe(BALANCE.senate.seats);
  });

  it("orders states by name", () => {
    const names = STATE_CODES.map((st) => STATE_NAMES[st]);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en")));
    expect(STATE_CODES[0]).toBe("AL");
    expect(STATE_CODES.at(-1)).toBe("WY");
  });
});

describe("race ids", () => {
  it("formats the plan's examples", () => {
    expect(houseRaceId("TX", 28)).toBe("H-TX-28");
    expect(houseRaceId("AK", 0)).toBe("H-AK-00");
    expect(houseRaceId("LA", 6, "primary-dem")).toBe("H-LA-06-DP");
    expect(houseRaceId("LA", 6, "primary-rep")).toBe("H-LA-06-RP");
    expect(senateRaceId("GA")).toBe("S-GA");
    expect(senateRaceId("OH")).toBe("S-OH-SP");
    expect(senateRaceId("FL")).toBe("S-FL-SP");
    expect(governorRaceId("AZ")).toBe("G-AZ");
  });

  it("gives at-large seats district 0 and the -00 suffix", () => {
    for (const st of AT_LARGE) expect(houseRaceId(st, 0)).toBe(`H-${st}-00`);
    expect(AT_LARGE.map((st) => houseRaceId(st, 0))).toEqual([
      "H-AK-00",
      "H-DE-00",
      "H-ND-00",
      "H-SD-00",
      "H-VT-00",
      "H-WY-00",
    ]);
  });

  it("parses ids back into their parts", () => {
    expect(parseRaceId("H-LA-06-DP")).toEqual({
      office: "H",
      state: "LA",
      district: 6,
      special: false,
      stage: "primary-dem",
    });
    expect(parseRaceId("s-oh-sp")).toEqual({
      office: "S",
      state: "OH",
      district: null,
      special: true,
      stage: "general",
    });
    expect(parseRaceId("H-AK-00")?.district).toBe(0);
    expect(parseRaceId("S-GA-RO")?.stage).toBe("runoff");
    for (const bad of ["H-TX", "S-GA-01", "H-XX-01", "G-AZ-DP-SP", "TX-28", "H-TX-8", "H-DC-00", ""]) {
      expect(parseRaceId(bad)).toBeNull();
    }
  });
});

describe("titles", () => {
  it("uses correct ordinal suffixes", () => {
    const got = [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 52, 101, 111].map(ordinal);
    expect(got).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "52nd", "101st", "111th"]);
  });

  it("matches the plan's wording", () => {
    const title = (id: string) => raceTitle(parseRaceId(id)!);
    expect(title("H-TX-28")).toBe("Texas's 28th District");
    expect(title("H-AK-00")).toBe("Alaska's at-large district");
    expect(title("S-TX")).toBe("Texas Senate");
    expect(title("S-OH-SP")).toBe("Ohio Senate (special)");
    expect(title("G-TX")).toBe("Texas governor");
    expect(title("H-LA-06-DP")).toBe("Louisiana's 6th District — Democratic primary");
    expect(title("H-LA-06-RP")).toBe("Louisiana's 6th District — Republican primary");
  });

  it("titles every seeded race", () => {
    const byId = new Map(buildRaces().map((r) => [r.id, r.title]));
    expect(byId.get("H-CA-52")).toBe("California's 52nd District");
    expect(byId.get("H-NY-21")).toBe("New York's 21st District");
    expect(byId.get("H-TX-13")).toBe("Texas's 13th District");
    expect(byId.get("H-MA-03")).toBe("Massachusetts's 3rd District");
    expect(byId.get("H-WY-00")).toBe("Wyoming's at-large district");
    expect(byId.get("S-FL-SP")).toBe("Florida Senate (special)");
    expect(byId.get("G-NH")).toBe("New Hampshire governor");
    expect(byId.get("H-LA-01")).toBe("Louisiana's 1st District");
  });
});

describe("buildRaces", () => {
  const races = buildRaces();
  const byId = new Map(races.map((r) => [r.id, r]));

  it("builds every race once", () => {
    expect(races).toHaveLength(506);
    const general = races.filter((r) => r.stage === "general");
    expect(general.filter((r) => r.office === "H")).toHaveLength(435);
    expect(races.filter((r) => r.office === "S")).toHaveLength(35);
    expect(races.filter((r) => r.office === "G")).toHaveLength(36);
    expect(races.filter((r) => r.stage !== "general")).toHaveLength(0);
    expect(new Set(races.map((r) => r.id)).size).toBe(races.length);
  });

  it("numbers each state's districts 1 to N, or 0 for at-large states", () => {
    for (const st of STATE_CODES) {
      const districts = races
        .filter((r) => r.office === "H" && r.state === st && r.stage === "general")
        .map((r) => r.district);
      const expected = AT_LARGE.includes(st) ? [0] : Array.from({ length: HOUSE_SEATS[st] }, (_, i) => i + 1);
      expect(districts, st).toEqual(expected);
    }
  });

  it("gives at-large states one House row, H-XX-00, and no numbered districts", () => {
    for (const st of AT_LARGE) {
      const house = races.filter((r) => r.office === "H" && r.state === st);
      expect(house.map((r) => r.id)).toEqual([`H-${st}-00`]);
      expect(house[0]).toMatchObject({ district: 0, stage: "general", special: false, electionDate: ELECTION_DAY });
    }
    expect(byId.has("H-AK-01")).toBe(false);
    expect(byId.has("H-MT-00")).toBe(false);
  });

  it("marks the Ohio and Florida Senate races special, and no others", () => {
    const senate = races.filter((r) => r.office === "S");
    expect(senate.filter((r) => r.special).map((r) => r.id)).toEqual(["S-FL-SP", "S-OH-SP"]);
    expect(byId.get("S-OH-SP")).toMatchObject({ state: "OH", special: true, stage: "general", electionDate: ELECTION_DAY });
    expect(byId.get("S-FL-SP")).toMatchObject({ state: "FL", special: true, stage: "general", electionDate: ELECTION_DAY });
    expect(byId.has("S-OH")).toBe(false);
    expect(byId.has("S-FL")).toBe(false);
    for (const r of senate) expect(r.id).toBe(senateRaceId(r.state));
    expect(races.filter((r) => r.office !== "S" && r.special)).toEqual([]);
  });

  it("puts Louisiana on one November ballot with a conditional December runoff", () => {
    for (let district = 1; district <= 6; district++) {
      const id = houseRaceId("LA", district);
      expect(byId.get(id)).toMatchObject({ stage: "general", electionDate: ELECTION_DAY, district });
      expect(byId.has(`${id}-DP`)).toBe(false);
      expect(byId.has(`${id}-RP`)).toBe(false);
    }
    expect(LA_HOUSE_RUNOFF_DATE).toBe("2026-12-12");
    expect(races.every((r) => r.electionDate === ELECTION_DAY)).toBe(true);
  });

  it("puts Georgia's possible runoff on Dec 1, four weeks after Election Day", () => {
    expect(GA_RUNOFF_DATE).toBe("2026-12-01");
    expect(Date.parse(GA_RUNOFF_DATE) - Date.parse(ELECTION_DAY)).toBe(28 * 86_400_000);
  });

  it("builds ids and titles from each row's own fields", () => {
    for (const r of races) {
      const key = { office: r.office, state: r.state, district: r.district, special: r.special, stage: r.stage };
      expect(r.id).toBe(raceId(key));
      expect(parseRaceId(r.id)).toEqual(key);
      expect(r.title).toBe(raceTitle(key));
    }
  });

  it("is already in listing order", () => {
    expect([...races].sort(compareRaces).map((r) => r.id)).toEqual(races.map((r) => r.id));
  });

  it("lists states by name, then Senate, governor, House by district", () => {
    const stateOrder = [...new Set(races.map((r) => r.state))];
    expect(stateOrder).toEqual(STATE_CODES);
    const tx = races.filter((r) => r.state === "TX").map((r) => r.id);
    expect(tx.slice(0, 4)).toEqual(["S-TX", "G-TX", "H-TX-01", "H-TX-02"]);
    expect(tx.at(-1)).toBe("H-TX-38");
    expect(tx).toHaveLength(40);
    const la = races.filter((r) => r.state === "LA").map((r) => r.id);
    expect(la.slice(0, 5)).toEqual(["S-LA", "H-LA-01", "H-LA-02", "H-LA-03", "H-LA-04"]);
    expect(races.slice(0, 3).map((r) => r.id)).toEqual(["S-AL", "G-AL", "H-AL-01"]);
    expect(races.at(-1)?.id).toBe("H-WY-00");
  });

  it("sorts Prisma-shaped rows back into listing order", () => {
    const rows = races.map((r) => ({ ...r, electionDate: new Date(r.electionDate) }));
    // A fixed shuffle, so the test is deterministic.
    const shuffled = rows.map((r, i) => ({ r, k: (i * 7919) % rows.length })).sort((a, b) => a.k - b.k).map((x) => x.r);
    expect(shuffled.map((r) => r.id)).not.toEqual(races.map((r) => r.id));
    expect(shuffled.sort(compareRaces).map((r) => r.id)).toEqual(races.map((r) => r.id));
    const nextToEachOther = [byId.get("S-OH-SP")!, { ...byId.get("S-OH-SP")!, special: false }];
    expect(nextToEachOther.sort(compareRaces).map((r) => r.special)).toEqual([false, true]);
  });
});

describe("race count checks", () => {
  const races = buildRaces();

  it("accepts the seeded rows", () => {
    expect(countRaces(races)).toEqual(EXPECTED_RACE_COUNTS);
    expect(checkRaceCounts(races)).toEqual([]);
  });

  it("reports a missing House seat", () => {
    const missing = races.filter((r) => r.id !== "H-TX-28");
    expect(checkRaceCounts(missing)).toEqual(["expected 435 House general races, found 434"]);
  });

  it("reports a missing Senate, governor row", () => {
    expect(checkRaceCounts(races.filter((r) => r.id !== "S-OH-SP"))).toEqual(["expected 35 Senate races, found 34"]);
    expect(checkRaceCounts(races.filter((r) => r.id !== "G-AZ"))).toEqual(["expected 36 governor races, found 35"]);

  });

  it("reports rows outside the four groups and duplicate ids", () => {
    const runoff = { id: "S-GA-RO", office: "S", state: "GA", stage: "runoff" };
    expect(checkRaceCounts([...races, runoff])).toEqual(["expected 0 other rows, found 1"]);
    const txPrimary = { id: "H-TX-28-DP", office: "H", state: "TX", stage: "primary-dem" };
    expect(checkRaceCounts([...races, txPrimary])).toEqual(["expected 0 other rows, found 1"]);
    const doubled = [...races.filter((r) => r.id !== "H-TX-27"), { ...races.find((r) => r.id === "H-TX-28")! }];
    expect(checkRaceCounts(doubled)).toEqual(["duplicate race ids: H-TX-28"]);
  });
});

describe("data/races.json", () => {
  it("matches buildRaces (run pnpm seed:races after changing lib/races.ts)", () => {
    const file = readFileSync(new URL("../data/races.json", import.meta.url), "utf8");
    expect(file).toBe(JSON.stringify(buildRaces(), null, 2) + "\n");
  });
});
