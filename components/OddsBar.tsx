"use client";
import useSWR from "swr";
import { formatDateTimeET, formatInteger, formatPercent } from "@/lib/format";
import type { OddsEntry } from "@/lib/live-types";
export const publicFetcher = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw Error("Latest data unavailable");
  return r.json();
};
export function useOdds(filter?: { raceId?: string; scope?: string }) {
  const query = filter?.raceId
    ? `?race=${encodeURIComponent(filter.raceId)}`
    : filter?.scope
      ? `?scope=${filter.scope}`
      : "";
  return useSWR<OddsEntry[]>("/api/odds" + query, publicFetcher, {
    refreshInterval: 30_000,
  });
}
export function OddsBar({
  raceId,
  scope,
}: {
  raceId?: string;
  scope?: string;
}) {
  const { data, error } = useOdds({ raceId, scope });
  const rows =
    data?.filter((m) =>
      raceId ? m.raceId === raceId : !m.raceId && m.scope === scope,
    ) ?? [];
  return (
    <section
      className="mt-8 border-t border-ink pt-4"
      aria-label={`${scope ?? "Race"} market odds`}
    >
      <h2 className="text-lg font-semibold">
        {scope ? `${scope} control odds` : "Market odds"}
      </h2>
      <p className="mt-1 text-sm text-muted">
        Prices reflect market trading. Each platform sets its own rules for
        deciding the outcome.
      </p>
      {!data ? (
        <p className="mt-3 text-sm">
          {error ? "Odds unavailable. Try again shortly." : "Loading odds…"}
        </p>
      ) : !rows.length ? (
        <p className="mt-3 text-sm text-muted">
          No reviewed market is available yet.
        </p>
      ) : (
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          {(["KALSHI", "POLYMARKET"] as const).map((platform) => (
            <div key={platform}>
              <h3 className="text-sm font-semibold">
                {platform === "KALSHI" ? "Kalshi" : "Polymarket"}
              </h3>
              {rows
                .filter((m) => m.platform === platform)
                .map((m) => (
                  <div className="mt-3" key={m.id}>
                    <div className="flex justify-between gap-2 text-sm">
                      {m.url ? (
                        <a href={m.url} rel="noreferrer" target="_blank">
                          {m.label}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        <span>{m.label}</span>
                      )}
                      <strong>
                        {m.probability === null
                          ? "Pending"
                          : formatPercent(m.probability, 1)}
                      </strong>
                    </div>
                    <div className="mt-1 h-1.5 bg-rule" aria-hidden="true">
                      <div
                        className="h-full"
                        style={{
                          width: `${(m.probability ?? 0) * 100}%`,
                          background:
                            m.party === "DEM"
                              ? "#2459C7"
                              : m.party === "REP"
                                ? "#C2352B"
                                : "#8C6A1C",
                        }}
                      />
                    </div>
                    {m.points.length > 1 && (
                      <svg
                        viewBox="0 0 200 32"
                        className="mt-1 h-8 w-full"
                        role="img"
                        aria-label={`30-day price history for ${m.label}; ${m.points.length} observations`}
                      >
                        <polyline
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          points={m.points
                            .map((p) => {
                              const first = Date.parse(m.points[0].t),
                                last = Date.parse(m.points.at(-1)!.t);
                              return `${((Date.parse(p.t) - first) / (last - first || 1)) * 200},${31 - p.p * 30}`;
                            })
                            .join(" ")}
                        />
                      </svg>
                    )}
                    <p className="mt-1 text-sm text-muted">
                      {m.volume === null
                        ? "Volume unavailable"
                        : `${formatInteger(m.volume)} ${platform === "KALSHI" ? "contracts traded" : "USD volume"}`}
                      <br />
                      {m.updatedAt
                        ? `Updated ${formatDateTimeET(m.updatedAt)}`
                        : "Waiting for the first quote"}
                    </p>
                  </div>
                ))}
              {!rows.some((m) => m.platform === platform) && (
                <p className="mt-2 text-sm text-muted">No linked market yet.</p>
              )}
            </div>
          ))}
        </div>
      )}
      {error && data && (
        <p className="mt-3 text-sm">
          Price updates are delayed. These are the last quotes received.
        </p>
      )}
    </section>
  );
}
