import { geoContains } from "d3-geo";
import type { FeatureCollection } from "geojson";
export function districtAt(geometry:FeatureCollection,longitude:number,latitude:number):{house:string;state:string}|null{
 if(!Number.isFinite(longitude)||!Number.isFinite(latitude)||longitude< -180||longitude>180||latitude< -90||latitude>90)return null;
 const matches=geometry.features.filter((f)=>geoContains(f,[longitude,latitude]));
 if(matches.length!==1)return null; // A boundary ambiguity is never guessed.
 return {house:String(matches[0].properties?.raceId),state:String(matches[0].properties?.state)};
}
