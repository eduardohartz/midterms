import {oddsData} from '@/lib/odds-data';
export async function GET(){return Response.json(await oddsData(),{headers:{'Cache-Control':'public, s-maxage=15, stale-while-revalidate=60'}});}
