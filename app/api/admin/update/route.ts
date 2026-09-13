import {limitedBody} from "@/lib/request-body";
import {requireAdmin} from '@/lib/admin-auth';
import {adminUpdate} from '@/lib/admin-update';
import {prisma} from '@/lib/db';
import {applyResults} from '@/worker/jobs/results';
import {revalidatePath} from 'next/cache';
export async function POST(request:Request){
 const denied=await requireAdmin('api');if(denied)return denied;
 const origin=request.headers.get('origin');if(!origin||origin!==new URL(process.env.SITE_URL??request.url).origin)return Response.json({error:'Invalid origin'},{status:403,headers:{'Cache-Control':'no-store'}});
 if(Number(request.headers.get('content-length')??0)>32_768)return new Response(null,{status:413});
 try {if(!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return Response.json({error:"Expected a form submission"},{status:415});const form=new URLSearchParams(await limitedBody(request,32_768));const raw:Record<string,unknown>=Object.fromEntries(form);if(raw.operation==='manual')raw.rows=form.getAll('candidateId').map(id=>({candidateId:id,votes:form.get(`votes:${id}`)}));const data=adminUpdate.parse(raw);let raceId='raceId' in data?data.raceId:null;
 if(data.operation==='mode')await prisma.setting.upsert({where:{key:'mode'},create:{key:'mode',value:data.mode},update:{value:data.mode}});
 else if(data.operation==='nominee'){const c=await prisma.candidate.update({where:{id:data.candidateId},data:{nominee:data.nominee==='true'}});raceId=c.raceId;revalidatePath(`/candidate/${c.id}`);revalidatePath(`/state/${c.raceId.split('-')[1].toLowerCase()}`);}
 else if(data.operation==='manual')await applyResults({rows:data.rows.map(r=>({...r,raceId:data.raceId})),statuses:[{raceId:data.raceId,reportingPct:data.reportingPct,sourceUpdatedAt:new Date().toISOString()}],warnings:[],sourceUrl:data.sourceUrl},true);
 else if(data.operation==='call'){const candidate=await prisma.candidate.findUnique({where:{id:data.candidateId}});if(candidate?.raceId!==data.raceId)throw Error('Candidate must belong to this race');if(Date.parse(data.calledAt)>Date.now()+60_000)throw Error('A call cannot be dated in the future');const call={calledCandidateId:data.candidateId,calledBy:data.calledBy,calledUrl:data.calledUrl,calledAt:new Date(data.calledAt)};await prisma.raceStatus.upsert({where:{raceId:data.raceId},create:{raceId:data.raceId,...call},update:call});}
 else if(data.operation==='job')await prisma.setting.upsert({where:{key:`run:${data.job}`},create:{key:`run:${data.job}`,value:new Date().toISOString()},update:{value:new Date().toISOString()}});
 else {const update=data.operation==='uncall'?{calledCandidateId:null,calledBy:null,calledUrl:null,calledAt:null}:data.operation==='resume-feed'?{manualOverride:false}:{flagged:null};await prisma.raceStatus.update({where:{raceId:data.raceId},data:update});}
 if(raceId)revalidatePath(`/race/${raceId}`);revalidatePath('/');revalidatePath('/admin');
 return new Response(null,{status:303,headers:{Location:raceId?`/admin/race/${raceId}?saved=1`:'/admin?saved=1','Cache-Control':'no-store'}});
 }catch(error){return Response.json({error:error instanceof Error&&error.name!=='PrismaClientKnownRequestError'?error.message:'Could not save this update'},{status:400,headers:{'Cache-Control':'no-store'}});}
}
