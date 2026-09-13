import Link from "next/link";
import { prisma } from "@/lib/db";
import { money } from "@/lib/money";
import { PARTIES, partyTextColor } from "@/lib/party";
import type { Party } from "@/lib/generated/prisma/enums";
const shades = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--color-chart-6)",
];
export async function RaceMoney({ raceId }: { raceId: string }) {
  const rows = await prisma.$queryRaw<
    {
      id: string;
      name: string;
      party: Party;
      category: string;
      forAmount: number;
      againstAmount: number;
    }[]
  >`SELECT c.id,c.name,c.party,m.category,SUM(m."outsideFor") AS "forAmount",SUM(m."outsideAgainst") AS "againstAmount" FROM candidate_money m JOIN "Candidate" c ON c."fecId"=m."candFecId" WHERE c."raceId"=${raceId} AND c.nominee GROUP BY c.id,c.name,c.party,m.category`;
  const candidates = Map.groupBy(rows, (r) => r.id);
  const categories = [...new Set(rows.map((r) => r.category))].sort();
  const max = Math.max(
    1,
    ...[...candidates.values()].flatMap((rs) => [
      rs.reduce((s, r) => s + r.forAmount, 0),
      rs.reduce((s, r) => s + r.againstAmount, 0),
    ]),
  );
  if (!rows.length) return null;
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">Outside money in this race</h2>
      <p className="mt-2 text-sm text-muted">
        Estimated sources of outside spending. Candidate profiles also show
        direct contributions and bundled donations.
      </p>
      <div className="mt-4 grid gap-6 sm:grid-cols-2">
        {[...candidates].map(([id, rs]) => (
          <div key={id}>
            <Link href={`/candidate/${id}`} className="font-semibold">
              {rs[0].name}
            </Link>{" "}
            <span style={{ color: partyTextColor(rs[0].party) }}>
              ({PARTIES[rs[0].party].short})
            </span>
            {(["forAmount", "againstAmount"] as const).map((key) => (
              <div key={key} className="mt-3">
                <div className="flex justify-between text-sm">
                  <span>{key === "forAmount" ? "For" : "Against"}</span>
                  <span>{money(rs.reduce((s, r) => s + r[key], 0))}</span>
                </div>
                <div className="mt-1 flex h-4 bg-rule">
                  {rs.map((r) => (
                    <span
                      key={r.category}
                      style={{
                        width: `${(Math.max(0, r[key]) / max) * 100}%`,
                        background:
                          shades[
                            categories.indexOf(r.category) % shades.length
                          ],
                      }}
                      title={`${r.category}: ${money(r[key])}`}
                    />
                  ))}
                </div>
                <details className="mt-1 text-sm">
                  <summary>Amounts by category</summary>
                  <ul>
                    {rs.map((r) => (
                      <li key={r.category}>
                        {r.category}: {money(r[key])}
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
