import { describe,expect,it } from "vitest";
import { calculateAttribution,type FundingCommittee,type FundingReceipt } from "./attribution";
import { MONEY_RULES } from "./money-rules";
import { readFileSync } from "node:fs";
import cpp from "../fixtures/fec/cpp.json";
import ecw from "../fixtures/fec/ecw.json";
const committee=(id:string,changes:Partial<FundingCommittee>={}):FundingCommittee=>({id,name:id,totalReceipts:100,firstFileDate:"2026-01-01",hasReport:true,watched:true,supportTotal:100,crawlComplete:true,...changes});
const receipt=(to:string,from:string,amount:number,type:FundingReceipt["sourceType"]="COMMITTEE"):FundingReceipt=>({recipientId:to,sourceKey:type==="COMMITTEE"?`cmte:${from}`:`org:${from}`,sourceName:from,sourceType:type,sourceCmteId:type==="COMMITTEE"?from:null,amount});
describe("proportional funding attribution",()=>{
 it("conserves funding, stops cycles and combines multiple paths to a root",()=>{
  const r=calculateAttribution([committee("a"),committee("b")],[receipt("a","b",80),receipt("a","root",20),receipt("b","a",25),receipt("b","root",75)],[]);
  for(const c of ["a","b"])expect(r.roots.filter((r)=>r.committeeId===c).reduce((s,r)=>s+r.share,0)).toBeCloseTo(1,12);
  expect(r.roots.find((r)=>r.committeeId==="a"&&r.rootKey==="cmte:root")?.share).toBeCloseTo(.8);
  expect(r.roots.find((r)=>r.committeeId==="a"&&r.rootKey==="cmte:a")?.share).toBeCloseTo(.2);
 });
 it("stops recursion at a registered group root",()=>{
  const r=calculateAttribution([committee("a"),committee("b")],[receipt("a","b",100),receipt("b","donor",100)],[{rootKey:"cmte:b",groupSlug:"network",donorsDisclosed:true}]);
  expect(r.roots.filter((r)=>r.committeeId==="a").map((r)=>[r.rootKey,r.share])).toEqual([["cmte:b",1]]);
 });
 it("limits look-through depth",()=>{
  const ids=["a","b","c","d","e","f"];
  const r=calculateAttribution(ids.map((id)=>committee(id)),ids.slice(0,-1).map((id,i)=>receipt(id,ids[i+1],100)),[]);
  expect(r.roots.find((r)=>r.committeeId==="a")?.rootKey).toBe("cmte:e");
  expect(r.roots.find((r)=>r.committeeId==="a")?.path[0].steps).toHaveLength(MONEY_RULES.maxDepth+1);
 });
 it("distinguishes pending disclosure, an incomplete crawl, and a filed zero-receipts report",()=>{
  const r=calculateAttribution([committee("a",{totalReceipts:0,hasReport:false}),committee("b",{totalReceipts:null,crawlComplete:false}),committee("c",{totalReceipts:0})],[],[]);
  expect(r.flags.map((f)=>f.donorsPending)).toEqual([true,false,false]);
  expect(r.flags[1].attributionWarning).toBe("Funding not reviewed yet");
  for(const id of ["a","b","c"])expect(r.roots.find((r)=>r.committeeId===id)?.share).toBe(1);
 });
 it("withholds contradictory estimates and aggregates small individual donors",()=>{
  const bad=calculateAttribution([committee("a")],[receipt("a","org",200,"ORG")],[]);
  expect(bad.flags[0].attributionWarning).toMatch(/do not reconcile/);
  expect(bad.flags[0].passThrough).toBe(false);
  const r=calculateAttribution([committee("a",{totalReceipts:200000})],[receipt("a","small",6000,"INDIVIDUAL"),receipt("a","large",120000,"INDIVIDUAL")],[]);
  expect(r.roots.find((r)=>r.rootKey==="agg")?.share).toBe(.03);
  expect(JSON.stringify(r.roots)).not.toContain('small');
 });
 it("matches the recorded Illinois evidence rather than the original plan's assertion",()=>{
  const fixtures=[cpp,ecw];
  const cs=fixtures.map((f)=>{const d=f.detail.results[0],t=f.totals.results[0];return committee(d.committee_id,{name:d.name,totalReceipts:t.receipts,firstFileDate:d.first_file_date,hasReport:!!t.coverage_end_date});});
  const rs=fixtures.flatMap((f)=>f.receipts.results.filter((r)=>r.memo_code!=="X").map((r)=>({recipientId:f.detail.results[0].committee_id,sourceKey:r.contributor_id?`cmte:${r.contributor_id}`:`org:${r.contributor_name}`,sourceCmteId:r.contributor_id,sourceName:r.contributor_name,sourceType:(r.contributor_id?"COMMITTEE":r.entity_type==="IND"?"INDIVIDUAL":"ORG") as FundingReceipt["sourceType"],amount:r.contribution_receipt_amount})));
  const result=calculateAttribution(cs,rs,[]);
  expect(result.flags.find((f)=>f.committeeId===cs[0].id)?.passThrough).toBe(false);
  expect(result.direct.get(cs[0].id)?.find((s)=>s.committeeId===cs[1].id)?.share).toBeCloseTo(.4898,3);
 });
 it("contains no registry identifiers in the algorithm or rules",()=>{
  const text=readFileSync("lib/attribution.ts","utf8")+readFileSync("lib/money-rules.ts","utf8");
  expect(text).not.toMatch(/C\d{8}/);
  for(const slug of ["fairshake","aipac","public-first","leading-the-future"])expect(text.toLowerCase()).not.toContain(slug);
 });
});
