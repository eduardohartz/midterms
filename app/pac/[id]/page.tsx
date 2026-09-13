import { TableScroll } from "@/components/TableScroll";
import Link from "next/link";
import { PacFunding } from "@/components/PacFunding";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { money } from "@/lib/money";
import { AGAINST, committeeBadges, KIND_LABELS } from "@/lib/support";
import { pacCandidates } from "@/lib/money-data";
import { PARTIES, partyTextColor } from "@/lib/party";
export const revalidate = 3600;
export function generateStaticParams() {
  return [];
}
export default async function PacPage(props: PageProps<"/pac/[id]">) {
  const { id } = await props.params;
  if (!/^C\d{8}$/.test(id)) {
    notFound();
  }
  const committee = await prisma.committee.findUnique({ where: { id } });
  if (!committee) {
    notFound();
  }
  const rows = await pacCandidates(id);
  const vendors = await prisma.support.findMany({
    where: { committeeId: id, payee: { not: null } },
    select: { payee: true },
    distinct: ["payee"],
  });
  return (
    <>
      <p className="text-sm text-muted">FEC committee {id}</p>
      <h1 className="mt-2 text-xl font-bold sm:text-2xl">{committee.name}</h1>
      <p className="mt-3 text-muted">
        {committeeBadges(committee).join(" · ")}
      </p>
      <p className="mt-3">
        <a href={`https://www.fec.gov/data/committee/${id}/?cycle=2026`}>
          Committee registration and filings at the FEC
        </a>
      </p>
      {committee.connectedOrg && (
        <p className="mt-3">Connected organization: {committee.connectedOrg}</p>
      )}
      <PacFunding id={id} />
      {vendors.length > 0 && (
        <details className="mt-6">
          <summary>Reported ad vendors ({vendors.length})</summary>
          <p className="mt-2 text-sm text-muted">
            These vendors received payments reported in filings. Hiring the same
            vendor does not establish a funding link.
          </p>
          <ul className="mt-2">
            {vendors.map((v) => (
              <li key={v.payee}>{v.payee}</li>
            ))}
          </ul>
        </details>
      )}
      {[
        { label: "Candidates supported", against: false },
        { label: "Candidates opposed", against: true },
      ].map((side) => {
        const rs = rows.filter(
          (r) => AGAINST.includes(r.kind) === side.against,
        );
        const total = rs.reduce((s, r) => s + Math.max(0, Number(r.amount)), 0);
        return (
          <section key={side.label} className="mt-10">
            <h2 className="text-lg font-semibold">{side.label}</h2>
            {rs.length ? (
              <>
                <div
                  className="my-3 flex h-3 w-full max-w-xl"
                  aria-label="Party share of reported spending"
                >
                  {Object.entries(PARTIES).map(([p, v]) => {
                    const a = rs
                      .filter((r) => r.party === p)
                      .reduce((s, r) => s + Math.max(0, Number(r.amount)), 0);
                    return (
                      a > 0 && (
                        <span
                          key={p}
                          style={{
                            width: `${total ? (a / total) * 100 : 0}%`,
                            background: v.color,
                          }}
                          title={`${v.label}: ${money(a)}`}
                        />
                      )
                    );
                  })}
                </div>
                <TableScroll label="Committee spending" className="">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-y border-rule text-left">
                        <th className="py-3">Candidate and race</th>
                        <th>Activity</th>
                        <th className="text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rs.map((r) => (
                        <tr
                          key={`${r.id}:${r.kind}`}
                          className="border-b border-rule"
                        >
                          <td className="py-3">
                            <Link href={`/candidate/${r.id}`}>{r.name}</Link>{" "}
                            <span style={{ color: partyTextColor(r.party) }}>
                              ({PARTIES[r.party].short})
                            </span>
                            <p>
                              <Link href={`/race/${r.raceId}`}>{r.title}</Link>
                            </p>
                          </td>
                          <td>
                            {KIND_LABELS[r.kind]}
                            {r.preliminary && <p>Preliminary</p>}
                          </td>
                          <td className="text-right">{money(r.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableScroll>
              </>
            ) : (
              <p className="mt-3 text-muted">
                No transactions are available yet.
              </p>
            )}
          </section>
        );
      })}
    </>
  );
}
