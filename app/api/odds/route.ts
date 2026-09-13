import {oddsData} from '@/lib/odds-data';
import {snapshotCache} from '@/lib/snapshot-cache';
import {parseRaceId} from '@/lib/races';
const snapshot=snapshotCache(()=>oddsData(),10_000);
export async function GET(request:Request){const q=new URL(request.url).searchParams;const raceId=q.get('race'),scope=q.get('scope');if(raceId&&!parseRaceId(raceId)||scope&&!['House','Senate'].includes(scope))return Response.json({error:'Invalid market filter'},{status:400});return Response.json(raceId||scope?await oddsData(raceId?{raceId}:{scope:scope!}):await snapshot(),{headers:{'Cache-Control':'public, s-maxage=15, stale-while-revalidate=60'}});}
