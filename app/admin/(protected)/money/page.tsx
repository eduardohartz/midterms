import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/db";
import { moneyLeaderboard, fundingHref } from "@/lib/funding-data";
import { money } from "@/lib/money";
export const dynamic = "force-dynamic";
export default async function MoneyAdmin() {
  await requireAdmin();
  const [leaderboard, pending, warnings, total, reviewed] = await Promise.all([
    moneyLeaderboard(),
    prisma.committeeFlags.findMany({ where: { donorsPending: true } }),
    prisma.committeeFlags.findMany({
      where: { attributionWarning: { not: null } },
      take: 100,
    }),
    prisma.committee.count({ where: { watched: true } }),
    prisma.committee.count({
      where: { watched: true, crawlCompletedAt: { not: null } },
    }),
  ]);
  const ids = [...new Set([...pending, ...warnings].map((r) => r.committeeId))];
  const names = new Map(
    (await prisma.committee.findMany({ where: { id: { in: ids } } })).map(
      (c) => [c.id, c.name],
    ),
  );
  return (
    <>
      <Link href="/admin">Admin dashboard</Link>
      <h1 className="mt-5 text-xl font-bold sm:text-2xl">Funding review</h1>
      <p className="mt-3">
        {reviewed} of {total} watched committees reviewed. Funding reviews
        resume as the FEC request limit allows.
      </p>
      <section className="mt-8">
        <h2 className="text-lg font-semibold">Needs grouping</h2>
        <p className="mt-2 text-sm text-muted">
          These are the largest sources not yet linked to a group. Add sourced
          entries to the group registry, then re-import. Reported amounts stay
          as filed.
        </p>
        <ul className="mt-3 divide-y divide-rule">
          {leaderboard
            .filter((r) => r.groupKey.includes(":"))
            .slice(0, 100)
            .map((r) => (
              <li key={r.groupKey} className="flex justify-between gap-4 py-2">
                <span>
                  {fundingHref(r.groupKey) ? (
                    <Link href={fundingHref(r.groupKey)!}>{r.groupName}</Link>
                  ) : (
                    r.groupName
                  )}
                </span>
                <span>{money(r.total)}</span>
              </li>
            ))}
        </ul>
      </section>
      <section className="mt-8">
        <h2 className="text-lg font-semibold">
          Donors pending ({pending.length})
        </h2>
        <ul className="mt-3">
          {pending.map((r) => (
            <li key={r.committeeId}>
              <Link href={`/pac/${r.committeeId}`}>
                {names.get(r.committeeId)}
              </Link>
            </li>
          ))}
        </ul>
        {!pending.length && (
          <p className="mt-2">
            No reviewed committees are waiting for donor reports.
          </p>
        )}
      </section>
      <section className="mt-8">
        <h2 className="text-lg font-semibold">Attribution review</h2>
        <ul className="mt-3 divide-y divide-rule">
          {warnings.map((r) => (
            <li key={r.committeeId} className="py-2">
              <Link href={`/pac/${r.committeeId}`}>
                {names.get(r.committeeId)}
              </Link>
              : {r.attributionWarning}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
