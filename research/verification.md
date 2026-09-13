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
