"""Fetch official Census district geometry; archive untouched responses for reproducibility."""
import json
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.parse import urlencode
from concurrent.futures import ThreadPoolExecutor
FIPS = dict(zip('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(), '01 02 04 05 06 08 09 10 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56'.split()))
Path('.cache/geo').mkdir(parents=True, exist_ok=True)
def get(state):
    vintage = '119' if state == 'MO' else '120'
    service = 'tigerWMS_ACS2025/MapServer/54' if state == 'MO' else 'Legislative/MapServer/0'
    base = f'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/{service}/query'
    url = base + '?' + urlencode({'where': f"STATE='{FIPS[state]}'", 'outFields': f'STATE,CD{vintage},GEOID', 'outSR': '4326', 'f': 'geojson', 'geometryPrecision': '6', 'maxAllowableOffset': '0.00001'})
    path = Path(f'.cache/geo/{state}-{vintage}.json')
    if path.exists():
        data = json.loads(path.read_text())
    else:
        for attempt in range(3):
            try:
                data = json.load(urlopen(Request(url,headers={'User-Agent':'midterms.online/1.0'}),timeout=180))
                if 'error' in data or not data.get('features') or data.get('exceededTransferLimit'): raise ValueError(str(data)[:500])
                path.write_text(json.dumps(data)); break
            except Exception:
                if attempt == 2: raise
    features = []
    for f in data['features']:
        code = f['properties'][f'CD{vintage}']
        if not code.isdigit(): continue  # ZZ is an unassigned area, not a voting seat.
        district = int(code)
        if district == 98: continue
        f['properties'] = {'raceId':f'H-{state}-{district:02}', 'state':state, 'district':district, 'sourceCongress':int(vintage)}
        features.append(f)
    print(state,len(features),flush=True)
    return features, {'state':state,'congress':vintage,'url':url}
with ThreadPoolExecutor(max_workers=3) as pool:
    results=list(pool.map(get,FIPS))
features=[f for fs,_ in results for f in fs]
assert len(features)==435, len(features)
Path('.cache/geo/districts-raw.json').write_text(json.dumps({'type':'FeatureCollection','features':features},separators=(',',':')))
Path('geo/sources.json').write_text(json.dumps({'retrieved':'2026-09-12','precision':'6 decimal places; maximum generalization 0.00001 degree (about 1 meter)','missouriReason':'2022 district lines reinstated for November 2026; https://www.sos.mo.gov/CMSImages/Elections/Petitions/2026-R004WebCert.pdf','districts':[s for _,s in results]},indent=2)+'\n')
url='https://cdn.jsdelivr.net/npm/us-atlas@3/states-albers-10m.json'
Path('public/geo/states-albers.json').write_bytes(urlopen(url,timeout=60).read())
