import type { SupportKind } from "./generated/prisma/enums";
import { dollars, fecDate } from "../worker/sources/bulk";
export const SUPPORT_KINDS: Record<string, SupportKind> = { "24K": "CONTRIBUTION", "24E": "IE_SUPPORT", "24A": "IE_OPPOSE", "24C": "COORDINATED", "24F": "COMM_SUPPORT", "24N": "COMM_OPPOSE" };
export const AGAINST: SupportKind[] = ["IE_OPPOSE", "COMM_OPPOSE"];
export const OUTSIDE: SupportKind[] = ["IE_SUPPORT", "IE_OPPOSE", "COMM_SUPPORT", "COMM_OPPOSE"];
export const KIND_LABELS: Record<SupportKind, string> = { CONTRIBUTION: "Direct contributions", EARMARKED: "Bundled (earmarked)", IE_SUPPORT: "Outside spending for", COMM_SUPPORT: "Communication costs for", IE_OPPOSE: "Outside spending against", COMM_OPPOSE: "Communication costs against", COORDINATED: "Party coordinated" };
export function parseSupport(row: string[], source: "pas2" | "indiv", links: Map<string, string>, conduits: Set<string>) {
  const expected = source === "pas2" ? 22 : 21;
  if (row.length !== expected) throw new Error(`${source}: expected ${expected} columns, got ${row.length}`);
  const earmark = source === "indiv" && ["24I", "24T"].includes(row[5]);
  const kind = earmark ? "EARMARKED" as const : source === "pas2" ? SUPPORT_KINDS[row[5]] : undefined;
  if (!kind || earmark && conduits.has(row[0])) return null;
  const fecId = source === "pas2" ? row[16] || links.get(row[15]) : links.get(row[15]);
  if (!fecId || !/^[HS]/.test(fecId)) return null;
  const offset = source === "pas2" ? 1 : 0;
  const image = row[4];
  return { id: row[20 + offset], committeeId: row[0], candFecId: fecId, kind, amount: dollars(row[14]), date: fecDate(row[13]), origin: "BULK" as const, memo: row[18 + offset] === "X", payee: null, filingId: row[17 + offset] || null, transactionId: row[16 + offset] || null, sourceUrl: /^\d+$/.test(image) ? `https://docquery.fec.gov/cgi-bin/fecimg/?${image}` : `https://www.fec.gov/data/committee/${row[0]}/?cycle=2026` };
}
/** Exact filing + transaction identity prevents date-watermark deletion of unrelated filings. */
export function sameFiling(a: { committeeId: string; filingId: string | null; transactionId: string | null }, b: typeof a): boolean { return !!a.filingId && !!a.transactionId && a.committeeId === b.committeeId && a.filingId === b.filingId && a.transactionId === b.transactionId; }
export function committeeBadges(c: { type: string | null; designation: string | null; orgType: string | null }) {
  return [({ O: "Super PAC", V: "Hybrid PAC", W: "Hybrid PAC", Q: "PAC", N: "PAC", X: "Party", Y: "Party", H: "Candidate committee", S: "Candidate committee", P: "Candidate committee" } as Record<string, string>)[c.type ?? ""], c.designation === "D" ? "Leadership PAC" : null, ({ C: "Corporate", L: "Labor", T: "Trade", M: "Membership", V: "Cooperative", W: "Corporation without capital stock" } as Record<string, string>)[c.orgType ?? ""]].filter((s): s is string => !!s);
}
