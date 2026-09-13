import {z} from 'zod';
export const sourceConfig=z.object({state:z.string().regex(/^[A-Z]{2}$/),adapter:z.enum(['manual','enhanced-voting','clarity']),url:z.url().nullable(),sourceUrl:z.url().nullable(),electionDate:z.iso.date(),enabled:z.boolean(),contests:z.record(z.string(),z.string()),choices:z.record(z.string(),z.string()),note:z.string().optional()});
export type ResultsConfig=z.infer<typeof sourceConfig>;
export interface ResultUpdate {raceId:string;candidateId:string;votes:number}
export interface ResultsBatch {rows:ResultUpdate[];statuses:{raceId:string;reportingPct:number|null;sourceUpdatedAt:string|null}[];warnings:string[];sourceUrl:string|null}
export const votes=z.number().int().min(0).max(2_147_483_647);
export function reporting(reported:number|null|undefined,total:number|null|undefined){return reported!=null&&total!=null&&total>0&&reported>=0&&reported<=total?reported/total*100:null;}
