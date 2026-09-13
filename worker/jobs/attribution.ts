import { prisma } from "../../lib/db";
import { Prisma } from "../../lib/generated/prisma/client";
import { calculateAttribution } from "../../lib/attribution";
export async function rebuildAttribution() {
  const [committees,receipts,roots,activity]=await Promise.all([prisma.committee.findMany({where:{OR:[{watched:true},{support:{some:{}}}]}}),prisma.receipt.findMany(),prisma.groupRoot.findMany(),prisma.support.groupBy({by:["committeeId"],_sum:{amount:true}})]);
  const amounts=new Map(activity.map((r)=>[r.committeeId,Number(r._sum.amount)]));
  const result=calculateAttribution(committees.map((c)=>({id:c.id,name:c.name,totalReceipts:c.totalReceipts===null?null:Number(c.totalReceipts),firstFileDate:c.firstFileDate?.toISOString().slice(0,10)??null,hasReport:!!c.receiptsThrough,watched:c.watched,supportTotal:amounts.get(c.id)??0,crawlComplete:!!c.crawlCompletedAt})),receipts.map((r)=>({...r,amount:Number(r.amount)})),roots);
  await prisma.$transaction(async(tx)=>{
    await tx.committeeRoot.deleteMany();await tx.committeeFlags.deleteMany();
    for(let i=0;i<result.roots.length;i+=1000)await tx.committeeRoot.createMany({data:result.roots.slice(i,i+1000).map((r)=>({...r,path:r.path as unknown as Prisma.InputJsonValue}))});
    for(let i=0;i<result.flags.length;i+=1000)await tx.committeeFlags.createMany({data:result.flags.slice(i,i+1000)});
    await tx.setting.upsert({where:{key:"attributionUpdatedAt"},create:{key:"attributionUpdatedAt",value:new Date().toISOString()},update:{value:new Date().toISOString()}});
  },{timeout:120_000});
  return `${result.roots.length} roots for ${committees.length} committees`;
}
