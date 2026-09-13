import { createReadStream, createWriteStream } from "node:fs";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { prisma } from "../../lib/db";
import { Prisma } from "../../lib/generated/prisma/client";
import { parseSupport } from "../../lib/support";
import { bulkFile, zipRows } from "../sources/bulk";
import { readCsv } from "../../scripts/csv";

export async function importCommittees() {
  const rows: string[][] = [];
  for await (const row of zipRows(await bulkFile("cm26"))) { if (row.length !== 15) throw new Error("cm layout changed"); rows.push(row); }
  for (let i = 0; i < rows.length; i += 1000) {
    await prisma.$executeRaw(Prisma.sql`INSERT INTO "Committee" (id,name,type,designation,"orgType",party,"connectedOrg",watched) VALUES ${Prisma.join(rows.slice(i, i + 1000).map((r) => Prisma.sql`(${r[0]},${r[1]},${r[9] || null},${r[8] || null},${r[12] || null},${r[10] || null},${r[13] || null},false)`))} ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,type=EXCLUDED.type,designation=EXCLUDED.designation,"orgType"=EXCLUDED."orgType",party=EXCLUDED.party,"connectedOrg"=EXCLUDED."connectedOrg"`);
  }
  return `${rows.length} committees`;
}
export async function importSupport() {
  await importCommittees();
  const [pas2, indiv] = await Promise.all([bulkFile("pas226"), bulkFile("indiv26")]);
  const candidates = new Set((await prisma.candidate.findMany({ select: { fecId: true } })).map((c) => c.fecId));
  const grouped = Map.groupBy(await prisma.candidateCommittee.findMany(), (l) => l.committeeId);
  // Joint committees with multiple candidate IDs cannot be safely assigned to one candidate.
  const links = new Map([...grouped].filter(([, ls]) => ls.length === 1).map(([id, ls]) => [id, ls[0].fecId]));
  const conduits = new Set((await readCsv("data/conduit-platforms.csv")).map((r) => r.committee_id));
  const path = ".cache/fec/support.ndjson";
  const stream = createWriteStream(path);
  let count = 0, seen = 0;
  const committeeIds = new Set<string>();
  try {
    for (const [kind, archive] of [["pas2", pas2], ["indiv", indiv]] as const) {
      for await (const row of zipRows(archive)) {
        seen++;
        const support = parseSupport(row, kind, links, conduits);
        if (!support || !candidates.has(support.candFecId)) continue;
        committeeIds.add(support.committeeId);
        if (!stream.write(JSON.stringify(support) + "\n")) await once(stream, "drain");
        count++;
      }
      console.log(`${kind}: ${seen} source rows examined; ${count} candidate transactions retained`);
    }
    stream.end(); await once(stream, "finish");
  } catch (error) { stream.destroy(); throw error; }
  if (!count) throw new Error("Empty candidate money import; existing data preserved");
  await prisma.committee.createMany({ data: [...committeeIds].map((id) => ({ id, name: id })), skipDuplicates: true });
  await prisma.$transaction(async (tx) => {
    await tx.support.deleteMany({ where: { origin: "BULK" } });
    const reader = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
    let batch: Prisma.SupportCreateManyInput[] = [];
    for await (const line of reader) {
      batch.push(JSON.parse(line) as Prisma.SupportCreateManyInput);
      if (batch.length === 5000) { await tx.support.createMany({ data: batch, skipDuplicates: true }); batch = []; }
    }
    if (batch.length) await tx.support.createMany({ data: batch, skipDuplicates: true });
    await tx.$executeRaw`DELETE FROM "Support" e USING "Support" b WHERE e.origin = 'EFILE' AND b.origin = 'BULK' AND e."committeeId" = b."committeeId" AND e."filingId" = b."filingId" AND e."transactionId" = b."transactionId"`;
    await tx.setting.upsert({ where: { key: "moneyUpdatedAt" }, create: { key: "moneyUpdatedAt", value: new Date().toISOString() }, update: { value: new Date().toISOString() } });
  }, { timeout: 600_000 });
  return `${count} processed candidate transactions`;
}
