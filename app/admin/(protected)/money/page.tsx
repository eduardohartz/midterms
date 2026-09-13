import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/db";
import { moneyLeaderboard,fundingHref } from "@/lib/funding-data";
import { money } from "@/lib/money";
export const dynamic="force-dynamic";
export default async function MoneyAdmin(){
 await requireAdmin();
 const [leaderboard,pending,warnings,total,reviewed]=await Promise.all([moneyLeaderboard(),prisma.committeeFlags.findMany({where:{donorsPending:true}}),prisma.committeeFlags.findMany({where:{attributionWarning:{not:null}},take:100}),prisma.committee.count({where:{watched:true}}),prisma.committee.count({where:{watched:true,crawlCompletedAt:{not:null}}})]);
 const ids=[...new Set([...pending,...warnings].map((r)=>r.committeeId))];const names=new Map((await prisma.committee.findMany({where:{id:{in:ids}}})).map((c)=>[c.id,c.name]));
 return <><Link href="/admin">Admin dashboard</Link><h1 className="mt-5 text-2xl font-bold">Funding review</h1><p className="mt-3">{reviewed} of {total} watched committees reviewed. The upstream crawl resumes within the FEC key’s actual hourly allowance.</p><section className="mt-8"><h2 className="text-lg font-semibold">Needs grouping</h2><p className="mt-2 text-sm text-muted">Largest ungrouped roots. Add documented roots to the group registry and re-import; reported amounts are never edited.</p><ul className="mt-3 divide-y divide-rule">{leaderboard.filter((r)=>r.groupKey.includes(":")).slice(0,100).map((r)=><li key={r.groupKey} className="flex justify-between gap-4 py-2"><span>{fundingHref(r.groupKey)?<Link href={fundingHref(r.groupKey)!}>{r.groupName}</Link>:r.groupName}</span><span>{money(r.total)}</span></li>)}</ul></section><section className="mt-8"><h2 className="text-lg font-semibold">Donors pending ({pending.length})</h2><ul className="mt-3">{pending.map((r)=><li key={r.committeeId}><Link href={`/pac/${r.committeeId}`}>{names.get(r.committeeId)}</Link></li>)}</ul>{!pending.length&&<p className="mt-2">No reviewed committees currently have this flag.</p>}</section><section className="mt-8"><h2 className="text-lg font-semibold">Attribution review</h2><ul className="mt-3 divide-y divide-rule">{warnings.map((r)=><li key={r.committeeId} className="py-2"><Link href={`/pac/${r.committeeId}`}>{names.get(r.committeeId)}</Link>: {r.attributionWarning}</li>)}</ul></section></>;
}
