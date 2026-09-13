import { readFile,writeFile } from "node:fs/promises";
import { geoAlbersUsa,geoArea } from "d3-geo";
import { geoProject } from "d3-geo-projection";
import { topology } from "topojson-server";
import type { FeatureCollection,Geometry,Polygon } from "geojson";
import { buildRaces } from "../lib/races";
import { feature } from "topojson-client";
import type { Topology,GeometryCollection } from "topojson-specification";

function orient(g:Geometry):Geometry {
 if(g.type==="Polygon")return geoArea(g)>2*Math.PI?{...g,coordinates:g.coordinates.map((r)=>[...r].reverse())}:g;
 if(g.type==="MultiPolygon")return {...g,coordinates:g.coordinates.map((coordinates)=>(orient({type:"Polygon",coordinates}) as Polygon).coordinates)};
 return g;
}
const full=JSON.parse(await readFile('.cache/geo/districts-raw.json','utf8')) as FeatureCollection;
for(const f of full.features)f.geometry=orient(f.geometry);
const expected=new Set(buildRaces().filter((r)=>r.office==="H").map((r)=>r.id));
if(full.features.length!==435 || new Set(full.features.map((f)=>f.properties?.raceId)).size!==435 || full.features.some((f)=>!expected.has(f.properties?.raceId)))throw new Error('District geometry does not match the 435 races');
await writeFile('geo/cd-2026-wgs84.json',JSON.stringify(full));
const simplified=JSON.parse(await readFile('.cache/geo/districts-simplified.json','utf8')) as FeatureCollection;
for(const f of simplified.features)f.geometry=orient(f.geometry);
const projected=geoProject(simplified,geoAlbersUsa().scale(1300).translate([487.5,305])) as FeatureCollection;
if(projected.features.length!==435 || projected.features.some((f)=>!f.geometry))throw new Error('Projection omitted a district');
await writeFile('public/geo/cd-2026-albers.json',JSON.stringify(topology({districts:projected},100_000)));
const states=JSON.parse(await readFile('public/geo/states-albers.json','utf8')) as Topology<{states:GeometryCollection}>;
const names=new Map(buildRaces().map((r)=>[r.state,r.state]));
const fips='01:AL 02:AK 04:AZ 05:AR 06:CA 08:CO 09:CT 10:DE 12:FL 13:GA 15:HI 16:ID 17:IL 18:IN 19:IA 20:KS 21:KY 22:LA 23:ME 24:MD 25:MA 26:MI 27:MN 28:MS 29:MO 30:MT 31:NE 32:NV 33:NH 34:NJ 35:NM 36:NY 37:NC 38:ND 39:OH 40:OK 41:OR 42:PA 44:RI 45:SC 46:SD 47:TN 48:TX 49:UT 50:VT 51:VA 53:WA 54:WV 55:WI 56:WY';
const map=new Map(fips.split(' ').map((x)=>x.split(':')) as [string,string][]);
const stateFeatures=feature(states,states.objects.states);
stateFeatures.features=stateFeatures.features.filter((f)=>map.has(String(f.id).padStart(2,'0')));
for(const f of stateFeatures.features)f.properties={...f.properties,state:map.get(String(f.id).padStart(2,'0'))};
if(stateFeatures.features.length!==names.size)throw new Error('Expected 50 states');
await writeFile('public/geo/states-albers.json',JSON.stringify(topology({states:stateFeatures},100_000)));
console.log('435 districts and 50 states validated and projected.');
