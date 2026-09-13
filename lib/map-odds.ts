import type { OddsEntry } from "./live-types";
export function mapOdds(markets: OddsEntry[], now = Date.now()) {
  const fresh = markets.filter(
    (m) =>
      m.probability !== null &&
      m.updatedAt &&
      now - Date.parse(m.updatedAt) < 15 * 60_000,
  );
  const platforms = Map.groupBy(fresh, (m) => m.platform);
  const totals = new Map<string, number[]>();
  for (const rows of platforms.values())
    for (const [party, choices] of Map.groupBy(rows, (m) => m.party ?? "OTH")) {
      const value = Math.min(
        1,
        choices.reduce((s, m) => s + m.probability!, 0),
      );
      totals.set(party, [...(totals.get(party) ?? []), value]);
    }
  const p = (party: string) => {
    const values = totals.get(party);
    return values ? values.reduce((s, n) => s + n, 0) / values.length : null;
  };
  const dem = p("DEM");
  if (dem !== null)
    return {
      fill:
        dem >= 0.8
          ? "#2459C7"
          : dem >= 0.6
            ? "#A9BFEA"
            : dem > 0.4
              ? "#B9B8B4"
              : dem > 0.2
                ? "#EDB0AB"
                : "#C2352B",
      detail: `${Math.round(dem * 100)}% Democratic win probability; mean across mapped platforms`,
    };
  const ranked = [...totals.keys()]
    .map((party) => ({ party, probability: p(party)! }))
    .sort((a, b) => b.probability - a.probability);
  const leader = ranked[0];
  if (!leader)
    return {
      fill: "#E4E7EC",
      detail: markets.length
        ? "No quote refreshed in the last 15 minutes"
        : "No mapped market",
    };
  return {
    fill:
      leader.party === "REP"
        ? leader.probability >= 0.8
          ? "#C2352B"
          : leader.probability >= 0.6
            ? "#EDB0AB"
            : "#B9B8B4"
        : "#8C6A1C",
    detail: `${Math.round(leader.probability * 100)}% ${leader.party === "REP" ? "Republican" : leader.party === "IND" ? "independent" : leader.party} win probability; no Democratic contract mapped`,
  };
}
