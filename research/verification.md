# Verification log

## Phase 1

- Existing foundation preserved. Admin page already calls `requireAdmin()` first; handoff was stale on this point. Guard scanner covers pages, layouts, handlers and actions.
- Louisiana corrected against [Secretary of State](https://www.sos.la.gov/elections-voting/types-of-elections): November 3 all-party ballot; December 12 conditional runoff. A focused migration removed the 12 empty obsolete primary rows; no database reset performed.
- Existing Postgres restarted. Migration and seed confirm 435 House + 35 Senate + 36 governor races, 506 total.
- Original foundation verification (login, tampering, expiry, brute force and clean installation) is in `handoff.md`; regression suite re-run with the calendar correction.

## Phase 2

- Real downloads: cn26, ccl26 and weball26. Candidate parser validates 15 columns; totals use the FEC's documented 30-column layout (weball header URL is 404). Fractional values without a leading zero are supported.
- Loaded 4,205 federal candidates, 7,462 authorized committee links, 4,294 financial summaries, 894 federal ballot flags and 75 governor candidates. Congressional enrichment linked 485 records.
- Reviewed common-name overrides are recorded in data/nominee-overrides.csv; Wikipedia titles match incumbents. Explicit “advanced to general” sections verify top-two candidates.
- Import reports 0 unmatched Senate and governor rows. Delaware Senate and House await confirmed nominations; six Louisiana House all-party ballots need review. 26 House name matches are ambiguous or absent from the current FEC feed and remain listed in data/nominee-review.txt. No party/ballot status inferred from filing alone.
- Local /search?q=Ossoff returns Jon Ossoff, photo, Democrat, and S-GA. All 187 tests, lint and typecheck pass before commit.
- Biography enrichment is a separate weekly job; missing Commons attribution leaves the photo blank.

## Phase 3

- Downloaded cm26, pas226 and the 2.18 GB indiv26 archive from FEC.gov. Streamed 32,021,771 rows, retaining 232,241 processed candidate transactions; publication is one atomic transaction.
- 1,382 current preliminary notices imported. 26 unmatched candidate rows skipped and reported. Raw filings include erroneous future expenditure dates; dissemination date is used and future activity is excluded.
- Compared every committee/activity total for Jon Ossoff (incumbent senator), Henry Cuellar (House), and Jim Kingston (open seat) against independent decimal aggregation of FEC.gov pas226 with authorized committee links. See fixtures/fec/direct-verification.json and scripts/verify-money.ts.
- Bundles come from indiv26, with ActBlue, WinRed and Democracy Engine excluded by verified FEC IDs. Anedot has no matching registered federal committee in cm26 and no invented ID is used.
- Preliminary cleanup uses matching committee, filing and transaction IDs, then retires amended notices only after a complete successful window. A global date cutoff was rejected because it loses valid unprocessed activity.
- Tests cover all six activity codes, both earmark codes, memo rows, negative corrections, conduit exclusions and filing-identity reconciliation.

## Phase 4

- Seeded 26 groups and 50 distinct roots against the current FEC committee master. Kept Meta's unregistered federal committees out. FEC names include SMP, HMP, CLF and SLF PAC.
- Upstream crawler persists its page cursor and privacy-preserving source aggregates between hourly windows, honors the observed 60/hour budget and reserves capacity for preliminary activity. Four large committees completed before this hour's budget was exhausted; two further committees use real recorded Illinois responses.
- Complete snapshots replace each committee's receipts atomically and are bounded by its totals coverage date. Full snapshots intentionally replace the proposed 14-day incremental merge: this handles removed/amended receipts and avoids duplicate anonymous aggregates. Incomplete crawls do not produce “donors pending” claims.
- 4,707 root shares across 4,598 committees. All shares conserve 100%; the candidate_money view conserves every candidate's full Support total within $1. Full watched-set coverage remains dependent on API allowance and is visible in admin.
- Recorded CPP receipts: $1,000,000 from ECW / $2,041,694.05 total = 48.98%; no pass-through flag. ECW/CPP fixtures, cycle handling, depth cap, root stops, privacy aggregation, unresolved totals and neutrality are covered by tests.
- Candidate, race, PAC, group, leaderboard, search and protected funding-review pages read computed database evidence. 198 tests, typecheck and lint pass.

## Phase 5 — completed
- Built 435 district polygons and 50 states from official Census TIGERweb, substituting Missouri's 119th Congress (2022) lines. Separate unsimplified WGS84 geometry supports lookup; display topology is 371 KB.
- Real Census lookup for Union Station, Kansas City resolves H-MO-05. Invalid/ambiguous coordinates fail safely.
- Browser verified 435 district links and 39 Fairshake House highlights, exactly matching group funding. Mobile balance/map order verified; accessible race table accompanies SVG.
- Lighthouse mobile accessibility: 96. Fixed the only reported issue (missing role on labeled balance graphic). Typecheck, lint and all 201 tests passed.

## Phase 6 — completed
- Reviewed and imported 966 binary winner contracts: 830 Kalshi and 136 Polymarket, including both chamber-control markets and Georgia Senate on both platforms. Discovery uses exact general-election titles and known series, with excluded/unmapped titles written for review. It does not infer prices from margin or primary contracts. House coverage currently comes from Kalshi; unmapped races display no market.
- All 966 quotes fetched successfully using the current dollar-string Kalshi fields and serialized Gamma outcome arrays. One history point per 15-minute bucket; failed/missing quotes retain their real timestamp instead of becoming zero.
- Race odds and the home map poll the internal endpoint every 30 seconds. Both chamber odds widgets, real volume units and dated history are present. Five recent VoteHub polls are shown separately with attribution.
- Lazy database initialization prevents source-schema imports from making database connections. Typecheck, lint and all 206 tests pass.

## Phase 7 — results implementation
- Verified Georgia's real June 16 and August 25 endpoints, and Colorado's real Clarity version pointer and summary. Fixtures preserve source responses; adapters validate schemas and skip/log unknown IDs. Choice keys for Clarity include the contest ID.
- Found stale translated Clarity summary metadata (25/64 counties) while its canonical sum.json reports 64/64. The adapter uses sum.json.
- All 50 states have explicit source configuration and manual fallback. November IDs are not invented. Automatic ingestion only runs in live mode and only for enabled reviewed mappings.
- Protected admin supports mode, manual totals, calls with source/time, retractions, correction flags, nominee confirmation and refresh requests. Manual entry suspends that race's automatic ingestion until resumed.
- Live API and components support vote bars, calls, source times, map leading/called colors and balance of power. Replay refuses the normal database and uses real recorded primary totals in a clearly labeled separate test database.

## Phase 8 — local deployment and rehearsal

- Node 24 Docker image builds without a database or credentials; web and worker share the image. Next's generated copies of local environment files are removed, and configured credentials are checked against generated assets. Existing private environment files and the original database are preserved.
- The long-running worker schedules imports, quotes, results, enrichment and backups; PostgreSQL advisory locks prevent overlapping money jobs. Heartbeats and job successes drive health. Requests from admin are coalesced refresh flags. A full already-completed bulk import was independently reverified and recorded as the initial successful bulk run; an unnecessary duplicate import was stopped before its atomic publication.
- A future-dated bulk record (November 21) exposed a recent-spending window bug. The window now considers only bulk dates at or before the present. Every actual OpenFEC request consumes one persisted budget unit, including retries scheduled by the worker. Candidate refreshes preserve reviewed nominee parties.
- Separate Docker staging database `midterms_replay`: replayed real Georgia final primary snapshots at 50×, then exercised manual correction, an explicit HTTPS source, a sourced/timed call, review flags, retraction and automatic-feed resumption. The browser showed a called red Georgia with 702,512 votes, then automatically changed to a pale leading color and the official 702,513 votes without a reload.
- Authentication checks include unauthorized API 401, unauthorized admin RSC redirect, mismatched-origin POST 403, chunked-body limits and invalid public URLs returning uncached 404. Changing only the staging password rejected the old session and accepted the new one; the original password was restored. The real local site's password was never changed.
- A real worker backup restored into a new staging database with 506 races, two candidates, 702,512 recorded votes and one saved call. The normal database was not reset or replaced.
- Stopping the staging worker caused health 503 after 185.371 seconds. Restarting restored health 200. Overdue-job checks remain independent of heartbeat freshness.
- Lighthouse mobile accessibility: **100**. Typecheck, lint and all **220 tests** pass. Money conservation and three independent FEC candidate comparisons were re-run successfully after deployment work.
- k6 at the staging origin: 2,000 visitors polling every 15 seconds for 90 seconds, first polls staggered over one interval: **11,977 requests, zero failures, p95 33.62 ms**. The fully simultaneous burst returned **12,000 requests with zero failures but p95 4.43 s**, missing the one-second latency target. Both results are retained in `research/load-results.json`. This measures local Docker and host networking, with the sparse recorded replay ballot; it is not an election-night capacity claim.
- Final full-ballot run through Docker Desktop's forwarded port, with the active worker and all 969 real ballot candidates: **11,365 requests, zero failures, p95 3.70 s**. This misses the one-second latency target; do not treat the sparse replay's faster result as full-ballot capacity.
- The corresponding full-ballot test directly on the Compose network returned **11,466 requests, zero failures, p95 2.29 s**. Moving the load generator into Docker did not meet the latency target. Application/host sizing and the actual Cloudflare cache/load acceptance remain open deployment checks.
- Earlier exploratory runs included p95 2.12 s before snapshot compression and a run affected by service recreation/resource contention with 27.59% failures. The isolated runs above supersede those for the stable staging measurement; the burst limitation remains open for deployment sizing.
- Final restart exposed Prisma’s short default transaction acquisition timeout during concurrent imports. Market updates now commit per fetched batch, process at most three batches concurrently, and transaction acquisition allows 15 seconds; the worker and public site were rechecked after this correction. Successful job schedules are anchored to their start time. Dependency installation is a separate Docker stage so source-only rebuilds reuse the unchanged runtime dependencies. The final worker-only scheduling changes were compiled and added as a small layer on the verified production image; the standard Dockerfile also builds them from source.
- **External acceptance remains open:** deploy on the intended host, configure actual Cloudflare tunnel/cache rules, verify public cache HITs and origin request counts, and repeat the load test there. November zero-report mappings, remaining ballot review, a working corrections contact and continued upstream coverage are launch/operation requirements, not invented completed data.
