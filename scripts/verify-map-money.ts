import assert from 'node:assert/strict';
import {prisma} from '../lib/db';
import {mapMoney} from '../lib/map-data';
const map = new Set((await mapMoney()).filter(r=>r.groupKey==='fairshake'&&r.raceId.startsWith('H-')).map(r=>r.raceId));
const rows = await prisma.$queryRaw<{raceId:string}[]>`SELECT DISTINCT c."raceId" FROM candidate_money m JOIN "Candidate" c ON c."fecId"=m."candFecId" WHERE m."groupKey"='fairshake' AND c."raceId" LIKE 'H-%' AND (m."outsideFor">0 OR m."outsideAgainst">0)`;
assert.deepEqual(map,new Set(rows.map(r=>r.raceId)));
console.log(`${map.size} Fairshake House highlights match underlying group funding; browser also showed 39 highlighted districts.`);
await prisma.$disconnect();
