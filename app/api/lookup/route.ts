import {limitedBody} from "@/lib/request-body";
import {readFile} from "node:fs/promises";
import type {FeatureCollection} from "geojson";
import {prisma} from "@/lib/db";
import {districtAt} from "@/lib/geo";
import {geocodeAddress} from "@/worker/sources/geocoder";
export const dynamic="force-dynamic";
let geometry:Promise<FeatureCollection>|undefined;
const calls=new Map<string,{count:number;until:number}>();
export async function POST(request:Request){
 const headers={"Cache-Control":"no-store"};
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin&&origin!==process.env.SITE_URL)return Response.json({error:'Invalid origin'},{status:403,headers});
 const ip=request.headers.get('cf-connecting-ip')??request.headers.get('x-forwarded-for')?.split(',')[0]??'unknown';const now=Date.now();
 for(const [key,v] of calls)if(v.until<now)calls.delete(key);
 const limit=calls.get(ip)??{count:0,until:now+60_000};if(limit.count>=10||calls.size>=20_000&&!calls.has(ip))return Response.json({error:'Please wait a minute before trying again.'},{status:429,headers});limit.count++;calls.set(ip,limit);
 let body:unknown;try{const text=await limitedBody(request,1000);if(text.length>1000)throw new Error();body=JSON.parse(text);}catch{return Response.json({error:'Enter a street address, city and state.'},{status:400,headers});}
 const address=typeof body==='object'&&body!==null&&'address'in body&&typeof body.address==='string'?body.address.trim():'';
 if(address.length<8||address.length>250)return Response.json({error:'Enter a street address, city and state.'},{status:400,headers});
 try{
  const matches=await geocodeAddress(address);if(matches.length!==1)return Response.json({error:matches.length?'More than one address matched. Add the ZIP code.':'No address match. Check the street, city and ZIP code.'},{status:422,headers});
  geometry??=readFile(`${process.cwd()}/geo/cd-2026-wgs84.json`,'utf8').then((s)=>JSON.parse(s) as FeatureCollection).catch((e)=>{geometry=undefined;throw e;});
  const found=districtAt(await geometry,matches[0].coordinates.x,matches[0].coordinates.y);if(!found)return Response.json({error:'This address is outside our district coverage or lies on an ambiguous boundary.'},{status:422,headers});
  const races=await prisma.race.findMany({where:{state:found.state,stage:'general'},select:{id:true,office:true}});
  return Response.json({house:found.house,senate:races.filter((r)=>r.office==='S').map((r)=>r.id),governor:races.find((r)=>r.office==='G')?.id??null,matchedAddress:matches[0].matchedAddress},{headers});
 }catch{return Response.json({error:'Address lookup is temporarily unavailable. Browse races by state.'},{status:503,headers});}
}
