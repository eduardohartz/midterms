import { z } from "zod";
import { wikidataDetails } from "../sources/wikidata";
import { prisma } from "../../lib/db";
import { fetchLegislators } from "../sources/legislators";
import { sourceFetch } from "../sources/http";
const summarySchema = z.object({ extract: z.string().optional(), content_urls: z.object({ desktop: z.object({ page: z.url() }) }).optional(), wikibase_item: z.string().optional() });
export async function enrichCandidates() {
  let count = 0;
  for (const member of await fetchLegislators()) {
    if (!member.id.fec?.length) continue;
    const term = member.terms.at(-1);
    const matches = await prisma.candidate.findMany({ where: { fecId: { in: member.id.fec } }, include: { race: true } });
    for (const c of matches) {
      const incumbent = term?.type === (c.race.office === "H" ? "rep" : "sen") && term.state === c.race.state && (c.race.office !== "H" || (term.district ?? 0) === c.race.district);
      await prisma.candidate.update({ where: { id: c.id }, data: { name: member.name.official_full ?? `${member.name.first} ${member.name.last}`, incumbent, bioguideId: member.id.bioguide, wikipediaTitle: member.id.wikipedia, wikidataId: member.id.wikidata, website: term?.url, ...(member.id.bioguide ? { photoUrl: `https://unitedstates.github.io/images/congress/450x550/${member.id.bioguide}.jpg`, photoCredit: "U.S. Congress / unitedstates images (public domain)" } : {}) } });
      count++;
    }
  }
  const nominees = await prisma.candidate.findMany({ where: { nominee: true, wikipediaTitle: { not: null } } });
  let failed = 0;
  for (const c of nominees) {
    try {
      const data = summarySchema.parse(await (await sourceFetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(c.wikipediaTitle!)}`)).json());
      const sentences = data.extract ? [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(data.extract)].slice(0, 2).map((s) => s.segment).join("").trim() : undefined;
      await prisma.candidate.update({ where: { id: c.id }, data: { summary: sentences, summaryUrl: data.content_urls?.desktop.page, wikidataId: data.wikibase_item } });
      if (!c.photoUrl && data.wikibase_item) {
        try { await prisma.candidate.update({ where: { id: c.id }, data: await wikidataDetails(data.wikibase_item) }); } catch { /* Missing media never discards a successfully sourced biography. */ }
      }
    } catch { failed++; }
  }
  if (failed) throw new Error(`Enrichment partial: ${count} legislators, ${failed}/${nominees.length} Wikipedia summaries failed`);
  return `${count} legislators; ${nominees.length} summaries`;
}
