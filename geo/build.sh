#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python3 scripts/download-geo.py
pnpm exec mapshaper .cache/geo/districts-raw.json -simplify 2% keep-shapes -o force .cache/geo/districts-simplified.json format=geojson
pnpm exec tsx geo/project.ts
