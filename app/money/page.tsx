import { TableScroll } from "@/components/TableScroll";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { moneyLeaderboard, fundingHref } from "@/lib/funding-data";
import { money } from "@/lib/money";
import { MONEY_LABELS } from "@/lib/money-rules";
export const revalidate = 3600;
export const metadata = { title: "Campaign funding" };
// This page reads a query-string filter, so cache its expensive data explicitly.
// The app uses traditional ISR; Cache Components would change that configuration.
const cachedCategories = unstable_cache(
  async () =>
    prisma.group.findMany({
      select: { category: true },
      distinct: ["category"],
      orderBy: { category: "asc" },
    }),
  ["money-categories"],
  { revalidate: 3600 },
);
const cachedLeaderboard = unstable_cache(
  moneyLeaderboard,
  ["money-leaderboard"],
  { revalidate: 3600 },
);
const cachedUpdated = unstable_cache(
  async () =>
    prisma.setting.findUnique({ where: { key: "attributionUpdatedAt" } }),
  ["money-updated"],
  { revalidate: 3600 },
);
export default async function MoneyPage(props: PageProps<"/money">) {
  const params = await props.searchParams;
  const category = typeof params.category === "string" ? params.category : "";
  const categories = await cachedCategories();
  // Unknown filters return an empty table without creating unbounded cache keys.
  const [rows, updated] = await Promise.all([
    !category || categories.some((c) => c.category === category)
      ? cachedLeaderboard(category)
      : Promise.resolve([]),
    cachedUpdated(),
  ]);
  return (
    <>
      <h1 className="text-xl font-bold sm:text-2xl">
        Who’s funding the midterms
      </h1>
      <p className="mt-3 max-w-3xl text-muted">
        See who funds federal candidates through contributions, bundled
        donations and outside spending. The figures follow disclosed funding;
        they do not cover governor campaigns.
      </p>
      <p className="mt-3 max-w-3xl text-sm text-muted">
        {MONEY_LABELS.estimate}{" "}
        <Link href="/about">Methodology and limits</Link>
      </p>
      <form className="mt-6 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          Category{" "}
          <select
            name="category"
            defaultValue={category}
            className="rounded border border-control bg-surface p-2"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.category}>{c.category}</option>
            ))}
          </select>
        </label>
        <button className="rounded border border-control px-4">
          Apply filter
        </button>
      </form>
      <TableScroll label="Funding sources" className="mt-6">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-rule text-left">
              <th className="py-3 pr-5">Group or source</th>
              {[
                "Supported D",
                "Supported R",
                "Opposed D",
                "Opposed R",
                "Other parties",
                "Via pass-through",
              ].map((s) => (
                <th className="px-3 text-right" key={s}>
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const href = fundingHref(r.groupKey);
              return (
                <tr key={r.groupKey} className="border-b border-rule">
                  <th scope="row" className="py-4 text-left font-normal">
                    {href ? (
                      <Link href={href}>{r.groupName}</Link>
                    ) : (
                      r.groupName
                    )}
                    <p className="text-sm text-muted">{r.category}</p>
                  </th>
                  {[
                    r.forDem,
                    r.forRep,
                    r.againstDem,
                    r.againstRep,
                    r.otherAmount,
                  ].map((n, i) => (
                    <td key={i} className="px-3 text-right">
                      {money(n)}
                    </td>
                  ))}
                  <td className="px-3 text-right">
                    {r.total > 0
                      ? ((r.passThroughAmount / r.total) * 100).toFixed(1)
                      : "0"}
                    %
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
      {!rows.length && (
        <p className="mt-4">No funding records match this category yet.</p>
      )}
      <p className="mt-4 text-sm text-muted">
        Up to 300 of the largest sources. Funding estimates updated{" "}
        {updated
          ? new Date(updated.value).toLocaleString("en-US", {
              timeZone: "America/New_York",
            }) + " ET"
          : "after the first funding review"}
        .
      </p>
    </>
  );
}
