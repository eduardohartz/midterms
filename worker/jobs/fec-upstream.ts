import { createHash } from "node:crypto";
import { z } from "zod";
import { prisma } from "../../lib/db";
import { Prisma } from "../../lib/generated/prisma/client";
import { MONEY_RULES, normalizeOrg } from "../../lib/money-rules";
import { fecGet, FecBudgetError } from "../sources/fec";
const detailSchema = z.object({ name:z.string(),first_file_date:z.string().nullable(),filing_frequency:z.string().nullable(),committee_type:z.string().nullable(),organization_type:z.string().nullable() });
const totalsSchema = z.object({ receipts:z.number().nullable(),coverage_end_date:z.string().nullable() });
export const receiptSchema = z.object({ sub_id:z.union([z.string(),z.number()]),contributor_name:z.string().nullable(),contributor_id:z.string().nullable(),entity_type:z.string().nullable(),contribution_receipt_amount:z.number(),contribution_receipt_date:z.string().nullable(),memo_code:z.string().nullable(),pdf_url:z.string().nullable().optional() });
type Source = { key:string; name:string; type:"COMMITTEE"|"ORG"|"INDIVIDUAL"|"INDIVIDUALS_AGG"; cmteId:string|null; amount:number; urls:string[]; latest:string|null };
type Crawl = { id:string; phase:"detail"|"totals"|"receipts"|"publish"; detail?:z.infer<typeof detailSchema>; totals?:z.infer<typeof totalsSchema>; cursor?:Record<string,string|number>; sources:Record<string,Source>; pages:number };
const CHECKPOINT="upstreamCrawl";
/** Small individuals retain only a one-way name key until their aggregate crosses the public threshold. */
export function accumulateReceipt(sources: Record<string,Source>, input: unknown) {
  const r=receiptSchema.parse(input);
  if(r.memo_code==="X" || !r.contributor_name || !Number.isFinite(r.contribution_receipt_amount))return;
  const type=r.contributor_id?.startsWith("C")?"COMMITTEE":r.entity_type==="IND"?"INDIVIDUAL":"ORG";
  const normalized=normalizeOrg(r.contributor_name);
  const key=type==="COMMITTEE"?`cmte:${r.contributor_id}`:type==="ORG"?`org:${normalized}`:`ind:${createHash("sha256").update(normalized).digest("hex")}`;
  const s=sources[key]??{key,name:type==="INDIVIDUAL"?"Individual donors":r.contributor_name,type,cmteId:type==="COMMITTEE"?r.contributor_id:null,amount:0,urls:[],latest:null};
  s.amount+=r.contribution_receipt_amount;
  if(type==="INDIVIDUAL")s.name=s.amount>=MONEY_RULES.individualNamedMin?r.contributor_name:"Individual donors";
  if(type!=="INDIVIDUAL" && r.pdf_url && !s.urls.includes(r.pdf_url))s.urls.push(r.pdf_url);
  if(r.contribution_receipt_date && (!s.latest || r.contribution_receipt_date>s.latest))s.latest=r.contribution_receipt_date;
  sources[key]=s;
}
async function checkpoint(c: Crawl){await prisma.setting.upsert({where:{key:CHECKPOINT},create:{key:CHECKPOINT,value:JSON.stringify(c)},update:{value:JSON.stringify(c)}});}
export async function crawlUpstream() {
  // Absolute activity prevents an unrelated refund from making a significant spender disappear.
  await prisma.$executeRaw`UPDATE "Committee" SET watched=true,"crawlDepth"=0 WHERE id IN (SELECT "committeeId" FROM "Support" GROUP BY "committeeId" HAVING SUM(ABS(amount)) >= ${MONEY_RULES.watchMinSupport})`;
  let completed=0;
  try {
    while(true) {
      const saved=await prisma.setting.findUnique({where:{key:CHECKPOINT}});
      let c:Crawl;
      if(saved)c=JSON.parse(saved.value) as Crawl;
      else {
        const [next]=await prisma.$queryRaw<{id:string}[]>`SELECT c.id FROM "Committee" c LEFT JOIN (SELECT "committeeId",SUM(ABS(amount)) AS activity FROM "Support" GROUP BY "committeeId") s ON s."committeeId"=c.id WHERE c.watched AND (c."crawlCompletedAt" IS NULL OR c."crawlCompletedAt" < NOW()-INTERVAL '1 day') ORDER BY (c."crawlCompletedAt" IS NULL) DESC,COALESCE(s.activity,0) DESC,c.id LIMIT 1`;
        if(!next)break;
        c={id:next.id,phase:"detail",sources:{},pages:0};await checkpoint(c);
      }
      if(c.phase==="detail") { const response=await fecGet(`/committee/${c.id}/`);if(!response.results.length)throw new Error(`No committee detail for ${c.id}`);c.detail=detailSchema.parse(response.results[0]);c.phase="totals";await checkpoint(c); }
      if(c.phase==="totals") {const response=await fecGet(`/committee/${c.id}/totals/`,{cycle:2026});c.totals=response.results.length?totalsSchema.parse(response.results[0]):{receipts:null,coverage_end_date:null};c.phase="receipts";await checkpoint(c);}
      if(c.phase==="receipts" && c.totals?.coverage_end_date) {
        while(true) {
          const result=await fecGet("/schedules/schedule_a/",{committee_id:c.id,two_year_transaction_period:2026,min_amount:MONEY_RULES.sourceMin,max_date:c.totals.coverage_end_date.slice(0,10),sort:"contribution_receipt_date",...c.cursor});
          for(const receipt of result.results)accumulateReceipt(c.sources,receipt);
          c.pages++;
          const cursor=Object.fromEntries(Object.entries(result.pagination?.last_indexes??{}).filter((v):v is [string,string|number]=>v[1]!==null));
          if(result.results.length<100 || !Object.keys(cursor).length){c.cursor=undefined;c.phase="publish";await checkpoint(c);break;}
          if(JSON.stringify(cursor)===JSON.stringify(c.cursor))throw new Error(`Non-advancing FEC cursor for ${c.id}`);
          c.cursor=cursor;await checkpoint(c);
        }
      }
      if(c.phase==="receipts"){c.phase="publish";await checkpoint(c);}
      const recipient=await prisma.committee.findUniqueOrThrow({where:{id:c.id}});
      const sources=Object.values(c.sources);
      const visible=sources.filter((s)=>s.type!=="INDIVIDUAL" || s.amount>=MONEY_RULES.individualNamedMin);
      const aggregate=sources.filter((s)=>s.type==="INDIVIDUAL" && s.amount<MONEY_RULES.individualNamedMin).reduce((v,s)=>v+s.amount,0);
      const data:Prisma.ReceiptCreateManyInput[]=visible.map((s)=>({id:`source:${c.id}:${s.key}`,recipientId:c.id,sourceType:s.type,sourceCmteId:s.cmteId,sourceName:s.name,sourceKey:s.type==="INDIVIDUAL"?`ind:${normalizeOrg(s.name)}`:s.key,amount:s.amount,date:s.latest?new Date(s.latest):null,sourceUrl:s.urls[0]??`https://www.fec.gov/data/receipts/?committee_id=${c.id}&two_year_transaction_period=2026`}));
      if(aggregate)data.push({id:`agg:${c.id}`,recipientId:c.id,sourceType:"INDIVIDUALS_AGG",sourceName:"Individual donors",sourceKey:"agg",amount:aggregate});
      await prisma.$transaction(async(tx)=>{
        await tx.receipt.deleteMany({where:{recipientId:c.id}});
        if(data.length)await tx.receipt.createMany({data});
        await tx.committee.update({where:{id:c.id},data:{name:c.detail!.name,firstFileDate:c.detail!.first_file_date?new Date(c.detail!.first_file_date):null,filingFrequency:c.detail!.filing_frequency,totalReceipts:c.totals!.receipts,receiptsThrough:c.totals!.coverage_end_date?new Date(c.totals!.coverage_end_date):null,crawlCompletedAt:new Date()}});
        if(recipient.crawlDepth<MONEY_RULES.maxDepth)for(const s of sources.filter((s)=>s.cmteId && s.amount>=MONEY_RULES.upstreamMinEdge)) {
          const prior=await tx.committee.findUnique({where:{id:s.cmteId!},select:{watched:true,crawlDepth:true}});
          await tx.committee.upsert({where:{id:s.cmteId!},create:{id:s.cmteId!,name:s.name,watched:true,crawlDepth:recipient.crawlDepth+1},update:{watched:true,crawlDepth:prior?.watched?Math.min(prior.crawlDepth,recipient.crawlDepth+1):recipient.crawlDepth+1}});
        }
        await tx.setting.delete({where:{key:CHECKPOINT}});
      },{timeout:120_000});
      completed++;
    }
  } catch(error) { if(error instanceof FecBudgetError)return `${completed} committees completed; hourly budget reached, checkpoint saved`;throw error; }
  return `${completed} committees completed`;
}
