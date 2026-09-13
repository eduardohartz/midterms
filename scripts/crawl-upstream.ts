import { prisma } from "../lib/db";
import { crawlUpstream } from "../worker/jobs/fec-upstream";
import { rebuildAttribution } from "../worker/jobs/attribution";
try {console.log(await crawlUpstream());console.log(await rebuildAttribution());}finally{await prisma.$disconnect();}
