import {prisma} from '../../lib/db';
import {resultConfigs} from '../results/config';
import {conditional} from '../results/http';
import {parseEnhanced} from '../results/enhanced-voting';
import {parseClarity} from '../results/clarity';
import {type ResultsBatch} from '../results/types';
export async function applyResults(batch:ResultsBatch,manual=false){
 const pairs=new Set<string>();for(const r of batch.rows){const k=`${r.raceId}:${r.candidateId}`;if(pairs.has(k))throw Error(`Duplicate result ${k}`);pairs.add(k);}
 await prisma.$transaction(async tx=>{
 for(const r of batch.rows){const c=await tx.candidate.findUnique({where:{id:r.candidateId}});if(!c||c.raceId!==r.raceId)throw Error('Mapped candidate does not belong to race');}
 const statuses=new Map((await tx.raceStatus.findMany({where:{raceId:{in:batch.statuses.map(s=>s.raceId)}}})).map(s=>[s.raceId,s]));
 for(const r of batch.rows){if(!manual&&statuses.get(r.raceId)?.manualOverride)continue;const prior=await tx.resultRow.findUnique({where:{raceId_candidateId:{raceId:r.raceId,candidateId:r.candidateId}}});await tx.resultRow.upsert({where:{raceId_candidateId:{raceId:r.raceId,candidateId:r.candidateId}},create:r,update:{votes:r.votes}});if(prior&&r.votes<prior.votes)await tx.raceStatus.upsert({where:{raceId:r.raceId},create:{raceId:r.raceId,flagged:'Votes decreased; review source correction'},update:{flagged:'Votes decreased; review source correction'}});}
 for(const s of batch.statuses){if(!manual&&statuses.get(s.raceId)?.manualOverride)continue;const data={reportingPct:s.reportingPct,sourceUpdatedAt:s.sourceUpdatedAt?new Date(s.sourceUpdatedAt):null,resultSourceUrl:batch.sourceUrl,lastFetchedAt:new Date(),...(manual?{manualOverride:true}:{})};await tx.raceStatus.upsert({where:{raceId:s.raceId},create:{raceId:s.raceId,...data},update:data});}
 },{timeout:30_000});return `${batch.rows.length} result rows; ${batch.warnings.length} mapping warnings`;
}
export async function updateResults(){if((await prisma.setting.findUnique({where:{key:'mode'}}))?.value!=='live')return 'Pre-election mode; results paused';let count=0;const failures:string[]=[];
 for(const config of await resultConfigs()){if(!config.enabled||config.adapter==='manual'||!config.url)continue;try{
 let url=config.url;if(config.adapter==='clarity'){const pointer=await conditional(new URL('current_ver.txt',url).toString());const version=pointer.response.status===304?null:(await pointer.response.text()).trim();if(!version)continue;if(!/^\d+$/.test(version))throw Error('Invalid Clarity version');url=new URL(`${version}/json/sum.json`,url).toString();/* Re-read the small pointer each time; summary ETags avoid re-ingesting unchanged totals. */}
 const fetch=await conditional(url);if(fetch.response.status===304)continue;const raw=await fetch.response.json();const batch=config.adapter==='clarity'?parseClarity(raw,config):parseEnhanced(raw,config);console.log(config.state,await applyResults(batch));if(batch.warnings.length)console.warn(config.state,batch.warnings.slice(0,20).join('; '));fetch.commit();count++;
 }catch(error){failures.push(`${config.state}: ${error instanceof Error?error.message:'Source unavailable'}`);}}
 if(failures.length)throw Error(failures.join('; '));return `${count} official state feeds updated`;
}
