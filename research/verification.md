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
