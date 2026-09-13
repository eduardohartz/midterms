# Recorded official results

Fetched September 13, 2026 UTC. These fixtures are historical primary/special elections, never configured as November production feeds.

- Georgia June 16: https://results.sos.ga.gov/results/public/api/elections/Georgia/06162026GeneralPrimaryRunoff/data
- Georgia August 25: https://results.sos.ga.gov/results/public/api/elections/Georgia/08252026SpecialElectionRunoff/data
- Colorado June 30: https://results.enr.clarityelections.com/CO/126592/377440/json/sum.json

Georgia's Angular client calls `/results/public/api/elections/{jurisdiction}/{publicElectionId}/data`. Colorado's Clarity client reads `current_ver.txt`, then `{version}/json/sum.json`. This was verified from actual public-page requests. `PR / TP` is reporting units (Colorado counties here; sum.json has all 64 reporting, while the separate translated summary.json was stale at 25), not estimated ballots counted. Unknown reporting is null. Clarity choice IDs in `P` are only unique within each contest `K`; mappings use `K:P`.

The replay requires a separate `_replay` database and prominently labels its one map demonstration race. The two identical recorded final snapshots exercise ingestion and client refresh without inventing historical intermediate results. Correction and negative-input branches are covered separately in tests and staging verification.
