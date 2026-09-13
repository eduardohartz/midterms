import { describe, expect, it } from "vitest";
import { parseSupport, sameFiling, SUPPORT_KINDS } from "./support";
import { parseEfile } from "../worker/sources/efile";
import fixture from "../fixtures/fec/efile-current.json";
const row = (type: string, source: "pas2" | "indiv" = "pas2") => {
  const r = Array.from({length:source === "pas2" ? 22 : 21},()=>"");
  r[0]="C12345678";r[5]=type;r[13]="09012026";r[14]="100.25";r[15]="C99999999";
  if(source==="pas2")r[16]="S6GA00205";
  r[r.length-1]="1234567890123456789";r[r.length-4]="42";r[r.length-5]="abc";r[r.length-3]="X";
  return r;
};
describe("candidate money",()=>{
  it("maps each supported activity and preserves memo and negative corrections",()=>{
    for(const [code,kind] of Object.entries(SUPPORT_KINDS))expect(parseSupport(row(code),"pas2",new Map(),new Set())?.kind).toBe(kind);
    const r=row("24K");r[14]="-5.5";expect(parseSupport(r,"pas2",new Map(),new Set())).toMatchObject({amount:"-5.5",memo:true,filingId:"42",transactionId:"abc"});
    expect(parseSupport(row("24G"),"pas2",new Map(),new Set())).toBeNull();
  });
  it("gets bundles from indiv, resolves the recipient, and excludes processing platforms",()=>{
    const links=new Map([["C99999999","S6GA00205"]]);
    for(const code of ["24I","24T"]) {
      expect(parseSupport(row(code,"indiv"),"indiv",links,new Set())?.kind).toBe("EARMARKED");
      expect(parseSupport(row(code,"indiv"),"indiv",links,new Set(["C12345678"]))).toBeNull();
    }
    expect(parseSupport(row("15E","indiv"),"indiv",links,new Set())).toBeNull();
    expect(parseSupport(row("24I","indiv"),"indiv",new Map(),new Set())).toBeNull();
  });
  it("retires only the same processed filing transaction",()=>{
    const a={committeeId:"one",filingId:"42",transactionId:"abc"};
    expect(sameFiling(a,{...a})).toBe(true);
    expect(sameFiling(a,{...a,filingId:"43"})).toBe(false);
    expect(sameFiling(a,{...a,committeeId:"two"})).toBe(false);
    expect(sameFiling({...a,transactionId:null},{...a,transactionId:null})).toBe(false);
  });
  it("validates the current raw notice shape",()=>{
    expect(parseEfile(fixture.results[0]).committee_id).toMatch(/^C\d{8}$/);
    expect(()=>parseEfile({...fixture.results[0],expenditure_amount:"bad"})).toThrow();
  });
});
