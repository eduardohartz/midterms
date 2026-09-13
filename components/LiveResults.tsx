"use client";
import useSWR from "swr";
import { publicFetcher } from "./OddsBar";
import type { LiveSnapshot } from "@/lib/live-types";
import { formatDateTimeET, formatPercent } from "@/lib/format";
export function useLive() {
  return useSWR<LiveSnapshot>("/api/live", publicFetcher, {
    refreshInterval: (data) => (data?.mode === "live" ? 15_000 : 60_000),
  });
}
export function LiveResults({ raceId }: { raceId: string }) {
  const { data, error } = useLive();
  const race = data?.races.find((r) => r.raceId === raceId);
  if (data?.mode !== "live" && !race?.totalVotes && !race?.call) return null;
  return (
    <section className="mt-8 border-t border-ink pt-4">
      <h2 className="text-lg font-semibold">Results</h2>
      {data?.replay && (
        <p className="mt-3 border border-notice-ink bg-notice text-notice-ink p-3 text-sm">
          Test replay: {data.replay}
        </p>
      )}
      {race?.call && (
        <p className="mt-3 font-semibold">
          Called for {race.call.candidateName}.{" "}
          <a href={race.call.url}>
            Called by {race.call.by} at {formatDateTimeET(race.call.at)}
          </a>
          .
        </p>
      )}
      {race?.totalVotes ? (
        <>
          <div className="mt-4 max-w-2xl space-y-4">
            {race.candidates.map((c) => (
              <div key={c.id}>
                <div className="flex justify-between gap-3 text-sm">
                  <span>
                    {c.name} ({c.party})
                  </span>
                  <strong>
                    {c.votes.toLocaleString("en-US")} ·{" "}
                    {formatPercent(c.votes / race.totalVotes, 1)}
                  </strong>
                </div>
                <div className="mt-1 h-3 bg-rule" aria-hidden="true">
                  <div
                    className="h-full map-fill"
                    style={{
                      width: `${(c.votes / race.totalVotes) * 100}%`,
                      background:
                        c.party === "DEM"
                          ? "#2459C7"
                          : c.party === "REP"
                            ? "#C2352B"
                            : "#8C6A1C",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">
            {race.reportingPct === null
              ? "Reporting percentage not published"
              : `${race.reportingPct.toFixed(1)}% of reporting units reporting`}
            . Totals can change as more ballots are counted.
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm">No results reported yet.</p>
      )}
      {race?.updatedAt && (
        <p className="mt-2 text-sm text-muted">
          Retrieved {formatDateTimeET(race.updatedAt)}
          {race.sourceUpdatedAt
            ? ` · Source updated ${formatDateTimeET(race.sourceUpdatedAt)}`
            : ""}
          {race.sourceUrl && (
            <>
              {" "}
              · <a href={race.sourceUrl}>Official results</a>
            </>
          )}
        </p>
      )}
      {error && (
        <p className="mt-2 text-sm">
          Results updates are delayed. These are the last totals received.
        </p>
      )}
    </section>
  );
}
export function Balance() {
  const { data } = useLive();
  return (
    <section className="border-t border-rule pt-4">
      <h2 className="text-lg font-semibold">Balance of power</h2>
      {(["H", "S"] as const).map((office) => {
        const rs =
          data?.races.filter(
            (r) =>
              r.raceId.startsWith(office + "-") &&
              !/-RO$|-DP$|-RP$/.test(r.raceId),
          ) ?? [];
        const won = {
            DEM: office === "S" ? 34 : 0,
            REP: office === "S" ? 31 : 0,
            OTH: 0,
          },
          leading = { DEM: 0, REP: 0, OTH: 0 };
        for (const r of rs) {
          const winner = r.call?.party;
          const leader = r.candidates.find((c) => c.id === r.leaderId)?.party;
          const p = winner ?? leader;
          if (p) {
            const k = p === "DEM" ? "DEM" : p === "REP" ? "REP" : "OTH";
            if (winner) won[k]++;
            else leading[k]++;
          }
        }
        const total = office === "S" ? 100 : 435;
        return (
          <div className="mt-5" key={office}>
            <div className="flex justify-between">
              <h3 className="font-semibold">
                {office === "S" ? "Senate" : "House"}
              </h3>
              <span className="text-sm text-muted">
                {office === "S" ? "51 D / 50 R" : "218"} to control
              </span>
            </div>
            <div className="mt-2 flex h-3 bg-rule" aria-hidden="true">
              <span
                style={{
                  width: `${(won.DEM / total) * 100}%`,
                  background: "#2459C7",
                }}
              />
              <span
                style={{
                  width: `${(leading.DEM / total) * 100}%`,
                  background: "#A9BFEA",
                }}
              />
              <span className="flex-1" />
              <span
                style={{
                  width: `${(leading.REP / total) * 100}%`,
                  background: "#EDB0AB",
                }}
              />
              <span
                style={{
                  width: `${(won.REP / total) * 100}%`,
                  background: "#C2352B",
                }}
              />
            </div>
            <p className="mt-2 text-sm">
              D: {won.DEM} {office === "S" ? "held or called" : "called"}
              {leading.DEM ? ` + ${leading.DEM} leading` : ""} · R: {won.REP}
              {leading.REP ? ` + ${leading.REP} leading` : ""}
            </p>
            {won.OTH + leading.OTH > 0 && (
              <p className="text-sm">
                Other: {won.OTH} called + {leading.OTH} leading
              </p>
            )}
            <p className="mt-1 text-sm text-muted">
              {office === "S"
                ? "Includes 34 seats held by Democrats and their caucus partners, and 31 held by Republicans, that are not up for election. Newly elected independents are listed separately."
                : "All 435 seats are on the ballot. Pale colors mark leads; solid colors mark calls."}
            </p>
          </div>
        );
      })}
    </section>
  );
}
