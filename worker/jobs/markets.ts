import { prisma } from "../../lib/db";
import { sourceFetch } from "../sources/http";
import {
  kalshiMarket,
  kalshiQuote,
  polyMarket,
  polyQuote,
} from "../sources/markets";
export async function updateMarkets() {
  const markets = await prisma.market.findMany();
  let count = 0;
  const failures: string[] = [];
  // Kalshi supports comma-separated tickers. Keep each URL and concurrency bounded.
  const updateBatch = async (batch: typeof markets) => {
    const ks = batch.filter((m) => m.platform === "KALSHI");
    const fetched = new Map<string, ReturnType<typeof kalshiQuote>>();
    if (ks.length)
      try {
        const r = await sourceFetch(
          `https://api.elections.kalshi.com/trade-api/v2/markets?${new URLSearchParams({ tickers: ks.map((m) => m.externalId).join(","), limit: "100" })}`,
          { signal: AbortSignal.timeout(12_000) },
        );
        const data = (await r.json()) as { markets: unknown[] };
        for (const input of data.markets) {
          const m = kalshiMarket.parse(input);
          fetched.set(m.ticker, kalshiQuote(m));
        }
      } catch {
        failures.push("Kalshi batch unavailable");
      }
    // Gamma accepts repeated id parameters; these are source IDs, not outcome tokens.
    const ps = batch.filter((m) => m.platform === "POLYMARKET");
    const pf = new Map<string, ReturnType<typeof polyQuote>>();
    if (ps.length)
      try {
        const q = new URLSearchParams({ limit: "100" });
        for (const m of ps) q.append("id", m.externalId);
        const response = await sourceFetch(
          `https://gamma-api.polymarket.com/markets?${q}`,
          { signal: AbortSignal.timeout(12_000) },
        );
        for (const input of (await response.json()) as unknown[]) {
          const m = polyMarket.parse(input);
          pf.set(m.id, polyQuote(input));
        }
      } catch {
        failures.push("Polymarket batch unavailable");
      }
    const now = new Date(),
      bucket = new Date(Math.floor(now.valueOf() / 900_000) * 900_000);
    const updates = batch.flatMap((m) => {
      const quote =
        m.platform === "KALSHI"
          ? fetched.get(m.externalId)
          : pf.get(m.externalId);
      if (quote?.probability == null) return [];
      return [
        prisma.market.update({
          where: { id: m.id },
          data: { ...quote, updatedAt: now },
        }),
        prisma.marketPoint.upsert({
          where: { marketId_t: { marketId: m.id, t: bucket } },
          create: { marketId: m.id, t: bucket, p: quote.probability },
          update: {},
        }),
      ];
    });
    if (updates.length) {
      await prisma.$transaction(updates);
      count += updates.length / 2;
    }
  };
  // Three concurrent batches reduce quote latency while bounding source traffic.
  // Settle the whole wave before throwing so no writes outlive the job lock.
  for (let i = 0; i < markets.length; i += 90) {
    const wave = await Promise.allSettled(
      [0, 30, 60].map((offset) =>
        updateBatch(markets.slice(i + offset, i + offset + 30)),
      ),
    );
    const failed = wave.find((result) => result.status === "rejected");
    if (failed?.status === "rejected") throw failed.reason;
  }
  await prisma.marketPoint.deleteMany({
    where: { t: { lt: new Date(Date.now() - 31 * 86400_000) } },
  });
  if (failures.length)
    throw Error(
      `${count}/${markets.length} quotes refreshed; ${failures.length} source batches failed (prior quotes retained)`,
    );
  return `${count}/${markets.length} quotes refreshed`;
}
