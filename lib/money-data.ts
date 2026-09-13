import { prisma } from "./db";
import { Prisma } from "./generated/prisma/client";
import type { SupportKind, Party } from "./generated/prisma/enums";
export interface DirectMoneyRow { committeeId: string; name: string; type: string | null; designation: string | null; orgType: string | null; kind: SupportKind; amount: string; preliminary: boolean; sourceUrls: string[] }
export async function directMoney(fecId: string): Promise<DirectMoneyRow[]> {
  return prisma.$queryRaw<DirectMoneyRow[]>`SELECT s."committeeId",c.name,c.type,c.designation,c."orgType",s.kind,SUM(s.amount)::text AS amount,BOOL_OR(s.origin = 'EFILE') AS preliminary,ARRAY_REMOVE(ARRAY_AGG(DISTINCT s."sourceUrl"),NULL) AS "sourceUrls" FROM "Support" s JOIN "Committee" c ON c.id = s."committeeId" WHERE s."candFecId" = ${fecId} GROUP BY s."committeeId",c.name,c.type,c.designation,c."orgType",s.kind ORDER BY SUM(s.amount) DESC`;
}
export interface PacCandidateRow { id: string; name: string; party: Party; raceId: string; title: string; kind: SupportKind; amount: string; preliminary: boolean }
export async function pacCandidates(id: string): Promise<PacCandidateRow[]> {
  return prisma.$queryRaw<PacCandidateRow[]>(Prisma.sql`SELECT c.id,c.name,c.party,c."raceId",r.title,s.kind,SUM(s.amount)::text AS amount,BOOL_OR(s.origin = 'EFILE') AS preliminary FROM "Support" s JOIN "Candidate" c ON c."fecId"=s."candFecId" JOIN "Race" r ON r.id=c."raceId" WHERE s."committeeId"=${id} AND r.stage='general' GROUP BY c.id,c.name,c.party,c."raceId",r.title,s.kind ORDER BY SUM(s.amount) DESC`);
}
