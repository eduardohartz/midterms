import {z} from 'zod';
const price=z.coerce.number().finite().min(0).max(1);
export const kalshiMarket=z.object({ticker:z.string(),title:z.string(),yes_sub_title:z.string(),yes_bid_dollars:price.nullish(),yes_ask_dollars:price.nullish(),last_price_dollars:price.nullish(),volume_fp:z.coerce.number().nonnegative().nullish(),status:z.string().optional()});
export const kalshiEvents=z.object({cursor:z.string().optional(),events:z.array(z.object({event_ticker:z.string(),series_ticker:z.string(),title:z.string(),markets:z.array(kalshiMarket)}))});
const jsonArray=z.string().transform((s,ctx)=>{try{return JSON.parse(s);}catch{ctx.addIssue({code:'custom',message:'Invalid serialized array'});return z.NEVER;}});
export const polyMarket=z.object({id:z.string(),question:z.string(),slug:z.string(),groupItemTitle:z.string().nullish(),outcomes:jsonArray.pipe(z.array(z.string())),outcomePrices:jsonArray.pipe(z.array(price)).nullish(),volumeNum:z.number().nonnegative().nullish(),volume:z.coerce.number().nonnegative().nullish(),closed:z.boolean().optional(),active:z.boolean().optional()});
export const polyEvents=z.object({events:z.array(z.object({id:z.string(),slug:z.string(),title:z.string(),markets:z.array(polyMarket)})).default([])});
export function kalshiQuote(input:unknown){const m=kalshiMarket.parse(input);const b=m.yes_bid_dollars,a=m.yes_ask_dollars;const probability=b!=null&&a!=null&&b<=a&&a>0&&b<1?(b+a)/2:m.last_price_dollars??null;return {probability,volume:m.volume_fp??null};}
export function polyQuote(input:unknown){const m=polyMarket.parse(input);const i=m.outcomes.findIndex(o=>o.toLowerCase()==='yes');return {probability:i>=0?m.outcomePrices?.[i]??null:null,volume:m.volumeNum??m.volume??null};}
