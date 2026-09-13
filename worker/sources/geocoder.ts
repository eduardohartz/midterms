import {z} from "zod";
import {sourceFetch} from "./http";
const schema=z.object({result:z.object({addressMatches:z.array(z.object({matchedAddress:z.string(),coordinates:z.object({x:z.number(),y:z.number()})}))})});
export async function geocodeAddress(address:string){
 const url=new URL('https://geocoding.geo.census.gov/geocoder/locations/onelineaddress');url.search=new URLSearchParams({address,benchmark:'Public_AR_Current',format:'json'}).toString();
 const data=schema.parse(await(await sourceFetch(url)).json());return data.result.addressMatches;
}
