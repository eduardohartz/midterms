import { prisma } from "../lib/db";
import { matchNominee } from "../lib/candidates";
import { readCsv } from "./csv";
const cs = await prisma.candidate.findMany();
for (const row of await readCsv("data/nominees.csv")) { const pool = cs.filter((c) => c.raceId === row.race_id && c.party === row.party); if (!matchNominee(row as {name:string;party:string},pool)) console.log(row.race_id, row.name, '=>', pool.map((c)=>`${c.name} [${c.fecId}]`).join('; ')); }
await prisma.$disconnect();
