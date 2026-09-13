import { z } from "zod";
import { load } from "cheerio";
import { sourceFetch } from "./http";
const entitySchema = z.object({ entities: z.record(z.string(), z.object({ claims: z.record(z.string(), z.array(z.object({ mainsnak: z.object({ datavalue: z.object({ value: z.unknown() }).optional() }) }))) })) });
const imageSchema = z.object({ query: z.object({ pages: z.record(z.string(), z.object({ imageinfo: z.array(z.object({ thumburl: z.string().optional(), descriptionurl: z.string(), extmetadata: z.record(z.string(), z.object({ value: z.string() })).optional() })).optional() })) }) });
export async function wikidataDetails(id: string) {
  if (!/^Q\d+$/.test(id)) throw new Error("Invalid Wikidata ID");
  const data = entitySchema.parse(await (await sourceFetch(`https://www.wikidata.org/wiki/Special:EntityData/${id}.json`)).json());
  const claims = data.entities[id]?.claims;
  const website = claims?.P856?.[0]?.mainsnak.datavalue?.value;
  const filename = claims?.P18?.[0]?.mainsnak.datavalue?.value;
  const result: { website?: string; photoUrl?: string; photoCredit?: string } = {};
  if (typeof website === "string" && /^https?:\/\//.test(website)) result.website = website;
  if (typeof filename === "string") {
    const url = new URL("https://commons.wikimedia.org/w/api.php");
    url.search = new URLSearchParams({ action: "query", format: "json", prop: "imageinfo", titles: `File:${filename}`, iiprop: "url|extmetadata", iiurlwidth: "450" }).toString();
    const info = Object.values(imageSchema.parse(await (await sourceFetch(url)).json()).query.pages)[0]?.imageinfo?.[0];
    const artist = info?.extmetadata?.Artist?.value;
    const license = info?.extmetadata?.LicenseShortName?.value;
    if (info?.thumburl && artist && license) { result.photoUrl = info.thumburl; result.photoCredit = `${load(artist).text()} · ${license} · ${info.descriptionurl}`; }
  }
  return result;
}
