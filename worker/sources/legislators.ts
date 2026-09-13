import { z } from "zod";
import { sourceFetch } from "./http";
const legislators = z.array(z.object({ id: z.object({ fec: z.array(z.string()).optional(), bioguide: z.string().optional(), wikipedia: z.string().optional(), wikidata: z.string().optional() }), name: z.object({ official_full: z.string().optional(), first: z.string(), last: z.string() }), terms: z.array(z.object({ type: z.string(), state: z.string(), district: z.number().optional(), url: z.string().optional() })) }));
export async function fetchLegislators() { return legislators.parse(await (await sourceFetch("https://unitedstates.github.io/congress-legislators/legislators-current.json")).json()); }
