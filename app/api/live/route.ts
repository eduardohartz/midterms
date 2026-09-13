import {gzipSync} from 'node:zlib';
import {liveData} from '@/lib/live-data';
import {snapshotCache} from '@/lib/snapshot-cache';
const snapshot=snapshotCache(async()=>{const json=JSON.stringify(await liveData());return {json,gzip:gzipSync(json)};},5_000);
export async function GET(request:Request){const data=await snapshot();const gzip=/\bgzip\b/.test(request.headers.get('accept-encoding')??'');return new Response(gzip?new Uint8Array(data.gzip):data.json,{headers:{'Content-Type':'application/json','Cache-Control':'public, s-maxage=10, stale-while-revalidate=30','Vary':'Accept-Encoding',...(gzip?{'Content-Encoding':'gzip'}:{})}});}
