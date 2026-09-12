// Builds data/races.json from the reference data in lib/races.ts and upserts every Race row
// (plan.md Phase 1, step 3). Usage: pnpm seed:races
//
// Idempotent: rows that already match are left alone, so a second run writes nothing.
// Exits non-zero with a message, before writing anything, unless the reference data gives
// 435 House general races, 35 Senate races, 36 governor races and no Louisiana House primary
// rows. After writing it checks the Race table the same way. It never deletes rows: runoff rows
// the admin added are left alone, and any other row not in data/races.json is reported as an error.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { prisma } from "@/lib/db";
import type { Race } from "@/lib/generated/prisma/client";
import { buildRaces, checkRaceCounts, countRaces, type RaceRecord } from "@/lib/races";

const JSON_PATH = new URL("../data/races.json", import.meta.url);

function readFileOrEmpty(path: URL): string {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

function toRow(race: RaceRecord) {
  return {
    office: race.office,
    state: race.state,
    district: race.district,
    special: race.special,
    stage: race.stage,
    electionDate: new Date(race.electionDate), // UTC midnight
    title: race.title,
  };
}

function matches(row: Race, race: RaceRecord): boolean {
  return (
    row.office === race.office &&
    row.state === race.state &&
    row.district === race.district &&
    row.special === race.special &&
    row.stage === race.stage &&
    row.electionDate.toISOString().slice(0, 10) === race.electionDate &&
    row.title === race.title
  );
}

function fail(message: string, problems: string[]): void {
  console.error(`seed-races: ${message}`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exitCode = 1;
}

async function main(): Promise<void> {
  const races = buildRaces();
  const problems = checkRaceCounts(races);
  if (problems.length > 0) {
    fail("the reference data in lib/races.ts is wrong; nothing was written.", problems);
    return;
  }

  const json = JSON.stringify(races, null, 2) + "\n";
  const jsonChanged = readFileOrEmpty(JSON_PATH) !== json;
  if (jsonChanged) {
    mkdirSync(new URL(".", JSON_PATH), { recursive: true });
    writeFileSync(JSON_PATH, json);
  }

  const existing = new Map((await prisma.race.findMany()).map((row) => [row.id, row]));
  const toWrite = races.filter((race) => {
    const row = existing.get(race.id);
    return row === undefined || !matches(row, race);
  });
  await prisma.$transaction(
    toWrite.map((race) =>
      prisma.race.upsert({
        where: { id: race.id },
        create: { id: race.id, ...toRow(race) },
        update: toRow(race),
      }),
    ),
  );
  const created = toWrite.filter((race) => !existing.has(race.id)).length;

  // Check what is in the table now, not just what was sent.
  const seededIds = new Set(races.map((race) => race.id));
  const rows = (await prisma.race.findMany({ select: { id: true, office: true, state: true, stage: true } }))
    .filter((row) => row.stage !== "runoff");
  const tableProblems = checkRaceCounts(rows);
  const unknown = rows.filter((row) => !seededIds.has(row.id)).map((row) => row.id);
  if (unknown.length > 0) tableProblems.push(`rows not in data/races.json: ${unknown.join(", ")}`);
  if (tableProblems.length > 0) {
    fail("the Race table does not match data/races.json.", tableProblems);
    return;
  }

  const counts = countRaces(rows);
  console.log(`data/races.json: ${jsonChanged ? "written" : "unchanged"} (${races.length} races)`);
  console.log(
    `Race table: ${created} created, ${toWrite.length - created} updated, ${races.length - toWrite.length} unchanged`,
  );
  console.log(`  House general races           ${counts.houseGeneral}`);
  console.log(`  Senate races                  ${counts.senate}`);
  console.log(`  Governor races                ${counts.governor}`);
  console.log(`  Louisiana House primary rows  ${counts.louisianaPrimaries}`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
