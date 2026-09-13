import { TableScroll } from "@/components/TableScroll";
import Link from "next/link";
import { money } from "@/lib/money";
import { AGAINST, KIND_LABELS, committeeBadges } from "@/lib/support";
import type { DirectMoneyRow } from "@/lib/money-data";
export function MoneyTable({ rows }: { rows: DirectMoneyRow[] }) {
  return (
    <div id="direct-money" className="mt-8">
      <h2 className="text-lg font-semibold">
        Committee contributions and spending
      </h2>
      <p className="mt-2 max-w-3xl text-sm text-muted">
        Committee reports separate contributions, bundled donations, and outside
        spending. Negative amounts are reported adjustments. Preliminary figures
        may change.
      </p>
      {!rows.length && (
        <p className="mt-3 text-muted">
          No committee transactions are available for this candidate yet.
        </p>
      )}
      {[
        { label: "Supported by", against: false },
        { label: "Opposed by", against: true },
      ].map((side) => {
        const records = rows.filter(
          (r) => AGAINST.includes(r.kind) === side.against,
        );
        return (
          records.length > 0 && (
            <section key={side.label} className="mt-6">
              <h3 className="font-semibold">{side.label}</h3>
              <TableScroll label="Committee transactions" className="mt-2">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-rule text-left">
                      <th className="py-3 pr-4">Committee</th>
                      <th className="py-3 pr-4">Reported activity</th>
                      <th className="py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((r) => (
                      <tr
                        key={`${r.committeeId}:${r.kind}`}
                        className="border-b border-rule align-top"
                      >
                        <th
                          scope="row"
                          className="py-3 pr-4 text-left font-normal"
                        >
                          <Link href={`/pac/${r.committeeId}`}>{r.name}</Link>
                          <p className="mt-1 text-sm text-muted">
                            {committeeBadges(r).join(" · ")}
                          </p>
                        </th>
                        <td className="py-3 pr-4">
                          {KIND_LABELS[r.kind]}
                          {r.preliminary && (
                            <span className="ml-2 rounded border border-rule px-1 text-sm">
                              Preliminary
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <span className="font-semibold">
                            {money(r.amount)}
                          </span>
                          <details className="mt-1 text-sm">
                            <summary>
                              Source filings ({r.sourceUrls.length})
                            </summary>
                            <ul className="mt-2 space-y-1">
                              {r.sourceUrls.slice(0, 30).map((u, i) => (
                                <li key={u}>
                                  <a href={u}>Filing {i + 1}</a>
                                </li>
                              ))}
                            </ul>
                            {r.sourceUrls.length > 30 && (
                              <a
                                href={`https://www.fec.gov/data/committee/${r.committeeId}/?cycle=2026`}
                              >
                                All FEC filings
                              </a>
                            )}
                          </details>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
            </section>
          )
        );
      })}
    </div>
  );
}
