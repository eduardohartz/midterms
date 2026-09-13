import type { Metadata } from "next";
import Link from "next/link";
import { LiveResults } from "@/components/LiveResults";
import { OddsBar } from "@/components/OddsBar";
import { RaceMoney } from "@/components/RaceMoney";
import { CandidateList } from "@/components/CandidateList";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { prisma } from "@/lib/db";
import {
  formatDate,
  formatDistrict,
  formatOffice,
  formatStage,
} from "@/lib/format";
import type { Race } from "@/lib/generated/prisma/client";
import {
  compareRaces,
  ELECTION_DAY,
  GA_RUNOFF_DATE,
  isStateCode,
  LA_HOUSE_RUNOFF_DATE,
  parseRaceId,
  STATE_NAMES,
} from "@/lib/races";

// plan.md Phase 8: /, /state/*, /race/* regenerate at most once a minute.
export const revalidate = 60;

// Nothing is rendered at build time; each race page is rendered on first visit, then cached (ISR).
export function generateStaticParams(): { id: string }[] {
  return [];
}

/** Looks a race up by id, case-insensitively. Memoized so metadata and page share one query. */
const getRace = cache(async (id: string): Promise<Race | null> => {
  if (!parseRaceId(id)) return null;
  return prisma.race.findUnique({ where: { id: id.toUpperCase() } });
});

function stateName(code: string): string {
  return isStateCode(code) ? STATE_NAMES[code] : code;
}

/** "General election", "Democratic primary"; a special general election is "Special election". */
function electionLabel(race: Race): string {
  return race.special && race.stage === "general"
    ? "Special election"
    : formatStage(race.stage);
}

/**
 * Alaska uses ranked-choice voting in general elections for every office. Maine uses it for
 * U.S. House and Senate general elections, but not for governor: its constitution requires a
 * plurality for state offices in general elections.
 */
function usesRankedChoice(race: Race): boolean {
  return race.state === "AK" || (race.state === "ME" && race.office !== "G");
}

function raceNotes(race: Race): { lead: string; text: string }[] {
  const notes: { lead: string; text: string }[] = [];
  if (race.special) {
    notes.push({
      lead: "Special election.",
      text: "The winner serves the rest of the current term.",
    });
  }
  if (usesRankedChoice(race)) {
    notes.push({
      lead: "Ranked-choice voting.",
      text: "Election-night results are first-choice votes. If no candidate has a majority, the state tabulates ranked choices later.",
    });
  }
  if (race.state === "LA" && race.office === "H") {
    notes.push({
      lead: "Louisiana’s House calendar.",
      text: `All candidates share one ballot on ${formatDate(ELECTION_DAY, "long")}. If nobody wins a majority, the top two advance to a runoff on ${formatDate(LA_HOUSE_RUNOFF_DATE, "long")}.`,
    });
  }
  if (race.state === "GA" && race.stage === "general") {
    notes.push({
      lead: "Runoff rule.",
      text: `Georgia requires a majority to win. If no candidate gets more than half the vote, the top two meet in a runoff on ${formatDate(GA_RUNOFF_DATE, "long")}.`,
    });
  }
  return notes;
}

export async function generateMetadata(
  props: PageProps<"/race/[id]">,
): Promise<Metadata> {
  const race = await getRace((await props.params).id);
  if (!race) return {};
  return {
    title: race.title,
    description: `${electionLabel(race)} for ${formatOffice(race.office, "long")} in ${stateName(race.state)}, ${formatDate(race.electionDate, "long")}.`,
    alternates: { canonical: `/race/${race.id}` },
  };
}

export default async function RacePage(props: PageProps<"/race/[id]">) {
  const race = await getRace((await props.params).id);
  if (!race) {
    notFound();
  }

  // Other contests for the same seat: Louisiana's House primaries, or a runoff an editor added.
  const related = (
    await prisma.race.findMany({
      where: {
        state: race.state,
        office: race.office,
        district: race.district,
        special: race.special,
        NOT: { id: race.id },
      },
    })
  ).sort(compareRaces);
  const candidates = await prisma.candidate.findMany({
    where: { raceId: race.id },
    orderBy: [{ nominee: "desc" }, { name: "asc" }],
  });
  const notes = raceNotes(race);
  const state = stateName(race.state);

  const facts: { label: string; value: ReactNode }[] = [
    { label: "Office", value: formatOffice(race.office, "long") },
    {
      label: "State",
      value: <Link href={`/state/${race.state.toLowerCase()}`}>{state}</Link>,
    },
    ...(race.district === null
      ? []
      : [{ label: "District", value: formatDistrict(race.district) }]),
    { label: "Election", value: electionLabel(race) },
    { label: "Date", value: formatDate(race.electionDate, "long") },
  ];

  return (
    <>
      <Breadcrumbs
        items={[
          { href: "/", label: "All states" },
          { href: `/state/${race.state.toLowerCase()}`, label: state },
        ]}
      />
      <h1 className="mt-2 text-xl font-bold sm:text-2xl">{race.title}</h1>

      <dl className="mt-6 grid max-w-2xl grid-cols-[max-content_1fr] gap-x-8 gap-y-2 border-y border-rule py-4">
        {facts.map((fact) => (
          <div key={fact.label} className="contents">
            <dt className="text-muted">{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>

      {notes.length > 0 && (
        <div className="mt-6 max-w-2xl space-y-3">
          {notes.map((note) => (
            <p key={note.lead}>
              <strong className="font-semibold">{note.lead}</strong> {note.text}
            </p>
          ))}
        </div>
      )}

      {related.length > 0 && (
        <section aria-labelledby="related" className="mt-10">
          <h2 id="related" className="text-lg font-semibold">
            Other contests for this seat
          </h2>
          <ul className="mt-3 max-w-2xl border-b border-rule">
            {related.map((other) => (
              <li
                key={other.id}
                className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-rule py-2.5"
              >
                <Link href={`/race/${other.id}`}>{electionLabel(other)}</Link>
                <span className="text-sm whitespace-nowrap text-muted">
                  {formatDate(other.electionDate)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <LiveResults raceId={race.id} />
      <OddsBar raceId={race.id} />
      {race.office !== "G" && <RaceMoney raceId={race.id} />}
      <section aria-labelledby="candidates" className="mt-10">
        <h2 id="candidates" className="text-lg font-semibold">
          Candidates
        </h2>
        <CandidateList candidates={candidates} />
      </section>
    </>
  );
}
