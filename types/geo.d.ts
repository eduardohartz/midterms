declare module "d3-geo-projection" { export function geoProject(object:import("geojson").GeoJSON, projection:import("d3-geo").GeoProjection):import("geojson").GeoJSON; }
declare module "topojson-server" { export function topology(objects:Record<string,import("geojson").GeoJSON>,quantization?:number):import("topojson-specification").Topology; }
