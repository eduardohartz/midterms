import { prisma } from "../../lib/db";
import { parseCandidate } from "../../lib/candidates";
import { bulkFile, dollars, fecDate, zipRows } from "../sources/bulk";

export async function importCandidates() {
  const [cn, ccl, totals] = await Promise.all([bulkFile("cn26"), bulkFile("ccl26"), bulkFile("weball26")]);
  const reviewed = new Set((await prisma.candidate.findMany({where:{nominee:true},select:{raceId:true,fecId:true}})).map(c=>`${c.raceId}:${c.fecId}`));
  let count = 0;
  for await (const row of zipRows(cn)) {
    const c = parseCandidate(row);
    if (!c) continue;
    const update = { fecId: c.fecId, raceId: c.raceId, ...(reviewed.has(`${c.raceId}:${c.fecId}`)?{}:{party:c.party}), incumbent: c.incumbent };
    await prisma.candidate.upsert({ where: { raceId_fecId: { raceId: c.raceId, fecId: c.fecId } }, create: c, update });
    count++;
  }
  const links: { committeeId: string; fecId: string; designation: string }[] = [];
  for await (const r of zipRows(ccl)) {
    if (r.length !== 7) throw new Error("ccl column layout changed");
    if (r[2] === "2026" && ["P", "A"].includes(r[5])) links.push({ fecId: r[0], committeeId: r[3], designation: r[5] });
  }
  await prisma.$transaction(async (tx) => {
    await tx.candidateCommittee.deleteMany();
    await tx.candidateCommittee.createMany({ data: links, skipDuplicates: true });
  });
  let totalCount = 0;
  for await (const r of zipRows(totals)) {
    if (r.length !== 30) throw new Error("weball column layout changed");
    const data = { fecId: r[0], receipts: dollars(r[5]), disbursements: dollars(r[7]), cashOnHand: dollars(r[10]), fromCommittees: String(Number(dollars(r[25])) + Number(dollars(r[26]))), coverageEnd: fecDate(r[27]) };
    await prisma.candidateTotals.upsert({ where: { fecId: data.fecId }, create: data, update: data });
    totalCount++;
  }
  await prisma.setting.upsert({ where: { key: "candidatesUpdatedAt" }, create: { key: "candidatesUpdatedAt", value: new Date().toISOString() }, update: { value: new Date().toISOString() } });
  return `${count} candidates; ${links.length} committee links; ${totalCount} totals`;
}
