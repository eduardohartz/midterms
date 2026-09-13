import {prisma} from '../lib/db';
import {updateMarkets} from '../worker/jobs/markets';
import {updatePolls} from '../worker/jobs/polls';
console.log(await updateMarkets());console.log(await updatePolls());await prisma.$disconnect();
