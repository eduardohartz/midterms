export interface OddsEntry {id:string;raceId:string|null;platform:"KALSHI"|"POLYMARKET";externalId:string;label:string;party:string|null;probability:number|null;volume:number|null;updatedAt:string|null;scope:string|null;url:string|null;points:{t:string;p:number}[]}
export interface LiveCandidate {id:string;name:string;party:string;votes:number}
export interface LiveRace {raceId:string;candidates:LiveCandidate[];leaderId:string|null;margin:number|null;totalVotes:number;reportingPct:number|null;call:{candidateId:string;candidateName:string;party:string;by:string;url:string;at:string}|null;updatedAt:string|null;sourceUpdatedAt:string|null;sourceUrl:string|null}
export interface LiveSnapshot {mode:"pre"|"live";replay?:string|null;races:LiveRace[];updatedAt:string}
