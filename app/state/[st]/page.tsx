import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { RaceList } from "@/components/RaceList";
import { prisma } from "@/lib/db";
import { formatCount, formatRaceSummary } from "@/lib/format";
import {
  compareRaces,
  isStateCode,
  STATE_NAMES,
  type StateCode,
} from "@/lib/races";

// plan.md Phase 8: /, /state/*, /race/* regenerate at most once a minute.
export const revalidate = 60;

// Nothing is rendered at build time; each state page is rendered on first visit, then cached (ISR).
export function generateStaticParams(): { st: string }[] {
  return [];
}

/** "tx" or "TX" → "TX"; null for anything that isn't one of the 50 states. */
function stateFromParam(st: string): StateCode | null {
  const code = st.toUpperCase();
  return isStateCode(code) ? code : null;
}

export async function generateMetadata(
  props: PageProps<"/state/[st]">,
): Promise<Metadata> {
  const code = stateFromParam((await props.params).st);
  if (!code) return {};
  return {
    title: `${STATE_NAMES[code]} races`,
    description: `Every 2026 Senate, governor, and House race in ${STATE_NAMES[code]}.`,
    alternates: { canonical: `/state/${code.toLowerCase()}` },
  };
}

export default async function StatePage(props: PageProps<"/state/[st]">) {
  const code = stateFromParam((await props.params).st);
  if (!code) {
    notFound();
  }
  const name = STATE_NAMES[code];

  const races = (
    await prisma.race.findMany({
      where: { state: code },
      include: {
        candidates: { orderBy: [{ nominee: "desc" }, { name: "asc" }] },
      },
    })
  ).sort(compareRaces);
  const sections = [
    {
      office: "S",
      heading: "Senate",
      empty: `No Senate race in ${name} in 2026.`,
    },
    {
      office: "G",
      heading: "Governor",
      empty: `No race for governor in ${name} in 2026.`,
    },
    { office: "H", heading: "House", empty: `No House races in ${name}.` },
  ].map((section) => ({
    ...section,
    races: races.filter((r) => r.office === section.office),
  }));
  const houseSeats = races.filter(
    (r) => r.office === "H" && r.stage === "general",
  ).length;

  return (
    <>
      <Breadcrumbs items={[{ href: "/", label: "All states" }]} />
      <h1 className="mt-2 text-xl font-bold sm:text-2xl">{name}</h1>
      {races.length === 0 && (
        <p className="mt-3 text-lg text-muted">
          Race information is not available yet.
        </p>
      )}
      {races.length > 0 && (
        <p className="mt-3 max-w-2xl text-lg text-muted">
          {formatCount(races.length, "race")} in 2026:{" "}
          {formatRaceSummary(races)}.
        </p>
      )}

      {races.length > 0 &&
        sections.map((section) => (
          <section
            key={section.office}
            aria-labelledby={`office-${section.office}`}
            className="mt-10"
          >
            <h2
              id={`office-${section.office}`}
              className="flex items-baseline gap-3 text-lg font-semibold"
            >
              {section.heading}
              {section.office === "H" && houseSeats > 0 && (
                <span className="text-sm font-normal text-muted">
                  {formatCount(houseSeats, "seat")}
                </span>
              )}
            </h2>
            {section.races.length > 0 ? (
              <div className="mt-3">
                <RaceList races={section.races} />
              </div>
            ) : (
              <p className="mt-2 text-muted">{section.empty}</p>
            )}
          </section>
        ))}
    </>
  );
}
