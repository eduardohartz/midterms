import { prisma } from "../lib/db";
import { rebuildAttribution } from "../worker/jobs/attribution";
try {console.log(await rebuildAttribution());}finally{await prisma.$disconnect();}
