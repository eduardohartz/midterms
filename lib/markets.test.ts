import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {kalshiQuote,polyQuote} from '../worker/sources/markets';
import {pollsSchema} from '../worker/jobs/polls';
describe('live source schemas',()=>{
 it('uses current Kalshi dollar fields including sub-cent prices',()=>{const d=JSON.parse(readFileSync('fixtures/markets/kalshi-ga.json','utf8'));const m=d.events[0].markets[0];expect(kalshiQuote(m).probability).toBe((Number(m.yes_bid_dollars)+Number(m.yes_ask_dollars))/2);});
 it('reads serialized Polymarket outcome arrays without assuming Yes is first',()=>{expect(polyQuote({id:'1',question:'Example',slug:'example',outcomes:'["No","Yes"]',outcomePrices:'["0.3","0.7"]'}).probability).toBe(.7);});
 it('rejects prices outside probability bounds',()=>expect(()=>polyQuote({id:'1',question:'Example',slug:'example',outcomes:'["Yes","No"]',outcomePrices:'["70","30"]'})).toThrow());
 it('does not turn missing quotes into a zero probability',()=>expect(polyQuote({id:'1',question:'Example',slug:'example',outcomes:'["Yes","No"]'}).probability).toBeNull());
 it('validates recorded VoteHub response',()=>expect(pollsSchema.parse(JSON.parse(readFileSync('fixtures/markets/polls.json','utf8'))).length).toBeGreaterThan(500));
});

import {mapOdds} from './map-odds';
import type {OddsEntry} from './live-types';
it('does not relabel an independent win probability as Democratic',()=>{const m={platform:'POLYMARKET',party:'IND',probability:.7,updatedAt:new Date().toISOString()} as OddsEntry;expect(mapOdds([m]).detail).toContain('independent');expect(mapOdds([m]).fill).toBe('#8C6A1C');});
it('sums mutually exclusive candidates within a party before averaging platforms',()=>{const base={party:'DEM',updatedAt:new Date().toISOString()} as OddsEntry;expect(mapOdds([{...base,platform:'POLYMARKET',probability:.6},{...base,platform:'POLYMARKET',probability:.4}]).detail).toContain('100% Democratic');});
