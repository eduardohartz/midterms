import Link from "next/link";
import { CandidateList } from "./CandidateList";
import type { Candidate } from "@/lib/generated/prisma/client";
import { formatDate, formatStage } from "@/lib/format";

/** The Race fields the list shows. Prisma Race rows fit. */
export interface ListedRace {
  id: string;
  title: string;
  office: string;
  state: string;
  district: number | null;
  special: boolean;
  stage: string;
  electionDate: Date;
  candidates?: Candidate[];
}

function sameSeat(a: ListedRace, b: ListedRace): boolean {
  return a.office === b.office && a.state === b.state && a.district === b.district && a.special === b.special;
}

/**
 * Races in the order given (sort with compareRaces first). A primary or runoff that follows the
 * general election for the same seat is nested under it, e.g. Louisiana's House primaries.
 */
export function RaceList({ races }: { races: ListedRace[] }) {
  const rows: { race: ListedRace; stages: ListedRace[] }[] = [];
  for (const race of races) {
    const parent = rows.at(-1);
    if (race.stage !== "general" && parent?.race.stage === "general" && sameSeat(parent.race, race)) {
      parent.stages.push(race);
    } else {
      rows.push({ race, stages: [] });
    }
  }

  return (
    <ul className="max-w-3xl border-b border-rule">
      {rows.map(({ race, stages }) => (
        <li key={race.id} className="border-t border-rule py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <Link href={`/race/${race.id}`}>{race.title}</Link>
            <span className="text-sm whitespace-nowrap text-muted">
              {stages.length > 0 && `${formatStage(race.stage)} · `}
              {formatDate(race.electionDate)}
            </span>
          </div>
          {race.candidates && <CandidateList candidates={race.candidates} compact />}
          {stages.length > 0 && (
            <ul className="mt-2 space-y-2 pl-5">
              {stages.map((stage) => (
                <li key={stage.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  {/* Visible text is the stage; the accessible name keeps the seat, so link lists stay clear. */}
                  <Link href={`/race/${stage.id}`} aria-label={stage.title}>
                    {formatStage(stage.stage)}
                  </Link>
                  <span className="text-sm whitespace-nowrap text-muted">{formatDate(stage.electionDate)}</span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
