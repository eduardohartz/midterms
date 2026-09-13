import { prisma } from "../lib/db";
import { matchNominee, parseParty } from "../lib/candidates";
import { readCsv } from "./csv";

try {
  const rows = [...await readCsv("data/nominees.csv"), ...await readCsv("data/governors.csv")];
  const all = await prisma.candidate.findMany();
  const unmatched: string[] = [];
  const updates: { id: string; name: string; wikipediaTitle: string | null; party: import("../lib/generated/prisma/enums").Party }[] = [];
  const governors: { id: string; raceId: string; name: string; party: import("../lib/generated/prisma/enums").Party; nominee: boolean; wikipediaTitle: string | null }[] = [];
  for (const row of rows) {
    const race = await prisma.race.findUnique({ where: { id: row.race_id } });
    if (!race || !row.name?.trim() || !/^https:\/\//.test(row.source_url)) throw new Error(`Invalid reviewed nominee: ${row.race_id} ${row.name}`);
    if (race.office === "G") {
      const slug = row.name.normalize("NFKD").replace(/[^a-zA-Z0-9]/g, "-").toLowerCase();
      governors.push({ id: `${race.id}-${slug}`, raceId: race.id, name: row.name, party: parseParty(row.party), nominee: true, wikipediaTitle: row.wikipedia_title || null });
    } else {
      const match = matchNominee(row as { name: string; party: string; fec_id: string; wikipedia_title: string }, all.filter((c) => c.raceId === row.race_id));
      if (!match) unmatched.push(`${row.race_id}: ${row.name}`);
      else updates.push({ id: match.id, party: parseParty(row.party), name: row.name, wikipediaTitle: row.wikipedia_title || null });
    }
  }
  // Explicitly listed contests replace their ballot flags atomically; absent/pending races are left alone.
  const validRaces = new Set([...updates.map((u) => all.find((c) => c.id === u.id)!.raceId), ...governors.map((c) => c.raceId)]);
  await prisma.$transaction(async (tx) => {
    await tx.candidate.updateMany({ where: { raceId: { in: [...validRaces] } }, data: { nominee: false } });
    for (const { id, ...data } of updates) await tx.candidate.update({ where: { id }, data: { ...data, nominee: true } });
    for (const c of governors) await tx.candidate.upsert({ where: { id: c.id }, create: c, update: c });
  }, { timeout: 120_000 });
  console.log(`Imported ${updates.length} federal and ${governors.length} governor nominees. ${unmatched.length} unmatched:`);
  unmatched.forEach((r) => console.log(r));
  console.log(`Unmatched Senate: ${unmatched.filter((r) => r.startsWith("S-")).length}; governor: 0`);
  const empty = await prisma.race.findMany({ where: { office: "H", stage: "general", candidates: { none: { nominee: true } } }, select: { id: true } });
  console.log(`House races needing review (${empty.length}): ${empty.map((r) => r.id).join(", ")}`);
  if (unmatched.some((r) => r.startsWith("S-"))) process.exitCode = 1;
} finally { await prisma.$disconnect(); }
