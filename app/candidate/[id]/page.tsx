import Link from "next/link";
import { CandidateFunding } from "@/components/CandidateFunding";
import { MoneyTable } from "@/components/MoneyTable";
import { directMoney } from "@/lib/money-data";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { PARTIES } from "@/lib/party";
import { formatDate } from "@/lib/format";
import { money } from "@/lib/money";
import { Breadcrumbs } from "@/components/Breadcrumbs";
export const revalidate = 3600;
export function generateStaticParams() { return []; }
export default async function CandidatePage(props: PageProps<"/candidate/[id]">) {
  const { id } = await props.params;
  if (id.length > 150) {notFound();}
  const candidate = await prisma.candidate.findUnique({ where: { id }, include: { race: true } });
  if (!candidate) {notFound();}
  const totals = candidate.fecId ? await prisma.candidateTotals.findUnique({ where: { fecId: candidate.fecId } }) : null;
  const direct = candidate.fecId ? await directMoney(candidate.fecId) : [];
  return <>
    <Breadcrumbs items={[{ href: `/state/${candidate.race.state.toLowerCase()}`, label: candidate.race.state }, { href: `/race/${candidate.raceId}`, label: candidate.race.title }]} />
    <div className="mt-4 flex flex-wrap items-start gap-8">
      {candidate.photoUrl && <figure className="w-36 shrink-0"><img src={candidate.photoUrl} alt={candidate.name} width={144} height={176} className="w-full" /><figcaption className="mt-1 text-xs text-muted">{candidate.photoCredit}</figcaption></figure>}
      <div className="max-w-2xl"><h1 className="text-2xl font-bold">{candidate.name}</h1><p className="mt-2" style={{ color: PARTIES[candidate.party].color }}>{PARTIES[candidate.party].member}{candidate.incumbent ? " · Incumbent" : ""}</p>
        <p className="mt-2"><Link href={`/race/${candidate.raceId}`}>{candidate.race.title}</Link> · {candidate.nominee ? "On the ballot" : "Filed with FEC · ballot confirmation pending"}</p>
        {candidate.website && /^https?:\/\//.test(candidate.website) && <p className="mt-2"><a href={candidate.website} rel="noreferrer">Official website</a></p>}
        {candidate.summary && <p className="mt-4">{candidate.summary} {candidate.summaryUrl && <a href={candidate.summaryUrl} className="text-sm">Wikipedia · CC BY-SA</a>}</p>}
      </div>
    </div>
    <section className="mt-10"><h2 className="text-lg font-semibold">Campaign finances</h2>{candidate.race.office === "G" ? <p className="mt-3 text-muted">Governor campaign finances are not covered by the federal data used here.</p> : totals ? <><dl className="mt-3 grid grid-cols-2 gap-5 border-y border-rule py-5 sm:grid-cols-4">{[["Raised", totals.receipts], ["Spent", totals.disbursements], ["Cash on hand", totals.cashOnHand], ["From committees", totals.fromCommittees]].map(([label, value]) => <div key={String(label)}><dt className="text-sm text-muted">{String(label)}</dt><dd className="mt-1 text-lg font-semibold">{money(String(value))}</dd></div>)}</dl><p className="mt-2 text-sm text-muted">As of {totals.coverageEnd ? formatDate(totals.coverageEnd) : "the latest available filing"}. <a href={`https://www.fec.gov/data/candidate/${candidate.fecId}/?cycle=2026`}>FEC candidate filings</a></p></> : <p className="mt-3 text-muted">No fundraising report loaded yet.</p>}</section>
    {candidate.fecId && <CandidateFunding fecId={candidate.fecId} />}
    {candidate.fecId && <MoneyTable rows={direct} />}
  </>;
}
