import {prisma} from '../lib/db';
import {resultConfigs} from '../worker/results/config';
const configs=await resultConfigs();const races=await prisma.race.findMany({orderBy:{id:'asc'}});let auto=0;
for(const race of races){const c=configs.find(c=>c.state===race.state);const mapped=c?.enabled&&c.adapter!=='manual'&&Object.values(c.contests).includes(race.id);if(mapped)auto++;console.log(`${race.id}\t${mapped?c?.adapter:'manual'}\t${mapped?'mapped':'November feed mapping pending'}`);}
console.log(`${auto}/${races.length} automatic; ${races.length-auto} manual fallback`);await prisma.$disconnect();
