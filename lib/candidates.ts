import { AT_LARGE, HOUSE_SEATS, houseRaceId, isStateCode, SENATE_REGULAR, SENATE_SPECIAL, senateRaceId } from "./races";
import type { Party } from "./generated/prisma/enums";

export function normalizeName(name: string): string {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\b(MR|MRS|MS|DR|JR|SR|III|II)\b/g, "").replace(/[^A-Z0-9]+/g, " ").trim();
}
export function displayName(name: string): string {
  const [last, first] = name.split(",");
  const reordered = first ? `${first.trim()} ${last.trim()}` : last;
  return reordered.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}
export function parseParty(value: string): Party {
  const p = value.toUpperCase();
  if (/^(DEM|DFL|D$)|DEMOCRAT/.test(p)) return "DEM";
  if (/^(REP|GOP|R$)|REPUBLICAN/.test(p)) return "REP";
  if (/^(IND|NPA|NON|I$)|INDEPENDENT/.test(p)) return "IND";
  if (/^(LIB|L$)|LIBERTARIAN/.test(p)) return "LIB";
  if (/^(GRE|GRN)|GREEN/.test(p)) return "GRN";
  return "OTH";
}
export function candidateRaceId(office: string, state: string, district: string | number): string | null {
  if (!isStateCode(state)) return null;
  if (office === "S") return SENATE_REGULAR.includes(state) || SENATE_SPECIAL.includes(state) ? senateRaceId(state) : null;
  if (office !== "H") return null;
  const d = Number(district);
  if (AT_LARGE.includes(state) && [0, 1].includes(d)) return houseRaceId(state, 0);
  return Number.isInteger(d) && d >= 1 && d <= HOUSE_SEATS[state] ? houseRaceId(state, d) : null;
}
export function parseCandidate(row: string[]) {
  if (row.length !== 15) throw new Error(`cn: expected 15 columns, got ${row.length}`);
  const [fecId, rawName, party, year, state, office, district, ici] = row;
  if (year !== "2026") return null;
  const raceId = candidateRaceId(office, state, district);
  if (!raceId || !/^[HS]\d[A-Z]{2}\d{5}$/.test(fecId)) return null;
  if (!rawName.trim()) throw new Error(`cn: empty candidate name for ${fecId}`);
  return { id: `${fecId}-${raceId}`, fecId, raceId, name: displayName(rawName), party: parseParty(party), incumbent: ici === "I" };
}
/** Only a unique name match in the same contest can set a ballot flag. */
export function matchNominee<T extends { fecId: string | null; name: string; wikipediaTitle?: string | null; party: string }>(row: { name: string; fec_id?: string; wikipedia_title?: string; party: string }, candidates: T[]): T | null {
  const pool = candidates.filter((c) => c.party === row.party);
  if (row.fec_id) return candidates.find((c) => c.fecId === row.fec_id) ?? null;
  const title = row.wikipedia_title;
  const exact = pool.filter((c) => title && c.wikipediaTitle?.replaceAll(" ", "_") === title.replaceAll(" ", "_") || normalizeName(c.name) === normalizeName(row.name));
  if (exact.length === 1) return exact[0];
  const parts = normalizeName(row.name).split(" ");
  const compatible = pool.filter((c) => {
    const names = normalizeName(c.name).split(" ");
    return parts.length > 1 && names.includes(parts[0]) && names.includes(parts.at(-1)!);
  });
  return compatible.length === 1 ? compatible[0] : null;
}
