import {readFile} from 'node:fs/promises';
import {STATE_CODES} from '../../lib/races';
import {sourceConfig} from './types';
export async function resultConfigs(){return Promise.all(STATE_CODES.map(async state=>sourceConfig.parse(JSON.parse(await readFile(`data/results-sources/${state}.json`,'utf8')))));}
