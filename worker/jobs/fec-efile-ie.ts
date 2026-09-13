import { parseEfile } from "../sources/efile";
import { prisma } from "../../lib/db";
import { candidateRaceId, normalizeName } from "../../lib/candidates";
import { fecGet } from "../sources/fec";
export async function importEfile() {
  const bulk = await prisma.support.aggregate({ where: { origin: "BULK", date: { lte: new Date() }, kind: { in: ["IE_SUPPORT", "IE_OPPOSE"] } }, _max: { date: true } });
  const after = bulk._max.date ?? new Date(Date.now() - 14 * 86_400_000);
  // Keep a 14-day overlap; deduplicate by filing identity, never by a global date alone.
  const start = new Date(after.valueOf() - 14 * 86_400_000).toISOString().slice(0, 10);
  const candidates = await prisma.candidate.findMany();
  const currentIds = new Set(candidates.map((c) => c.fecId));
  let page = 1, pages = 1, count = 0, unmatched = 0;
  const imported: string[] = [];
  do {
    const response = await fecGet("/schedules/schedule_e/efile/", { min_expenditure_date: start, most_recent: "true", is_notice: "true", page, sort: "-expenditure_date" }, "recent");
    pages = response.pagination?.pages ?? 1;
    for (const input of response.results) {
      const r = parseEfile(input);
      if (!r.most_recent || r.filing?.most_recent === false || r.filing?.is_amended) continue;
      let fecId = r.candidate_id;
      if (!fecId || !currentIds.has(fecId)) {
        const raceId = candidateRaceId(r.candidate_office ?? "", r.candidate_office_state ?? "", r.candidate_office_district ?? "");
        const name = normalizeName([r.candidate_first_name, r.candidate_name].filter(Boolean).join(" "));
        const matches = candidates.filter((c) => c.raceId === raceId && normalizeName(c.name).split(" ").every((part) => name.includes(part)));
        fecId = matches.length === 1 ? matches[0].fecId : null;
      }
      if (!fecId || !currentIds.has(fecId)) { unmatched++; continue; }
      const date = r.dissemination_date ?? r.expenditure_date;
      if (!date || !Number.isFinite(Date.parse(date)) || Date.parse(date) < Date.parse(start) || Date.parse(date) > Date.now()) continue;
      const identity = { committeeId: r.committee_id, filingId: String(r.file_number), transactionId: r.transaction_id };
      if (await prisma.support.findFirst({ where: { ...identity, origin: "BULK" } })) continue;
      await prisma.committee.upsert({ where: { id: r.committee_id }, create: { id: r.committee_id, name: r.committee?.name ?? r.committee_id }, update: {} });
      const data = { id: `efile:${r.file_number}:${r.transaction_id}`, ...identity, candFecId: fecId, kind: r.support_oppose_indicator === "S" ? "IE_SUPPORT" as const : "IE_OPPOSE" as const, amount: r.expenditure_amount, date: new Date(date), origin: "EFILE" as const, memo: r.memo_code === "X", payee: r.payee_name, sourceUrl: r.pdf_url || `https://docquery.fec.gov/cgi-bin/forms/${r.committee_id}/${r.file_number}/` };
      await prisma.support.upsert({ where: { id: data.id }, create: data, update: data });
      imported.push(data.id); count++;
    }
    page++;
  } while (page <= pages);
  // Only a complete successful window can retire superseded notices from that window.
  await prisma.support.deleteMany({ where: { origin: "EFILE", date: { gte: new Date(start) }, id: { notIn: imported } } });
  return `${count} preliminary transactions; ${unmatched} unmatched candidate rows skipped`;
}
