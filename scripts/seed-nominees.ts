import { mkdir, readFile, writeFile } from "node:fs/promises";
import { prisma } from "../lib/db";
import { AT_LARGE, STATE_CODES, STATE_NAMES, SENATE_REGULAR, SENATE_SPECIAL, GOVERNOR_STATES, senateRaceId, governorRaceId } from "../lib/races";
import { matchNominee } from "../lib/candidates";
import { extractNominees, wikipediaHtml, wikipediaUrl, type NomineeRow } from "../worker/sources/wikipedia";
import { readCsv, writeCsv } from "./csv";

await mkdir(".cache/wikipedia", { recursive: true });
const candidates = await prisma.candidate.findMany();
const overrides = await readCsv("data/nominee-overrides.csv");
const rows: NomineeRow[] = [];
const errors: string[] = [];
try {
  for (const state of STATE_CODES) {
    const name = STATE_NAMES[state].replaceAll(" ", "_");
    const pages: [string, string | null][] = [[`2026_United_States_House_of_Representatives_election${AT_LARGE.includes(state) ? "" : "s"}_in_${name}`, null]];
    if (SENATE_REGULAR.includes(state) || SENATE_SPECIAL.includes(state)) pages.push([`2026_United_States_Senate_${SENATE_SPECIAL.includes(state) ? "special_" : ""}election_in_${name}`, senateRaceId(state)]);
    if (GOVERNOR_STATES.includes(state)) pages.push([`2026_${name}_gubernatorial_election`, governorRaceId(state)]);
    for (const [title, race] of pages) {
      try {
        const path = `.cache/wikipedia/${title}.html`;
        const html = await readFile(path, "utf8").catch(async () => { const h = await wikipediaHtml(title); await writeFile(path, h); return h; });
        const extracted = extractNominees(html, state, race, wikipediaUrl(title));
        for (const row of extracted) {
          const override = overrides.find((o) => o.race_id === row.race_id && o.name === row.name);
          if (override) row.fec_id = override.fec_id;
          const match = matchNominee(row, candidates.filter((c) => c.raceId === row.race_id));
          if (match?.fecId) row.fec_id = match.fecId;
          else if (!row.race_id.startsWith("G-")) errors.push(`Unmatched: ${row.race_id} ${row.name}`);
          rows.push(row);
        }
        console.log(`${state} ${race ?? "House"}: ${extracted.length} explicitly labeled nominees`);
      } catch (e) { errors.push(`${title}: ${e instanceof Error ? e.message : "failed"}`); }
    }
  }
  const fields = ["race_id", "name", "party", "fec_id", "wikipedia_title", "source_url"];
  await writeCsv("data/nominees.csv", fields, rows.filter((r) => !r.race_id.startsWith("G-")));
  await writeCsv("data/governors.csv", fields, rows.filter((r) => r.race_id.startsWith("G-")));
  const covered = new Set(rows.map((r) => r.race_id));
  const missing = (await prisma.race.findMany({ where: { stage: "general" } })).filter((r) => !covered.has(r.id)).map((r) => `No confirmed nominee extracted: ${r.id}`);
  await writeFile("data/nominee-review.txt", [...errors, ...missing].join("\n") + "\n");
  console.log(`${rows.length} rows; ${errors.length} exceptions; ${missing.length} races for review. See data/nominee-review.txt.`);
} finally { await prisma.$disconnect(); }
