import { prisma } from "./db";
import { Prisma } from "./generated/prisma/client";
import type { Party } from "./generated/prisma/enums";
import type { AttributionRoot } from "./attribution";
import { AGAINST } from "./support";
export interface FundingRow { candFecId:string; groupKey:string; groupName:string; category:string; forAmount:number; againstAmount:number; earmarkedAmount:number; outsideFor:number; outsideAgainst:number; passThroughAmount:number; hasPreliminary:boolean;hasPassThrough:boolean;donorsPending:boolean;hasUndisclosed:boolean;hasUnreviewed:boolean }
export async function candidateFunding(fecId:string):Promise<FundingRow[]> {return prisma.$queryRaw<FundingRow[]>`SELECT * FROM candidate_money WHERE "candFecId"=${fecId} ORDER BY "forAmount"+"againstAmount" DESC`;}
export interface LeaderRow {groupKey:string;groupName:string;category:string;forDem:number;forRep:number;againstDem:number;againstRep:number;otherAmount:number;total:number;passThroughAmount:number}
export async function moneyLeaderboard(category=""):Promise<LeaderRow[]> {
 return prisma.$queryRaw<LeaderRow[]>(Prisma.sql`SELECT m."groupKey",m."groupName",m.category,SUM(CASE WHEN c.party='DEM' THEN m."forAmount" ELSE 0 END) AS "forDem",SUM(CASE WHEN c.party='REP' THEN m."forAmount" ELSE 0 END) AS "forRep",SUM(CASE WHEN c.party='DEM' THEN m."againstAmount" ELSE 0 END) AS "againstDem",SUM(CASE WHEN c.party='REP' THEN m."againstAmount" ELSE 0 END) AS "againstRep",SUM(CASE WHEN c.party NOT IN ('DEM','REP') THEN m."forAmount"+m."againstAmount" ELSE 0 END) AS "otherAmount",SUM(m."forAmount"+m."againstAmount") AS total,SUM(m."passThroughAmount") AS "passThroughAmount" FROM candidate_money m JOIN "Candidate" c ON c."fecId"=m."candFecId" JOIN "Race" r ON r.id=c."raceId" WHERE r.stage='general' ${category?Prisma.sql`AND m.category=${category}`:Prisma.empty} GROUP BY m."groupKey",m."groupName",m.category ORDER BY total DESC LIMIT 300`);
}
export function fundingHref(key:string){return key.startsWith("cmte:")?`/pac/${key.slice(5)}`:key.includes(":")||["agg","other"].includes(key)?null:`/group/${key}`;}
export async function fundingChains(fecId:string){
 const [spend,registry]=await Promise.all([prisma.support.groupBy({by:["committeeId","kind"],where:{candFecId:fecId},_sum:{amount:true}}),prisma.groupRoot.findMany()]);
 const ids=[...new Set(spend.map((s)=>s.committeeId))];
 const [roots,committees,flags]=await Promise.all([prisma.committeeRoot.findMany({where:{committeeId:{in:ids}}}),prisma.committee.findMany({where:{id:{in:ids}}}),prisma.committeeFlags.findMany({where:{committeeId:{in:ids}}})]);
 const groups=new Map(registry.map((r)=>[r.rootKey,r.groupSlug]));
 return roots.map((r)=>({groupKey:groups.get(r.rootKey)??r.rootKey,committeeId:r.committeeId,name:committees.find((c)=>c.id===r.committeeId)?.name??r.committeeId,share:r.share,forAmount:spend.filter((s)=>s.committeeId===r.committeeId&&!AGAINST.includes(s.kind)).reduce((a,s)=>a+Number(s._sum.amount)*r.share,0),againstAmount:spend.filter((s)=>s.committeeId===r.committeeId&&AGAINST.includes(s.kind)).reduce((a,s)=>a+Number(s._sum.amount)*r.share,0),paths:r.path as unknown as AttributionRoot["path"],flags:flags.find((f)=>f.committeeId===r.committeeId)}));
}
export async function groupCandidates(slug:string){return prisma.$queryRaw<(FundingRow&{id:string;name:string;party:Party;raceId:string;title:string})[]>`SELECT m.*,c.id,c.name,c.party,c."raceId",r.title FROM candidate_money m JOIN "Candidate" c ON c."fecId"=m."candFecId" JOIN "Race" r ON r.id=c."raceId" WHERE m."groupKey"=${slug} AND r.stage='general' ORDER BY m."forAmount"+m."againstAmount" DESC`;}
