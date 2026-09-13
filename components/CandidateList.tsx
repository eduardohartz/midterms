import Link from "next/link";
import type { Candidate } from "@/lib/generated/prisma/client";
import { PARTIES, partyTextColor } from "@/lib/party";
export function CandidateList({
  candidates,
  compact = false,
}: {
  candidates: Candidate[];
  compact?: boolean;
}) {
  const ballot = candidates.filter((c) => c.nominee);
  const other = candidates.filter((c) => !c.nominee);
  const list = (rows: Candidate[]) => (
    <ul
      className={
        compact
          ? "mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm"
          : "mt-3 divide-y divide-rule border-y border-rule"
      }
    >
      {rows.map((c) => (
        <li
          key={c.id}
          className={compact ? "" : "flex items-center gap-4 py-3"}
        >
          {!compact && c.photoUrl && (
            <img
              src={c.photoUrl}
              alt=""
              width={48}
              height={60}
              className="h-15 w-12 object-cover"
              loading="lazy"
            />
          )}
          <div>
            <Link href={`/candidate/${c.id}`} className="font-semibold">
              {c.name}
            </Link>
            <span className="ml-2" style={{ color: partyTextColor(c.party) }}>
              {PARTIES[c.party].member}
            </span>
            {c.incumbent && (
              <span className="ml-2 text-sm text-muted">Incumbent</span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      {ballot.length ? (
        list(ballot)
      ) : (
        <p className="mt-2 text-sm text-muted">
          The candidate list is awaiting ballot confirmation.
        </p>
      )}
      {other.length > 0 && (
        <details className="mt-3 text-sm">
          <summary>Other FEC registrations ({other.length})</summary>
          <p className="mt-2 text-muted">
            An FEC registration does not confirm a place on the ballot.
          </p>
          {list(other)}
        </details>
      )}
    </>
  );
}
