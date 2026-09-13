import Link from "next/link";
import {
  candidateFunding,
  fundingChains,
  fundingHref,
} from "@/lib/funding-data";
import { MONEY_LABELS } from "@/lib/money-rules";
import { money } from "@/lib/money";
import { FundingChain } from "./FundingChain";
export async function CandidateFunding({ fecId }: { fecId: string }) {
  const [rows, chains] = await Promise.all([
    candidateFunding(fecId),
    fundingChains(fecId),
  ]);
  if (!rows.length) return null;
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">
        Who funds support and opposition
      </h2>
      <p className="mt-2 max-w-3xl text-sm text-muted">
        {MONEY_LABELS.estimate} <Link href="/about">How estimates work</Link> ·{" "}
        <a href="#direct-money">Committee transactions</a>
      </p>
      <div className="mt-4 grid gap-8 lg:grid-cols-2">
        {(
          [
            { label: "For", key: "forAmount" },
            { label: "Against", key: "againstAmount" },
          ] as const
        ).map((side) => (
          <section key={side.label}>
            <h3 className="border-b border-ink pb-2 font-semibold">
              {side.label}
            </h3>
            <ul className="divide-y divide-rule">
              {rows
                .filter((r) => Math.abs(r[side.key]) >= 0.005)
                .map((r) => {
                  const href = fundingHref(r.groupKey);
                  return (
                    <li key={r.groupKey} className="py-3">
                      <div className="flex justify-between gap-4">
                        <div>
                          {href ? (
                            <Link href={href}>{r.groupName}</Link>
                          ) : (
                            r.groupName
                          )}
                          <p className="mt-1 text-sm text-muted">
                            {r.category}
                          </p>
                        </div>
                        <span className="font-semibold">
                          {money(r[side.key])}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted">
                        {[
                          r.hasPreliminary && "Preliminary",
                          r.hasPassThrough && "Includes pass-through PACs",
                          r.donorsPending && MONEY_LABELS.pending,
                          r.hasUndisclosed &&
                            "Includes sources with nonpublic donors",
                          r.hasUnreviewed && "Some funding awaits review",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <details className="mt-2 text-sm">
                        <summary>Funding paths and source filings</summary>
                        <ul className="mt-3 space-y-4">
                          {chains
                            .filter(
                              (c) =>
                                c.groupKey === r.groupKey &&
                                Math.abs(c[side.key]) >= 0.005,
                            )
                            .map((c, i) => (
                              <li key={i}>
                                <p className="mb-1">
                                  {money(c[side.key])} via{" "}
                                  <Link href={`/pac/${c.committeeId}`}>
                                    {c.name}
                                  </Link>{" "}
                                  · {(c.share * 100).toFixed(1)}% of funding
                                </p>
                                <FundingChain
                                  paths={c.paths}
                                  committeeId={c.committeeId}
                                  name={c.name}
                                />
                                {c.flags?.passThroughText && (
                                  <p className="mt-1 text-sm">
                                    {c.flags.passThroughText}
                                  </p>
                                )}
                                {c.flags?.attributionWarning && (
                                  <p className="mt-1 text-sm">
                                    {c.flags.attributionWarning}
                                  </p>
                                )}
                              </li>
                            ))}
                        </ul>
                      </details>
                    </li>
                  );
                })}
            </ul>
            {!rows.some((r) => Math.abs(r[side.key]) >= 0.005) && (
              <p className="mt-3 text-sm text-muted">
                No reported activity for this side.
              </p>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
