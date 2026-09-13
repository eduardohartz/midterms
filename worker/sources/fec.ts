import { z } from "zod";
import { prisma } from "../../lib/db";
import { sourceFetch } from "./http";
export class FecBudgetError extends Error { constructor() { super("FEC hourly budget exhausted; crawl resumes next hour"); } }
export const fecEnvelope = z.object({ results: z.array(z.unknown()), pagination: z.object({ pages: z.number().optional(), page: z.number().optional(), last_indexes: z.record(z.string(), z.union([z.string(), z.number(), z.null()])).optional() }).optional() });
export async function fecGet(path: string, params: Record<string, string | number> = {}, priority: "recent" | "upstream" = "upstream") {
  if (!process.env.FEC_API_KEY) throw new Error("FEC_API_KEY is not configured");
  const hour = Math.floor(Date.now() / 3_600_000);
  const configured = Math.max(1, Number(process.env.FEC_HOURLY_BUDGET || 60));
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(2026, 60)`;
    const row = await tx.setting.findUnique({ where: { key: "fecBudget" } });
    const prior = row ? JSON.parse(row.value) as { hour: number; used: number; limit: number } : null;
    const b = prior?.hour === hour ? prior : { hour, used: 0, limit: configured };
    const limit = Math.min(configured, b.limit);
    if (b.used >= Math.max(0, limit - (priority === "upstream" ? Math.min(10, Math.floor(limit / 5)) : 0))) throw new FecBudgetError();
    b.used++;
    await tx.setting.upsert({ where: { key: "fecBudget" }, create: { key: "fecBudget", value: JSON.stringify(b) }, update: { value: JSON.stringify(b) } });
  });
  const url = new URL(`https://api.open.fec.gov/v1${path}`);
  url.search = new URLSearchParams({ api_key: process.env.FEC_API_KEY, per_page: "100", ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) }).toString();
  const response = await sourceFetch(url, {}, 1); // Each actual request spends one persisted budget unit; the scheduler retries.
  const limit = Number(response.headers.get("x-ratelimit-limit"));
  const remaining = response.headers.get("x-ratelimit-remaining");
  if (limit > 0 && remaining !== null) await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(2026, 60)`;
    const row = await tx.setting.findUnique({ where: { key: "fecBudget" } });
    if (row) { const b = JSON.parse(row.value); b.limit = Math.min(b.limit, limit); b.used = Math.max(b.used, limit - Number(remaining)); await tx.setting.update({ where: { key: "fecBudget" }, data: { value: JSON.stringify(b) } }); }
  });
  return fecEnvelope.parse(await response.json());
}
