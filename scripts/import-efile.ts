import { prisma } from "../lib/db";
import { importEfile } from "../worker/jobs/fec-efile-ie";
try { console.log(await importEfile()); } finally { await prisma.$disconnect(); }
