Phase 1 is built and verified but not committed. Phases 2–8 haven't been started. The only commit is 6a2de3b, which is the original plan.md. Nothing is running now: no workflows, no Next.js servers. Docker Desktop has stopped since I last checked, so the dev Postgres is down too.

Phase 1 — Foundation: built and verified, not committed

Every "Done when" check passed:
- Races: pnpm db:reset && pnpm seed:races passes: 435 House, 35 Senate, 36 governor. I ran the reset once, with the consent you gave for that one run.
- Pages: /state/tx shows the TX Senate race, the TX governor race and exactly 38 House races. /race/H-TX-28 renders its title.
- Admin login:
  - /admin redirects to the login page, the correct password gets in, and a wrong one shows "Wrong password."
  - The 6th wrong attempt is refused.
  - Tampered and expired cookies are rejected, and changing the password logs everyone out.
  - The app won't start with a password under 24 characters.
- Guard test: it checks that requireAdmin() comes first. It fails when a new file forgets the guard, which I tested by planting seven such files.
- typecheck, lint and test pass, and a fresh clone installs cleanly.

Three things still need doing before I commit Phase 1:
1. Louisiana changed. Under Act 7 of 2026, all House candidates run on one ballot on Nov 3, with a Dec 12 runoff if nobody wins a majority. There are no D/R party primaries, but the code still creates the 12 party-primary rows the plan describes.
2. Admin security gap. A crafted request can skip the /admin layout, where the password check lives, and fetch a page directly. Nothing leaks today because the dashboard is static text. Each admin page needs its own requireAdmin() before the Phase 4 and 7 admin lists exist.
3. plan.md isn't updated yet with the verified findings below.

Where I departed from the Stack table:
- TypeScript 6.0.3, not 7: the lint tooling doesn't support 7 yet.
- ESLint 9: Next's plugins stop at 9.
- Prisma 7.10: npm's latest for Prisma is an 8.x release candidate.
- A few added packages, each with a reason, e.g. Prisma's Postgres adapter.

Some Phase 1 issues can wait for Phase 8:
- next build needs the database.
- It copies .env, including the admin password, into the build output.
- Bogus URLs leave cached 404 pages on disk.
- SITE_URL must be set for production.

Phases 2–8: not started, but every "(verify)" item was checked with live requests

The findings are saved in the scratchpad as research/probes.md. The raw sample files were lost when a Phase 1 agent deleted a folder it shared with the sweep, but the written findings survived. These are the findings that change the plan:

┌───────┬────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Phase │                                                                          What reality showed                                                                           │
├───────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ 2     │ Wikidata has FEC IDs for only 1–7% of non-incumbents, so nominee matching needs Wikipedia page titles. Delaware and some Louisiana and Rhode Island nominees are still │
│       │  pending.                                                                                                                                                              │
├───────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ 3     │ Bundled (earmarked) contributions aren't in oth26. They're only in indiv26, a 2.18 GB file. Candidate money should come from pas226. The bulk files update weekly, not │
│       │  daily.                                                                                                                                                                │
├───────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ 4     │ The Illinois check can't pass as written. Elect Chicago Women gave 49% of CPP's money, not 100%, and CPP isn't a pass-through PAC. Meta's three AI committees aren't   │
│       │ registered with the FEC.                                                                                                                                               │
├───────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ 5     │ Census's 120th Congress shapefiles aren't out yet (GeoPackage only). Census's Missouri file is the court-blocked map. The address geocoder only knows the              │
│       │ 119th-Congress districts.                                                                                                                                              │
├───────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ 6     │ Kalshi now prices in dollars (the cent fields were removed Mar 12) and has no midterm series; markets are found by title. Both platforms have markets for every        │
│       │ Senate, governor and House race.                                                                                                                                       │
├───────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ 7     │ Adapters exist for Georgia's vendor (GA, WA, UT, AZ, RI, VA) and Clarity (CO, IA, WV, SC). The other 37 states would need manual entry. Election-night IDs aren't      │
│       │ posted yet.                                                                                                                                                            │
├───────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ 8     │ A real deploy, Cloudflare setup and a staging run-through need a server and Cloudflare account I don't have.                                                           │
└───────┴────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘

Also, the generic-ballot poll widget is listed in the data sources, but no phase builds it.

Two things to know

- Your FEC key works, but its limit looks low. One test request came back OK, reporting a limit of 60. The plan assumes 1,000 an hour. If it really is 60 an hour, the Phase 4 funding crawl would take far longer, so it's worth checking with api.data.gov.
- Restarting the dev database: start Docker Desktop, then run docker compose -f docker/compose.dev.yml up -d. Your 518 race rows should still be there.