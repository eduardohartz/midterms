import {prisma} from './db';
import type {OddsEntry} from './live-types';
export async function oddsData():Promise<OddsEntry[]>{const rows=await prisma.market.findMany({include:{points:{where:{t:{gte:new Date(Date.now()-30*86400_000)}},orderBy:{t:'asc'}}},orderBy:[{platform:'asc'},{label:'asc'}]});return rows.map(m=>({...m,url:m.sourceUrl,updatedAt:m.updatedAt?.toISOString()??null,points:m.points.map(p=>({t:p.t.toISOString(),p:p.p}))}));}
