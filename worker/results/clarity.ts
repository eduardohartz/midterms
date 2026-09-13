import {z} from 'zod';
import {votes,reporting,type ResultsConfig,type ResultsBatch} from './types';
export const claritySchema=z.object({Contests:z.array(z.object({K:z.string(),CH:z.array(z.string()),P:z.array(z.string()),V:z.array(votes),TP:z.number().nonnegative().nullish(),PR:z.number().nonnegative().nullish()}))});
export function parseClarity(input:unknown,config:ResultsConfig):ResultsBatch {
 const data=claritySchema.parse(input);const batch:ResultsBatch={rows:[],statuses:[],warnings:[],sourceUrl:config.sourceUrl};
 for(const contest of data.Contests){if(contest.CH.length!==contest.V.length||contest.P.length!==contest.V.length)throw Error('Clarity parallel arrays have different lengths');const raceId=config.contests[contest.K];if(!raceId){batch.warnings.push(`Unmapped contest ${contest.K}`);continue;}
 contest.V.forEach((v,i)=>{const key=`${contest.K}:${contest.P[i]}`;const candidateId=config.choices[key];if(!candidateId){batch.warnings.push(`Unmapped choice ${key}`);return;}batch.rows.push({raceId,candidateId,votes:v});});
 batch.statuses.push({raceId,reportingPct:reporting(contest.PR,contest.TP),sourceUpdatedAt:null});
 }return batch;
}
