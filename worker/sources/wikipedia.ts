import { load } from "cheerio";
import { parseParty } from "../../lib/candidates";
import { AT_LARGE, houseRaceId, type StateCode } from "../../lib/races";
import { sourceFetch } from "./http";

export interface NomineeRow { race_id: string; name: string; party: string; fec_id: string; wikipedia_title: string; source_url: string }
/** Parsoid's sections retain district headings; only an explicit Nominee row is automatic. */
export function extractNominees(html: string, state: StateCode, raceId: string | null, sourceUrl: string): NomineeRow[] {
  const $ = load(html);
  const rows: NomineeRow[] = [];
  $("table.infobox").each((_, box) => {
    const table = $(box);
    let id = raceId;
    if (!id) {
      const heading = table.parents("section").map((_, e) => $(e).children("h2,h3").first().text()).toArray().find((t) => /^District\s+\d+/i.test(t));
      const district = heading?.match(/^District\s+(\d+)/i)?.[1];
      if (district) id = houseRaceId(state, Number(district));
      else if (AT_LARGE.includes(state)) id = houseRaceId(state, 0);
    }
    if (!id) return;
    const trs = table.find("tr").filter((_, e) => $(e).closest("table.infobox").get(0) === box);
    const confirmed = $("h2,h3,h4,h5").filter((_, h) => /^(Nominee|Advanced to general)$/i.test($(h).text().trim())).map((_, h) => $(h).parent().text().replace(/\s+/g, " ")).toArray().join(" ");
    trs.filter((_, e) => /^(Nominee|Candidate)$/.test($(e).children("th").first().text().trim())).each((_, tr) => {
      const label = $(tr).children("th").first().text().trim();
      const parties = $(tr).nextAll("tr").filter((_, e) => $(e).children("th").first().text().trim() === "Party").first().children("td");
      $(tr).children("td").each((i, cell) => {
        const c = $(cell).clone(); c.find("sup,style").remove();
        const text = c.text().replace(/\s+/g, " ").trim();
        if (!text || /TBD|undecided|to be determined|presumptive/i.test(text)) return;
        const anchor = c.find('a[href^="./"]').first();
        const name = (anchor.length ? anchor.text() : text.replace(/\s*\(.*?\)/g, "")).trim();
        if (label === "Candidate" && !confirmed.includes(name)) return;
        const href = anchor.attr("href") ?? "";
        const title = href ? decodeURIComponent(href.slice(2).split("#")[0]) : "";
        rows.push({ race_id: id!, name, party: parseParty(parties.eq(i).text()), fec_id: "", wikipedia_title: title, source_url: sourceUrl });
      });
    });
  });
  return [...new Map(rows.map((r) => [`${r.race_id}:${r.name}`, r])).values()];
}
export function wikipediaUrl(title: string) { return `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`; }
export async function wikipediaHtml(title: string) {
  return (await sourceFetch(`https://en.wikipedia.org/api/rest_v1/page/html/${encodeURIComponent(title)}`)).text();
}
