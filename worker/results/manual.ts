import {prisma} from '../../lib/db';
export async function manualResults(state:string){return prisma.resultRow.findMany({where:{candidate:{race:{state},raceId:{startsWith:''}}}});}
