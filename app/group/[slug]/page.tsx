import { TableScroll } from "@/components/TableScroll";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { groupCandidates } from "@/lib/funding-data";
import { money } from "@/lib/money";
import { MONEY_LABELS } from "@/lib/money-rules";
import { PARTIES, partyTextColor } from "@/lib/party";
export const revalidate = 3600;
export function generateStaticParams() {
  return [];
}
export default async function GroupPage(props: PageProps<"/group/[slug]">) {
  const { slug } = await props.params;
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) {
    notFound();
  }
  const group = await prisma.group.findUnique({
    where: { slug },
    include: { roots: true },
  });
  if (!group) {
    notFound();
  }
  const [rows, network] = await Promise.all([
    groupCandidates(slug),
    prisma.$queryRaw<
      { id: string; name: string; share: number }[]
    >`SELECT c.id,c.name,SUM(r.share) AS share FROM "CommitteeRoot" r JOIN "GroupRoot" gr ON gr."rootKey"=r."rootKey" JOIN "Committee" c ON c.id=r."committeeId" WHERE gr."groupSlug"=${slug} GROUP BY c.id,c.name ORDER BY share DESC,c.name`,
  ]);
  const total = rows.reduce((s, r) => s + r.forAmount + r.againstAmount, 0),
    pass = rows.reduce((s, r) => s + r.passThroughAmount, 0);
  return (
    <>
      <Link href="/money">All funding sources</Link>
      <p className="mt-5 text-sm text-muted">{group.category}</p>
      <h1 className="mt-1 text-xl font-bold sm:text-2xl">{group.name}</h1>
      <p className="mt-3">
        {group.description} <a href={group.sourceUrl}>Source</a>
      </p>
      {!group.donorsDisclosed && (
        <p className="mt-3 text-sm">
          This group includes an organization that does not publicly disclose
          its donors.
        </p>
      )}
      <p className="mt-3 text-sm text-muted">{MONEY_LABELS.estimate}</p>
      <dl className="mt-6 flex flex-wrap gap-10 border-y border-rule py-4">
        <div>
          <dt className="text-sm text-muted">
            Estimated contributions and spending
          </dt>
          <dd className="text-xl font-semibold">{money(total)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">
            Routed through pass-through PACs
          </dt>
          <dd className="text-xl font-semibold">
            {total > 0 ? ((pass / total) * 100).toFixed(1) : "0"}%
          </dd>
        </div>
      </dl>
      <section className="mt-8">
        <h2 className="text-lg font-semibold">
          Committees in the funding network
        </h2>
        <ul className="mt-3 divide-y divide-rule">
          {network.map((c) => (
            <li key={c.id} className="flex justify-between gap-4 py-2">
              <Link href={`/pac/${c.id}`}>{c.name}</Link>
              <span>{(c.share * 100).toFixed(1)}% of funding</span>
            </li>
          ))}
        </ul>
        {!network.length && (
          <p className="mt-3 text-muted">
            Funding estimates are not available yet.
          </p>
        )}
        <details className="mt-4">
          <summary>Sources linked to this group ({group.roots.length})</summary>
          <ul className="mt-2">
            {group.roots.map((r) => (
              <li key={r.rootKey}>
                {r.rootKey.startsWith("cmte:") ? (
                  <Link href={`/pac/${r.rootKey.slice(5)}`}>
                    {r.rootKey.slice(5)}
                  </Link>
                ) : (
                  r.rootKey.slice(4)
                )}
              </li>
            ))}
          </ul>
        </details>
      </section>
      <section className="mt-8">
        <h2 className="text-lg font-semibold">
          Candidates supported and opposed
        </h2>
        <TableScroll label="Candidates supported and opposed" className="mt-3">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-rule text-left">
                <th className="py-3">Candidate and race</th>
                <th className="text-right">For</th>
                <th className="text-right">Against</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-rule">
                  <td className="py-3">
                    <Link href={`/candidate/${r.id}`}>{r.name}</Link>{" "}
                    <span style={{ color: partyTextColor(r.party) }}>
                      ({PARTIES[r.party].short})
                    </span>
                    <p>
                      <Link href={`/race/${r.raceId}`}>{r.title}</Link>
                    </p>
                  </td>
                  <td className="text-right">{money(r.forAmount)}</td>
                  <td className="text-right">{money(r.againstAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </section>
    </>
  );
}
