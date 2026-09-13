export const MONEY_RULES = {
  watchMinSupport: 10_000,
  upstreamMinEdge: 25_000,
  sourceMin: 5_000,
  individualNamedMin: 100_000,
  passThroughShare: 0.75,
  passThroughSources: 2,
  maxDepth: 3,
  newCommitteeSince: "2025-01-01",
  reconciliationTolerance: 1,
} as const;
export const MONEY_LABELS = {
  aggregate: "Individual donors",
  other: "Other / unitemized",
  pending: "Donors not disclosed yet",
  unreviewed: "Funding not reviewed yet",
  nonprofit: "Nonprofit: donors not public",
  llc: "LLC: owners not public",
  estimate:
    "Estimated from each source’s share of funding. Filings do not show which donor paid for a particular ad or expense.",
  inconsistent:
    "Reported receipts do not add up; funding estimates are on hold",
};
export function normalizeOrg(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\b(L L C|LLC|INCORPORATED|INC|CORPORATION|CORP)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
