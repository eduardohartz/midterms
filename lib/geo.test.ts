import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import type {FeatureCollection} from "geojson";
import {districtAt} from "./geo";
import {buildRaces} from "./races";
import geocoder from "../fixtures/geocoder.json";
const geometry=JSON.parse(readFileSync('geo/cd-2026-wgs84.json','utf8')) as FeatureCollection;
describe('2026 district geometry',()=>{
 it('contains exactly the 435 voting House districts',()=>{expect(geometry.features).toHaveLength(435);expect(geometry.features.map((f)=>f.properties?.raceId).sort()).toEqual(buildRaces().filter((r)=>r.office==='H').map((r)=>r.id).sort());});
 it('places Kansas City Union Station in the restored Missouri 5th',()=>{const {x,y}=geocoder.result.addressMatches[0].coordinates;expect(districtAt(geometry,x,y)).toEqual({house:'H-MO-05',state:'MO'});expect(geometry.features.filter((f)=>f.properties?.state==='MO').every((f)=>f.properties?.sourceCongress===119)).toBe(true);});
 it('rejects invalid coordinates and locations outside coverage',()=>{expect(districtAt(geometry,NaN,40)).toBeNull();expect(districtAt(geometry,200,40)).toBeNull();expect(districtAt(geometry,0,0)).toBeNull();});
});
