"use client";
import type {ComponentProps} from 'react';
import {ElectionMap} from './Map';
import {useLive} from './LiveResults';
import {useOdds} from './OddsBar';
export function LiveMap(props:ComponentProps<typeof ElectionMap>){const {data}=useOdds();const {data:live}=useLive();return <>{live?.replay&&<p role="status" className="mb-4 border border-amber-700 bg-amber-50 p-3 text-sm">STAGING REPLAY · {live.replay}</p>}<ElectionMap {...props} odds={data??[]} live={live?.races??[]}/></>;}
