import { prisma } from "../lib/db";
import { importCandidates } from "../worker/jobs/fec-bulk";
try { console.log(await importCandidates()); } finally { await prisma.$disconnect(); }
