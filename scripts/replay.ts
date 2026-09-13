import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {prisma} from '../lib/db';
import {parseEnhanced} from '../worker/results/enhanced-voting';
import {applyResults} from '../worker/jobs/results';
// Hard guard: a replay can never write to the ordinary application database.
if(!new URL(process.env.DATABASE_URL!).pathname.endsWith('_replay'))throw Error('Replay requires a separate database whose name ends in _replay');
const dir=process.argv[2]??'fixtures/results/georgia-june';const speed=Number(process.argv[process.argv.indexOf('--speed')+1])||50;if(speed<=0||speed>1000)throw Error('Invalid replay speed');
const raw=JSON.parse(await readFile(`${dir}/data.json`,'utf8'));const contest=raw.ballotItems[0];
const raceId='S-GA';const title='REPLAY · Georgia Republican Senate primary runoff';
await prisma.race.upsert({where:{id:raceId},create:{id:raceId,title,state:'GA',office:'S',stage:'general',electionDate:new Date(raw.election.electionDate)},update:{title,electionDate:new Date(raw.election.electionDate)}});
const choices:Record<string,string>={};for(const c of contest.summaryResults.ballotOptions){const id=`replay:${c.id}`;choices[c.id]=id;await prisma.candidate.upsert({where:{id},create:{id,raceId,name:c.name[0].text,party:'REP',nominee:true},update:{}});}
for(const [key,value] of [['mode','live'],['replay','Recorded primary totals in an isolated test database. These are not November results.']])await prisma.setting.upsert({where:{key},create:{key,value},update:{value}});
// These are recorded final totals, not invented intermediate precinct totals. Two identical snapshots verify idempotent polling.
const config={state:'GA',adapter:'enhanced-voting' as const,url:null,sourceUrl:'https://results.sos.ga.gov/results/public/Georgia/elections/06162026GeneralPrimaryRunoff',electionDate:raw.election.electionDate,enabled:false,contests:{[contest.id]:raceId},choices};
console.log('Replay prepared. A recorded snapshot arrives in 3 seconds; watching clients update on their next poll.');await delay(3000);
for(let i=0;i<2;i++){console.log(await applyResults(parseEnhanced(raw,config)));if(i===0)await delay(60_000/speed);}
console.log('Recorded replay finished.');await prisma.$disconnect();
