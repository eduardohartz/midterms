import { prisma } from "../lib/db";
import { normalizeOrg } from "../lib/money-rules";
import { readCsv } from "./csv";
try {
  const rows = await readCsv("data/groups.csv");
  const groups: import("../lib/generated/prisma/client").Prisma.GroupCreateManyInput[] = [], roots = new Map<string, { rootKey: string; groupSlug: string; donorsDisclosed: boolean }>();
  const committees = new Set((await prisma.committee.findMany({ select: { id: true } })).map((c)=>c.id));
  for (const r of rows) {
    if (!/^[a-z0-9-]+$/.test(r.slug) || !r.name || !r.category || !/^https:\/\//.test(r.source_url)) throw new Error(`Invalid group ${r.slug}`);
    if (!["true","false"].includes(r.donors_disclosed)) throw new Error("Invalid disclosure flag");
    groups.push({ slug:r.slug,name:r.name,category:r.category,description:r.description,donorsDisclosed:r.donors_disclosed==="true",sourceUrl:r.source_url });
    const ids=r.root_committee_ids.split(";").filter(Boolean);
    for(const id of ids)if(!committees.has(id))throw new Error(`Unresolved committee ${id} in ${r.slug}`);
    const keys=[...ids.map((id)=>`cmte:${id}`),...r.root_org_names.split(";").filter(Boolean).map((n)=>`org:${normalizeOrg(n)}`)];
    for(const key of keys){if(roots.has(key)&&roots.get(key)!.groupSlug!==r.slug)throw new Error(`Duplicate group root ${key}`);roots.set(key,{rootKey:key,groupSlug:r.slug,donorsDisclosed:key.startsWith("cmte:C0")?true:r.donors_disclosed==="true"});}
  }
  await prisma.$transaction(async(tx)=>{
    await tx.groupRoot.deleteMany();
    for(const g of groups)await tx.group.upsert({where:{slug:g.slug},create:g,update:g});
    await tx.group.deleteMany({where:{slug:{notIn:groups.map((g)=>g.slug)}}});
    await tx.groupRoot.createMany({data:[...roots.values()]});
  });
  console.log(`${groups.length} verified groups; ${roots.size} distinct roots`);
} finally { await prisma.$disconnect(); }
