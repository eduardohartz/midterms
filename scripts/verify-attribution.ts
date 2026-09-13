import assert from "node:assert/strict";
import { prisma } from "../lib/db";
try{
 const bad=await prisma.$queryRaw<{committeeId:string;share:number}[]>`SELECT "committeeId",SUM(share) AS share FROM "CommitteeRoot" GROUP BY "committeeId" HAVING ABS(SUM(share)-1)>0.000000001`;
 assert.equal(bad.length,0);
 const mismatch=await prisma.$queryRaw<{candFecId:string}[]>`SELECT a."candFecId" FROM (SELECT "candFecId",SUM(amount) AS amount FROM "Support" GROUP BY "candFecId") a JOIN (SELECT "candFecId",SUM("forAmount"+"againstAmount") AS amount FROM candidate_money GROUP BY "candFecId") b USING("candFecId") WHERE ABS(a.amount-b.amount)>1`;
 assert.equal(mismatch.length,0);
 const flags=await prisma.committeeFlags.findUniqueOrThrow({where:{committeeId:"C00935809"}});assert.equal(flags.passThrough,false);
 for(const [group,ids] of [["fairshake",["C00848440","C00836221"]],["leading-the-future",["C00923417","C00916692"]],["public-first",["C00928374","C00928390"]]] as const) for(const id of ids){const root=await prisma.groupRoot.findUniqueOrThrow({where:{rootKey:`cmte:${id}`}});assert.equal(root.groupSlug,group);}
 console.log("All committee shares sum to 1; all candidate attributed totals conserve reported money within $1; Illinois and registered networks verified.");
}finally{await prisma.$disconnect();}
