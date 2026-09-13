import { TableScroll } from "@/components/TableScroll";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { money } from "@/lib/money";
import { MONEY_LABELS } from "@/lib/money-rules";
import { fundingHref } from "@/lib/funding-data";
import { FundingChain } from "./FundingChain";
import type { AttributionRoot } from "@/lib/attribution";
import { nextReportDue } from "@/lib/reporting-dates";
export async function PacFunding({ id }: { id: string }) {
  const [c, receipts, roots, flags, groups, reportDates] = await Promise.all([
    prisma.committee.findUniqueOrThrow({ where: { id } }),
    prisma.receipt.findMany({
      where: { recipientId: id },
      orderBy: { amount: "desc" },
    }),
    prisma.committeeRoot.findMany({
      where: { committeeId: id },
      orderBy: { share: "desc" },
    }),
    prisma.committeeFlags.findUnique({ where: { committeeId: id } }),
    prisma.groupRoot.findMany({ include: { group: true } }),
    prisma.setting.findUnique({ where: { key: "reportingDates" } }),
  ]);
  const due = reportDates
    ? nextReportDue(c.filingFrequency, JSON.parse(reportDates.value))
    : null;
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">Where its money comes from</h2>
      {flags?.passThroughText && (
        <p className="mt-3">{flags.passThroughText}</p>
      )}
      {flags?.donorsPending && (
        <p className="mt-3">
          {MONEY_LABELS.pending}
          {due
            ? `; next regular report due ${due.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" })}`
            : "; filing deadline not confirmed"}
          .
        </p>
      )}
      {flags?.attributionWarning && (
        <p className="mt-3">{flags.attributionWarning}.</p>
      )}
      {!c.crawlCompletedAt && (
        <p className="mt-3 text-sm text-muted">
          This committee’s funding is awaiting review.
        </p>
      )}
      {c.totalReceipts !== null && (
        <p className="mt-3">
          Total received this election cycle:{" "}
          <a href={`https://www.fec.gov/data/committee/${id}/?cycle=2026`}>
            {money(c.totalReceipts)}
          </a>
          {c.receiptsThrough
            ? ` through ${c.receiptsThrough.toISOString().slice(0, 10)}`
            : ""}
          .
        </p>
      )}
      <TableScroll label="Disclosed funding sources" className="mt-3">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-rule text-left">
              <th className="py-3">Disclosed source</th>
              <th className="text-right">Amount</th>
              <th className="text-right">Share of receipts</th>
            </tr>
          </thead>
          <tbody>
            {receipts.map((r) => (
              <tr key={r.id} className="border-b border-rule">
                <td className="py-3">
                  {r.sourceUrl ? (
                    <a href={r.sourceUrl}>{r.sourceName}</a>
                  ) : (
                    r.sourceName
                  )}
                  {r.sourceCmteId && (
                    <Link
                      className="ml-2 text-sm"
                      href={`/pac/${r.sourceCmteId}`}
                    >
                      Committee profile
                    </Link>
                  )}
                </td>
                <td className="text-right">{money(r.amount)}</td>
                <td className="text-right">
                  {Number(c.totalReceipts) > 0
                    ? (
                        (Number(r.amount) / Number(c.totalReceipts)) *
                        100
                      ).toFixed(1) + "%"
                    : "Not available"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      {roots.length > 0 && (
        <>
          <h3 className="mt-6 font-semibold">
            Estimated original funding sources
          </h3>
          <p className="mt-2 text-sm text-muted">{MONEY_LABELS.estimate}</p>
          <ul className="mt-3 space-y-4">
            {roots.map((r) => {
              const group = groups.find((g) => g.rootKey === r.rootKey)?.group;
              const key = group?.slug ?? r.rootKey,
                href = fundingHref(key);
              const name =
                group?.name ??
                (r.rootKey === "other"
                  ? MONEY_LABELS.other
                  : r.rootKey === "agg"
                    ? MONEY_LABELS.aggregate
                    : r.rootKey.replace(/^(cmte:|org:|ind:)/, ""));
              return (
                <li key={r.rootKey}>
                  <p className="mb-1">
                    {href ? <Link href={href}>{name}</Link> : name} ·{" "}
                    {(r.share * 100).toFixed(1)}%
                  </p>
                  <FundingChain
                    paths={r.path as unknown as AttributionRoot["path"]}
                    committeeId={id}
                    name={c.name}
                  />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
