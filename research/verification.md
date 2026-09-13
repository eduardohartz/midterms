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
