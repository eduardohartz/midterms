import Link from "next/link";
import { prisma } from "@/lib/db";
import { daysUntil, formatCount, formatDate, formatInteger, formatRaceSummary } from "@/lib/format";
import { ELECTION_DAY, HOUSE_SEATS, LA_HOUSE_RUNOFF_DATE, STATE_CODES, STATE_NAMES } from "@/lib/races";

// plan.md Phase 8: /, /state/*, /race/* regenerate at most once a minute.
export const revalidate = 60;

function countdown(): string {
  const date = formatDate(ELECTION_DAY, "long");
  const days = daysUntil(ELECTION_DAY);
  if (days > 1) return `Election Day is ${date}, ${days} days from now.`;
  if (days === 1) return `Election Day is tomorrow, ${date}.`;
  if (days === 0) return `Election Day is today, ${date}.`;
  return `Election Day was ${date}.`;
}

export default async function Home() {
  const races = await prisma.race.findMany({
    select: { state: true, office: true, stage: true, special: true },
  });

  const generals = races.filter((r) => r.stage === "general");
  const senate = generals.filter((r) => r.office === "S");
  const specials = senate.filter((r) => r.special).length;
  const totals = [
    { label: "House seats", value: generals.filter((r) => r.office === "H").length },
    {
      label: "Senate races",
      value: senate.length,
      note: specials > 0 ? formatCount(specials, "special election") : undefined,
    },
    { label: "Governor races", value: generals.filter((r) => r.office === "G").length },
  ];

  const byState = Map.groupBy(races, (r) => r.state);

  return (
    <>
      <h1 className="text-xl font-bold sm:text-2xl">2026 midterm elections</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        {countdown()} Find every House, Senate, and governor race by state.
      </p>

      {races.length === 0 ? (
        <p className="mt-10">No races loaded yet.</p>
      ) : (
        <>
          <section aria-labelledby="totals" className="mt-10">
            <h2 id="totals" className="sr-only">
              Races by office
            </h2>
            <dl className="grid max-w-3xl grid-cols-3 gap-x-6 border-t border-ink pt-4">
              {totals.map((t) => (
                <div key={t.label} className="flex flex-col-reverse justify-end">
                  <dt className="text-sm text-muted sm:text-base">
                    {t.label}
                    {t.note && <span className="block text-sm">{t.note}</span>}
                  </dt>
                  <dd className="text-xl font-bold sm:text-2xl">{formatInteger(t.value)}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 max-w-3xl text-sm text-muted">
              Louisiana votes for its {HOUSE_SEATS.LA} House seats on Election Day, with all parties on one ballot. Any necessary runoff is on {formatDate(LA_HOUSE_RUNOFF_DATE, "long")}.
            </p>
          </section>

          <section aria-labelledby="states" className="mt-14">
            <h2 id="states" className="text-lg font-semibold">
              Races by state
            </h2>
            {/* Columns, not a grid, so the alphabet runs down each column like an index. */}
            <ul className="mt-4 gap-x-10 sm:columns-2 lg:columns-3">
              {STATE_CODES.filter((code) => byState.has(code)).map((code) => {
                const stateRaces = byState.get(code) ?? [];
                return (
                  <li key={code} className="relative break-inside-avoid border-t border-rule py-3">
                    <div className="flex items-baseline justify-between gap-4">
                      {/* The link's hit area stretches over the whole row. */}
                      <Link
                        href={`/state/${code.toLowerCase()}`}
                        className="font-semibold after:absolute after:inset-0"
                      >
                        {STATE_NAMES[code]}
                      </Link>
                      <span className="text-sm whitespace-nowrap text-muted">
                        {formatCount(stateRaces.length, "race")}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-muted">{formatRaceSummary(stateRaces)}</p>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
