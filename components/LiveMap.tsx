"use client";
import type {ComponentProps} from 'react';
import {ElectionMap} from './Map';
import {useOdds} from './OddsBar';
export function LiveMap(props:ComponentProps<typeof ElectionMap>){const {data}=useOdds();return <ElectionMap {...props} odds={data??[]}/>;}
