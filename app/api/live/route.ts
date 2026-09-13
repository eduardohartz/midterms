import {liveData} from '@/lib/live-data';
export async function GET(){return Response.json(await liveData(),{headers:{'Cache-Control':'public, s-maxage=10, stale-while-revalidate=30'}});}
