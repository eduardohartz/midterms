import { z } from "zod";
import { prisma } from "../../lib/db";
import { fecGet } from "../sources/fec";
const reportSchema=z.object({due_date:z.string(),report_type:z.string(),report_year:z.number()});
export async function importReportingDates(){
  const rows:z.infer<typeof reportSchema>[]=[];
  let page=1,pages=1;
  do{const result=await fecGet("/reporting-dates/",{report_year:2026,min_due_date:new Date().toISOString().slice(0,10),sort:"due_date",page});rows.push(...result.results.map((r)=>reportSchema.parse(r)));pages=result.pagination?.pages??1;page++;}while(page<=pages);
  await prisma.setting.upsert({where:{key:"reportingDates"},create:{key:"reportingDates",value:JSON.stringify(rows)},update:{value:JSON.stringify(rows)}});
  return `${rows.length} reporting dates`;
}
