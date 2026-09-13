import {z} from 'zod';
const httpsUrl=z.url().refine(s=>new URL(s).protocol==='https:','Use an HTTPS source URL');
const count=z.coerce.number().int().min(0).max(2_147_483_647);
export const adminUpdate=z.discriminatedUnion('operation',[
 z.object({operation:z.literal('mode'),mode:z.enum(['pre','live'])}),
 z.object({operation:z.literal('nominee'),candidateId:z.string().min(1),nominee:z.enum(['true','false'])}),
 z.object({operation:z.literal('manual'),raceId:z.string().min(1),sourceUrl:httpsUrl,reportingPct:z.string().transform(s=>s===''?null:Number(s)).pipe(z.number().min(0).max(100).nullable()),rows:z.array(z.object({candidateId:z.string().min(1),votes:count})).min(1)}),
 z.object({operation:z.literal('call'),raceId:z.string().min(1),candidateId:z.string().min(1),calledBy:z.string().trim().min(2).max(120),calledUrl:httpsUrl,calledAt:z.iso.datetime({offset:true})}),
 z.object({operation:z.enum(['uncall','clear-flag','resume-feed']),raceId:z.string().min(1)}),
 z.object({operation:z.literal('job'),job:z.enum(['markets','polls','results','efile','upstream','attribution','bulk','enrich','reporting','backup'])}),
]);
