import { prisma } from "../lib/db";
import { importSupport } from "../worker/jobs/fec-support";
try { console.log(await importSupport()); } finally { await prisma.$disconnect(); }
