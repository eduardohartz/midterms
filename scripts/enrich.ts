import { prisma } from "../lib/db";
import { enrichCandidates } from "../worker/jobs/enrich";
try { console.log(await enrichCandidates()); } finally { await prisma.$disconnect(); }
