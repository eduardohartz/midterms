import { readFile } from "node:fs/promises";
import { prisma } from "../lib/db";
import { normalizeOrg } from "../lib/money-rules";
import { rebuildAttribution } from "../worker/jobs/attribution";
import type { Prisma } from "../lib/generated/prisma/client";
// Import real recorded source responses, not synthetic test committees.
try{
 for(const file of ["cpp","ecw"]){
  const f=JSON.parse(await readFile(`fixtures/fec/${file}.json`,"utf8"));const d=f.detail.results[0],t=f.totals.results[0];
  const receipts:Prisma.ReceiptCreateManyInput[]=f.receipts.results.filter((r:{memo_code:string|null})=>r.memo_code!=="X").map((r:{sub_id:string;contributor_name:string;contributor_id:string|null;entity_type:string;contribution_receipt_amount:number;contribution_receipt_date:string;pdf_url:string})=>({id:String(r.sub_id),recipientId:d.committee_id,sourceName:r.contributor_name,sourceCmteId:r.contributor_id,sourceType:r.contributor_name==="Individual donors"?"INDIVIDUALS_AGG":r.contributor_id?"COMMITTEE":r.entity_type==="IND"?"INDIVIDUAL":"ORG",sourceKey:r.contributor_name==="Individual donors"?"agg":r.contributor_id?`cmte:${r.contributor_id}`:`${r.entity_type==="IND"?"ind":"org"}:${normalizeOrg(r.contributor_name)}`,amount:r.contribution_receipt_amount,date:new Date(r.contribution_receipt_date),sourceUrl:r.pdf_url}));
  await prisma.$transaction(async(tx)=>{await tx.committee.update({where:{id:d.committee_id},data:{firstFileDate:new Date(d.first_file_date),filingFrequency:d.filing_frequency,totalReceipts:t.receipts,receiptsThrough:new Date(t.coverage_end_date),watched:true,crawlCompletedAt:new Date()}});await tx.receipt.deleteMany({where:{recipientId:d.committee_id}});await tx.receipt.createMany({data:receipts});});
 }
 const reports=JSON.parse(await readFile("fixtures/fec/reporting-dates.json","utf8")).results;
 await prisma.setting.upsert({where:{key:"reportingDates"},create:{key:"reportingDates",value:JSON.stringify(reports)},update:{value:JSON.stringify(reports)}});
 console.log(await rebuildAttribution());
}finally{await prisma.$disconnect();}
