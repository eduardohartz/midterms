import {writeFile,mkdir} from 'node:fs/promises';
import {prisma} from '../lib/db';
import {STATE_NAMES} from '../lib/races';
import {sourceFetch} from '../worker/sources/http';
import {kalshiEvents,polyEvents} from '../worker/sources/markets';
type Row={platform:string;external_id:string;title:string;race_id:string;label:string;party:string;source_url:string;scope:string};
const rows:Row[]=[],review:string[]=[];
const races=await prisma.race.findMany({where:{stage:'general'}});
const byId=new Map(races.map(r=>[r.id,r]));
await mkdir('.cache/markets',{recursive:true});
async function get(url:string,key:string){let json;try{json=JSON.parse(await (await import('node:fs/promises')).readFile(`.cache/markets/${key}.json`,'utf8'));}catch{json=await (await sourceFetch(url)).json();}await writeFile(`.cache/markets/${key}.json`,JSON.stringify(json));return json;}
const series=['KXHOUSERACE','CONTROLH','CONTROLS',...races.filter(r=>r.office!=='H').map(r=>r.office==='G'?`GOVPARTY${r.state}`:`SENATE${r.state}${r.special?'S':''}`)];
// The catalog contains a few KX-prefixed governor series; include those actual entries too.
const catalog=await get('https://api.elections.kalshi.com/trade-api/v2/series?category=Elections','series') as {series:{ticker:string}[]};
for(const s of catalog.series)if(/^KXGOVPARTY[A-Z]{2}$/.test(s.ticker))series.push(s.ticker);
for(const seriesTicker of [...new Set(series)]){
 let cursor='',page=0;
 do{const q=new URLSearchParams({series_ticker:seriesTicker,status:'open',with_nested_markets:'true',limit:'200',...(cursor?{cursor}:{})});const data=kalshiEvents.parse(await get(`https://api.elections.kalshi.com/trade-api/v2/events?${q}`,`kalshi-${seriesTicker}-${page++}`));cursor=data.cursor??'';
 for(const e of data.events){if(!/-(26|2026)$/.test(e.event_ticker))continue;
 let raceId='',scope='';const h=e.event_ticker.match(/^KXHOUSERACE-([A-Z]{2})(\d{2})-26$/);const s=e.series_ticker.match(/^SENATE([A-Z]{2})(S?)$/);const g=e.series_ticker.match(/^(?:KX)?GOVPARTY([A-Z]{2})$/);
 if(h)raceId=`H-${h[1]}-${h[2]}`;else if(s)raceId=`S-${s[1]}${s[2]?'-SP':''}`;else if(g)raceId=`G-${g[1]}`;else if(e.series_ticker==='CONTROLH')scope='House';else if(e.series_ticker==='CONTROLS')scope='Senate';else continue;
 if(raceId&&!byId.has(raceId)){review.push(`Unknown race: ${e.event_ticker}`);continue;}
 for(const m of e.markets){const party=m.ticker.endsWith('-D')?'DEM':m.ticker.endsWith('-R')?'REP':'';if(!party)continue;rows.push({platform:'KALSHI',external_id:m.ticker,title:e.title,race_id:raceId,label:m.yes_sub_title,party,source_url:`https://kalshi.com/markets/${e.series_ticker.toLowerCase()}/${e.event_ticker.toLowerCase()}`,scope});}
 }
 }while(cursor);console.log(`Kalshi ${seriesTicker}`);
}
// Exact election-winner titles only. Never infer a win probability from margin, primary, or state-legislature contracts.
const seen=new Set<string>();
for(const state of ['House','Senate','United States',...Object.values(STATE_NAMES)]){
 const data=polyEvents.parse(await get(`https://gamma-api.polymarket.com/public-search?${new URLSearchParams({q:`${state} 2026 election winner`,limit_per_type:'100',events_status:'active'})}`,`poly-${state.replaceAll(' ','-')}`));
 for(const e of data.events){if(seen.has(e.id))continue;seen.add(e.id);e.title=e.title.trim();let raceId='',scope='';
 if(/^Which party will win the (House|Senate) in 2026\?$/.test(e.title))scope=e.title.includes('House')?'House':'Senate';
 else {const matching=races.filter(r=>{const name=STATE_NAMES[r.state as keyof typeof STATE_NAMES];return r.office==='S'?e.title===`${name} Senate Election Winner`||(r.special&&e.title===`${name} Senate Special Election Winner`):r.office==='G'?e.title===`${name} Governor Election Winner`:new RegExp(`^${name}('|’)?s? (${r.district===0?'At.large':`${r.district}(?:st|nd|rd|th)`}) (?:Congressional |House )District (?:Election )?Winner(?: 2026)?\\??$`,'i').test(e.title)||e.title===`${r.state}-${String(r.district).padStart(2,'0')} House Election Winner`;});if(matching.length===1)raceId=matching[0].id;else {if(/Election Winner/.test(e.title))review.push(`Unmapped title: ${e.id} ${e.title}`);continue;}}
 for(const m of e.markets){if(m.closed||m.active===false||!m.outcomePrices)continue;const label=m.groupItemTitle?.trim()||m.question;const party=/\(D\)|Democratic Party/.test(label)?'DEM':/\(R\)|Republican Party/.test(label)?'REP':/\(I\)/.test(label)?'IND':'';if(!party)continue;rows.push({platform:'POLYMARKET',external_id:m.id,title:e.title,race_id:raceId,label,party,source_url:`https://polymarket.com/event/${e.slug}`,scope});}
 }console.log(`Polymarket ${state}`);
}
const headers=['platform','external_id','title','race_id','label','party','source_url','scope'] as const;
const unique=[...new Map(rows.map(r=>[`${r.platform}:${r.external_id}`,r])).values()];
const csv=(s:string)=>`"${s.replaceAll('"','""')}"`;
await writeFile('data/markets-discovered.csv',[headers.join(','),...unique.map(r=>headers.map(h=>csv(r[h])).join(','))].join('\n')+'\n');
await writeFile('data/market-review.txt',[...new Set(review)].join('\n')+'\n');
console.log(`${unique.length} candidate mappings saved for review; no database changes`);await prisma.$disconnect();
