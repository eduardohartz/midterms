import {z} from 'zod';
import {votes,reporting,type ResultsConfig,type ResultsBatch} from './types';
export const enhancedSchema=z.object({election:z.object({electionDate:z.iso.date(),lastUpdated:z.string().nullable()}),ballotItems:z.array(z.object({id:z.string(),reportingStatus:z.object({reportingUnits:z.number().nonnegative(),totalUnits:z.number().nonnegative()}).nullish(),summaryResults:z.object({ballotOptions:z.array(z.object({id:z.string(),voteCount:votes}))}).nullable()}))});
export function parseEnhanced(input:unknown,config:ResultsConfig):ResultsBatch {
 const data=enhancedSchema.parse(input);if(data.election.electionDate!==config.electionDate)throw Error('Feed election date does not match configured election');
 const batch:ResultsBatch={rows:[],statuses:[],warnings:[],sourceUrl:config.sourceUrl};
 for(const contest of data.ballotItems){const raceId=config.contests[contest.id];if(!raceId){batch.warnings.push(`Unmapped contest ${contest.id}`);continue;}if(!contest.summaryResults){batch.warnings.push(`No first-choice summary for ${contest.id}`);continue;}
 for(const choice of contest.summaryResults.ballotOptions){const candidateId=config.choices[`${contest.id}:${choice.id}`]??config.choices[choice.id];if(!candidateId){batch.warnings.push(`Unmapped choice ${contest.id}:${choice.id}`);continue;}batch.rows.push({raceId,candidateId,votes:choice.voteCount});}
 batch.statuses.push({raceId,reportingPct:reporting(contest.reportingStatus?.reportingUnits,contest.reportingStatus?.totalUnits),sourceUpdatedAt:data.election.lastUpdated});
 }return batch;
}
