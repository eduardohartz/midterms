# midterms.online — Build Plan

One website for the 2026 U.S. midterms (Election Day: Tuesday, November 3, 2026):

- a national map (House, Senate, governor)
- live prediction-market odds
- live results on election night
- candidate search by state
- candidate profiles with basic info
- **who is paying to support or oppose each candidate, traced back through pass-through PACs to the groups that ultimately fund them, for every group on every side**

---

## How to use this file (instructions for Claude Code)

- Build the phases in order. A phase is done only when every **Done when** check passes.
- Items marked **(verify)** are URLs, parameters, codes, or formats not yet confirmed with a live request. Make one real request before writing code against them. If reality differs, fix the code **and update this file**.
- Keep the architecture exactly as written: **one Next.js app, one worker process, one Postgres database.** No Redis, no queues, no separate API server, no microservices, no GraphQL.
- Scheduled external data ingestion runs **only from `worker/` and `scripts/`**. Pages and public data APIs read Postgres. The explicit interactive exception is `/api/lookup`: it calls the Census geocoder on demand through `worker/sources/geocoder.ts`, then uses local geometry. This resolves the original conflict between the worker-only rule and Phase 5’s synchronous lookup without adding a queue or service. Addresses are not stored.
- Prefer boring code. No abstraction layers for a single implementation. No new dependencies beyond the list in "Stack" without a one-line reason in the commit message.
- End every phase with `pnpm typecheck && pnpm lint && pnpm test` green, then commit.

---

## Implementation status (September 12, 2026)

Phases 1–7 are implemented and committed. Phase 8's worker, Docker deployment, backups, health checks, request hardening and staging rehearsal are implemented and verified locally. The site runs at http://127.0.0.1:3000 with 506 races, 4,205 federal candidate records, 75 governor candidates, 26 funding groups and 966 reviewed market contracts. The supplied handoff is retained in `research/handoff.md`; detailed evidence is in `research/verification.md`; operation and deployment instructions are in `RUNBOOK.md`.

| Phase | Implementation and verification |
|---|---|
| 1 · Foundation | Complete; preserved existing database, corrected Louisiana's calendar, verified admin guards. |
| 2 · Candidates | Complete; nominee review exceptions are explicit in `data/nominee-review.txt`. |
| 3 · Direct money | Complete; independently compared three candidates against FEC records. |
| 4 · Funding chains | Complete; neutral attribution and conservation checks pass. Full upstream coverage is still progressing under the key's actual 60/hour quota. |
| 5 · Map | Complete; 435 districts, Missouri lookup, group highlights and accessibility verified. |
| 6 · Predictions | Complete; both providers, history, chamber control and polls verified. |
| 7 · Results | Complete; recorded Georgia/Colorado adapters, isolated replay, manual corrections and sourced calls verified. November source mappings require editorial review when published. |
| 8 · Deployment and hardening | Local implementation and rehearsal complete. **Public deployment and the Cloudflare load-test acceptance check remain open** because no production host/tunnel is configured. |

All 220 tests, typecheck and lint pass; the production image builds without a database or credentials. Lighthouse accessibility scores 100. Local testing used 2,000 simulated visitors polling every 15 seconds. Full-ballot runs returned zero errors, but p95 origin latency of 2.29–3.69 seconds exceeded the one-second target. Production sizing and actual Cloudflare acceptance remain open; detailed results are in the verification log. TypeScript 6.0.3 and ESLint 9 match the supported lint tooling; Prisma 7.10 is the stable release used here.

Before public launch: configure the production host, tunnel, DNS and corrections contact; complete the Cloudflare cache/load checks; confirm Delaware nominations, the six Louisiana House ballots and unresolved House names; review November source IDs or assign manual coverage. No November results or race calls are fabricated.

## Scope

| In (v1) | Out (v1) |
|---|---|
| U.S. Senate: 33 regular seats + Ohio and Florida special elections (35 races) | State legislatures, local races |
| 36 governor races | Ballot measures |
| 435 House seats | County / precinct result maps |
| PAC contributions, earmarked bundling, and outside spending (super PACs, parties) for House/Senate candidates | Small individual donors; governor campaign finance (no free 2026 source) |
| Upstream funding of those committees, pass-through detection, group networks | Guessing links from shared vendors, treasurers, or addresses |
| Prediction markets: Kalshi + Polymarket | Our own forecast model |
| Live results: statewide and district totals | Automated race calls |
| Race calls entered by an editor, always with source and time | User accounts, alerts, comments |

---

## Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16.3.x, App Router, TypeScript strict, `output: 'standalone'` |
| Styling | Tailwind CSS v4 |
| Database | Postgres 17 + Prisma (enable `pg_trgm` for search) |
| Client polling | SWR (`refreshInterval`) |
| Map | `d3-geo`, `d3-zoom`, `topojson-client`, rendered as SVG |
| Worker scheduling | `croner` inside one long-running Node process |
| Parsing | `csv-parse`, `yauzl` (zip streaming), `cheerio` for Wikipedia Parsoid HTML, `zod` at external/input boundaries |
| Admin auth | Password login screen; password from env `ADMIN_PASSWORD`; HMAC-signed HttpOnly cookie via `node:crypto` (no auth library, no username) |
| Tests | `vitest` |
| Geo build (dev only) | `mapshaper`, `d3-geo-projection` (`geoproject`), `topojson-server` |
| Runtime | Node 24, pnpm; `esbuild` bundles the worker and operational scripts |
| Deploy | Docker Compose on one VPS (`db`, `web`, `worker`, `cloudflared`), Cloudflare in front |

### Repo layout

```
midterms/
  app/                    Next.js routes (pages + route handlers)
  components/             UI components (Map, OddsBar, VoteBar, MoneyTable, FundingChain, ...)
  lib/
    db.ts, format.ts, party.ts, races.ts
    money-rules.ts        every money threshold and label rule, in one file
    attribution.ts        pure function: receipts → funding shares + flags (no DB, no I/O)
    admin-auth.ts         requireAdmin(), login check, session cookie sign/verify — the only auth code
  worker/
    index.ts              scheduler: registers jobs with croner, records JobRun rows
    jobs/                 fec-bulk.ts, fec-efile-ie.ts, fec-upstream.ts, attribution.ts,
                          enrich.ts, markets.ts, results.ts
    sources/              fec.ts, kalshi.ts, polymarket.ts, wikidata.ts, legislators.ts
    results/              clarity.ts, enhanced-voting.ts, manual.ts
  prisma/schema.prisma
  data/                   hand-curated inputs, committed to git
    races.json            generated in Phase 1
    nominees.csv          generated in Phase 2, then hand-reviewed
    governors.csv         hand-curated
    groups.csv            group registry: display names + root committees/orgs (Phase 4)
    conduit-platforms.csv ActBlue, WinRed, etc. — excluded from bundling (Phase 3)
    markets.csv           generated in Phase 6, then hand-reviewed
    results-sources/      one JSON file per state (Phase 7)
  geo/                    geo build script; outputs go to public/geo/
  fixtures/               recorded raw responses for tests and replay
  scripts/                one-off seed / import / verify / replay scripts
  docker/                 Dockerfile, compose.yml
```

### Environment

```
DATABASE_URL=postgres://...
FEC_API_KEY=              # free key from api.data.gov; ask APIinfo@fec.gov for the 7,200/hour tier
SITE_URL=https://midterms.online
ADMIN_PASSWORD=           # min 24 chars; the app refuses to start if shorter. Changing it logs out every session.
```

---

## Data sources (all free)

| Feature | Source | Auth | Refresh |
|---|---|---|---|
| House/Senate candidates, fundraising totals | FEC bulk files `cn26.zip` (candidates), `ccl26.zip` (candidate↔committee), `weball26.zip` (totals) | none | weekly |
| Committee → candidate money (contributions, outside spending, earmarked bundling) | FEC bulk `pas226.zip` (candidate transactions), `indiv26.zip` (earmarks), and `cm26.zip` (committee master) | none | weekly |
| Latest outside spending (24/48-hour reports) | OpenFEC `GET /v1/schedules/schedule_e/efile/` | `FEC_API_KEY` | hourly |
| **Who funds the spending committees** (upstream) | OpenFEC `schedule_a` receipts, `committee/{id}`, `committee/{id}/totals` for the watched set only | `FEC_API_KEY` | hourly, resuming persisted progress |
| Report due dates ("donors disclosed on …") | OpenFEC `/v1/reporting-dates/?report_year=2026` | `FEC_API_KEY` | weekly |
| Group names and categories | `data/groups.csv` (hand-curated display layer; attribution itself is computed) | — | on demand |
| Nominee flags | Wikipedia per-state 2026 election pages → `data/nominees.csv` (script-generated, hand-reviewed) | none | on demand |
| Governor candidates | `data/governors.csv` (hand-curated; not in FEC because governors are state offices) | — | on demand |
| Photos, websites, short bios | `unitedstates/congress-legislators` + `unitedstates/images` (incumbents); Wikidata entity records matched by FEC ID or reviewed Wikipedia title; Wikipedia REST summary | none | weekly |
| Prediction markets | Kalshi public market data; Polymarket Gamma API | none | 60 s (15 s in live mode) |
| Generic-ballot polls (small widget) | VoteHub Polling API | none | daily |
| Live results | Official state/county results sites via adapters (`clarity`, `enhanced-voting`, `manual`) | none | 60 s in live mode |
| District map | Census 120th Congress district boundaries (Missouri replaced with its 2022 lines) + `us-atlas` states | none | build time |
| "Find my district" | Census Geocoder → point-in-polygon on our own district geometry | none | per request |

### Endpoints and formats

**FEC bulk files**

- Verified downloads: `https://www.fec.gov/files/bulk-downloads/2026/{cn26,ccl26,cm26,pas226,indiv26,weball26}.zip`. `pas2` is the candidate-specific subset of the wider `oth` layout.
- Files are pipe-delimited with **no header row**. Verified header CSVs use `https://www.fec.gov/files/bulk-downloads/data_dictionaries/{cn,ccl,cm,pas2,indiv}_header_file.csv`. The weball header URL is 404; its documented 30-column layout is validated by the parser.
- `oth` and `pas2` share one column layout: `CMTE_ID` (filer), `TRANSACTION_TP`, `ENTITY_TP`, `NAME`, `TRANSACTION_DT`, `TRANSACTION_AMT`, `OTHER_ID`, `CAND_ID`, `MEMO_CD`, `SUB_ID`, …

**Verified candidate-transaction types** (`pas226` and earmarks from `indiv26`):

| Code | Meaning | Stored as |
|---|---|---|
| `24K` | contribution to the candidate | `CONTRIBUTION` |
| `24E` | independent expenditure **supporting** the candidate | `IE_SUPPORT` |
| `24A` | independent expenditure **opposing** the candidate | `IE_OPPOSE` |
| `24C` | coordinated party expenditure | `COORDINATED` |
| `24F` | communication cost supporting | `COMM_SUPPORT` |
| `24N` | communication cost opposing | `COMM_OPPOSE` |
| `24I`, `24T` | earmarked contributions forwarded by a conduit PAC | `EARMARKED` |

- For `24I`/`24T`, `CAND_ID` may be empty. Map `OTHER_ID` (the candidate's committee) to the candidate via `ccl26`.
- Drop `24I`/`24T` rows whose conduit is in `data/conduit-platforms.csv` (ActBlue, WinRed and Democracy Engine; Anedot has no verified federal committee ID and none is invented). These platforms process everyone's donations and are not a "group".
- Ignore every other type.
- Keep memo rows (`MEMO_CD = 'X'`) for candidate money, as FEC's bulk-file notes instruct, and store the flag.

**Verified committee codes from `cm26`**:

- `CMTE_TP`: `O` = super PAC; `V`/`W` = hybrid PAC; `Q`/`N` = PAC; `X`/`Y` = party; `H`/`S`/`P` = candidate committee.
- `CMTE_DSGN`: `D` = leadership PAC.
- `ORG_TP`: `C` = corporation, `L` = labor, `T` = trade association, `M` = membership, `V` = cooperative, `W` = corporation without capital stock.

**OpenFEC**

- Limits: honor the actual response headers and configured budget; this key reported only 60 requests/hour. Persist crawl progress and reserve requests for recent spending. 100 results per page.
- The `efile` endpoints return raw filings from roughly the last four months and are not yet coded by FEC. Label them **Preliminary**.
- Verified upstream endpoints:
  - `GET /v1/committee/{id}/` → `first_file_date`, `filing_frequency`, `committee_type`, `organization_type`, `treasurer_name`
  - `GET /v1/committee/{id}/totals/?cycle=2026` → `receipts`, `coverage_end_date`
  - `GET /v1/schedules/schedule_a/?committee_id={id}&two_year_transaction_period=2026&min_amount=5000&per_page=100` (keyset pagination via `last_index` + `last_contribution_receipt_amount`/date) → `sub_id`, `contributor_name`, `contributor_id` (the source committee's ID, if any), `entity_type`, `contribution_receipt_amount`, `contribution_receipt_date`, `memo_code`
  - `GET /v1/committees/?q=` or `/v1/names/committees/?q=` → look up committee IDs by name when seeding `groups.csv`

**Kalshi** (verified current fields)

- Base URL: `https://api.elections.kalshi.com/trade-api/v2`. Despite the subdomain, it serves all markets. Market-data endpoints need no authentication.
- Probability = midpoint of `yes_bid_dollars` and `yes_ask_dollars`, falling back to `last_price_dollars`. Prices are dollar-valued strings (`yes_bid_dollars`, `yes_ask_dollars`, `last_price_dollars`); cent fields were removed March 12, 2026.

**Polymarket**

- Base URL: `https://gamma-api.polymarket.com`. No key, no auth.
- `outcomes` and `outcomePrices` are **JSON-encoded strings** mapping 1:1. Parse them.

**Other sources**

- Wikidata: `P1839` is the FEC ID, but coverage of non-incumbents is sparse. Verified Wikipedia titles supply entity IDs; `Special:EntityData/{QID}.json` supplies `P18` (image) and `P856` (official website). Commons metadata must supply attribution and license before a photo is shown. Configure a descriptive `SOURCE_USER_AGENT` with a working contact.
- Congress legislators (verified): `https://unitedstates.github.io/congress-legislators/legislators-current.json`. It includes `id.fec[]` and `id.bioguide`. Photos (verified): `https://unitedstates.github.io/images/congress/450x550/{bioguide}.jpg`.
- VoteHub: `https://api.votehub.com/polls?poll_type=generic-ballot`. Licensed CC BY 4.0, so show attribution next to the widget.
- Census Geocoder (verified): `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=...&benchmark=Public_AR_Current&format=json`.

---

## Money-tracing rules

These rules apply identically to every committee and group. Attribution code must contain **no group-specific branches**; group names only enter through `data/groups.csv`, which is display data.

**1. Evidence standard.** A "funded by" link exists only when FEC filings show money moving from the source to the committee. Shared vendors, treasurers, addresses, or timing are **never** used to attribute money. Common vendors and compliance firms serve many unrelated clients.

**2. Watched set.** Which committees get their funding traced:

- every committee with ≥ `WATCH_MIN_SUPPORT` ($10,000) of candidate money (any `SupportKind`) in 2026 House/Senate races;
- plus any committee that gave ≥ `UPSTREAM_MIN_EDGE` ($25,000) to a watched committee;
- crawled upward to depth 3.

**3. Direct funding shares.** For watched committee C, with `R(C)` = total cycle receipts from `committee/{id}/totals`:

- Each itemized, non-memo receipt source ≥ `SOURCE_MIN` ($5,000) gets share `amount / R(C)`. A source is a committee, an organization, or a named individual ≥ `INDIVIDUAL_NAMED_MIN` ($100,000).
- Individuals below `INDIVIDUAL_NAMED_MIN` are summed into one row, **"Individual donors"**, and are never named.
- Whatever is left is **"Other / unitemized"**. Shares always sum to 100%.

**4. Ultimate funding (look-through).** Recursive and proportional:

```
ultimate(C) = Σ over direct sources s of C, with share w:
                if s is a watched committee, s is not a group root, depth < 3, and s is not already on the path:
                    w × ultimate(s)
                else:
                    w → root s
```

Money is fungible, so this is an **estimate by share of funding**. Say so wherever it's shown, and show the math on hover: "Source A supplied 50% of B's funding; B supplied 80% of C's → 40% attributed to A." (Illustrative arithmetic, not a claim about a named committee.)

**5. Group roll-up.** A root maps to a group if it appears in `GroupRoot` (a committee ID or a normalized org name). Recursion stops at a group root, so a group's own donors don't dilute its label. Roots without a group are shown under their own FEC name.

**6. Candidate attribution.** For each `Support` row from committee C to a candidate: `amount × share` for every root in `ultimate(C)`. The row stays in the candidate's **For** or **Against** column according to its kind.

**7. Flags.** Computed facts, shown as badges:

| Flag | Rule | Badge text |
|---|---|---|
| Pass-through | `first_file_date` ≥ 2025-01-01 **and** ≥ `PASS_THROUGH_SHARE` (75%) of `R(C)` came from ≤ 2 non-individual sources | "Pass-through PAC — at least 75% from at most two non-individual sources" |
| Donors pending | C has candidate spending but no periodic report showing receipts yet | "Donors not disclosed yet — next report due Dec 3" (date from FEC reporting dates) |
| Undisclosed source | a root is an organization flagged `donors_disclosed=false` in `groups.csv`, or it is an LLC source without disclosed upstream funding | "Nonprofit — donors not public" / "LLC source — upstream donors not disclosed in these records" |
| Preliminary | amount comes from `efile` data | "Preliminary" |

**8. Wording.** The UI says "pass-through PAC", never "shell PAC". `/about` explains that reporting often calls these "shell" or "pop-up" PACs. Every figure links to the FEC filing it comes from.

---

## Admin login

A single password protects everything under `/admin` and `/api/admin`. There is no username and there are no user accounts.

- **Password.** It comes from `ADMIN_PASSWORD`. At boot, `lib/admin-auth.ts` throws if the value is missing or shorter than 24 characters.
- **Login page.** `/admin/login` has one password field and a "Sign in" button. It posts to a server action.
  - The action compares `sha256(input)` with `sha256(ADMIN_PASSWORD)` using `crypto.timingSafeEqual`. Hashing first makes both buffers the same length.
  - On success it sets cookie `admin_session` and redirects to `/admin`.
  - On failure it shows "Wrong password." Nothing else is revealed.
- **Session cookie:**
  - Value: `<expiresAtMs>.<hmac>`, where `hmac = HMAC-SHA256(key, expiresAtMs)` and `key = sha256("admin-session:" + ADMIN_PASSWORD)`. Changing the password invalidates every session.
  - Flags: `HttpOnly; Secure; SameSite=Strict; Path=/`. Lifetime: 12 hours.
- **The one guard.** `requireAdmin()` verifies the cookie: parse it, check expiry, compare the HMAC with `timingSafeEqual`. On failure it redirects pages to `/admin/login` and returns 401 JSON for `/api/admin/*`. It is called in exactly these places:
  - the layout of the protected admin route group, `app/admin/(protected)/layout.tsx`;
  - the first line of every page (and nested layout) under `app/admin/(protected)/`;
  - the first line of every admin server action;
  - the first line of every `/api/admin/*` route handler.

  Don't add a proxy/middleware check on top. Layouts don't protect server actions or route handlers, so each entry point calls the guard itself. Layouts don't protect pages either: Next renders a route's page alongside its layouts, so without its own check a page's content still reaches the RSC payload (verified in Phase 1: an unauthenticated `RSC: 1` request for `/admin` returned the page).
- **Brute-force limit.** Keep an in-memory counter per client IP, taken from `CF-Connecting-IP` and falling back to the socket address. Server actions can't read the socket, so the fallback is the first `X-Forwarded-For` entry, which Next fills from the socket address when the request has none. After 5 failed attempts in 15 minutes, answer "Too many attempts. Try again in 15 minutes." until the window passes. This works because `web` runs as a single instance.
- **Logout.** `/admin/logout` is a POST that clears the cookie and redirects to `/admin/login`.
- **Caching.** All admin responses send `Cache-Control: no-store`.

---

## Data model (Prisma)

Keep it this small. Add columns only when a page needs them.

```prisma
enum Office      { H S G }
enum Party       { DEM REP IND LIB GRN OTH }
enum SupportKind { CONTRIBUTION IE_SUPPORT IE_OPPOSE COORDINATED COMM_SUPPORT COMM_OPPOSE EARMARKED }
enum DataOrigin  { BULK EFILE API }
enum Platform    { KALSHI POLYMARKET }
enum SourceType  { COMMITTEE ORG INDIVIDUAL INDIVIDUALS_AGG }

model Race {
  id           String   @id                 // "H-TX-28", "H-AK-00", "S-GA", "S-OH-SP", "G-AZ", "H-LA-06-DP"
  office       Office
  state        String                       // "TX"
  district     Int?                         // House only; 0 = at-large
  special      Boolean  @default(false)
  stage        String   @default("general") // general | primary-dem | primary-rep | runoff
  electionDate DateTime
  title        String                       // "Texas's 28th District"
  candidates   Candidate[]
  status       RaceStatus?
  markets      Market[]
}

model Candidate {
  id          String   @id @default(cuid())
  raceId      String
  race        Race     @relation(fields: [raceId], references: [id])
  fecId       String?                       // null for governors
  name        String
  party       Party
  incumbent   Boolean  @default(false)
  nominee     Boolean  @default(false)      // on the general-election ballot
  photoUrl    String?
  photoCredit String?
  website     String?
  summary     String?                       // 1–2 sentences from Wikipedia (CC BY-SA, link back)
  wikidataId  String?
  bioguideId  String?
  results     ResultRow[]
  @@unique([raceId, fecId])
  @@index([raceId])
  @@index([fecId])
}

model CandidateTotals {
  fecId          String   @id
  receipts       Decimal  @db.Decimal(14, 2)
  disbursements  Decimal  @db.Decimal(14, 2)
  cashOnHand     Decimal  @db.Decimal(14, 2)
  fromCommittees Decimal  @db.Decimal(14, 2)
  coverageEnd    DateTime?
}

model Committee {
  id              String    @id              // FEC CMTE_ID
  name            String
  type            String?                    // CMTE_TP
  designation     String?                    // CMTE_DSGN
  orgType         String?                    // ORG_TP
  party           String?
  connectedOrg    String?
  firstFileDate   DateTime?                  // watched set only
  filingFrequency String?                    // watched set only
  totalReceipts   Decimal?  @db.Decimal(14, 2)
  receiptsThrough DateTime?
  watched         Boolean   @default(false)
  support         Support[]
  receipts        Receipt[] @relation("recipient")
  @@index([name])
}

model Support {                              // money to or against a candidate
  id          String      @id               // "<SUB_ID>" for bulk; "efile:<file_num>:<tran_id>"
  committeeId String
  committee   Committee   @relation(fields: [committeeId], references: [id])
  candFecId   String
  kind        SupportKind
  amount      Decimal     @db.Decimal(14, 2)
  date        DateTime?
  origin      DataOrigin
  memo        Boolean     @default(false)
  payee       String?                        // IE vendor, from Schedule E — shown as a fact, never used for attribution
  @@index([candFecId, kind])
  @@index([committeeId])
}

model Receipt {                              // money into a watched committee
  id             String     @id             // FEC sub_id; INDIVIDUALS_AGG rows: "agg:<committeeId>"
  recipientId    String
  recipient      Committee  @relation("recipient", fields: [recipientId], references: [id])
  sourceType     SourceType
  sourceCmteId   String?                    // when sourceType = COMMITTEE
  sourceName     String                     // FEC name as filed; "Individual donors" for the aggregate
  sourceKey      String                     // "cmte:C00…", "org:<NORMALIZED NAME>", "ind:<NORMALIZED NAME>", "agg"
  amount         Decimal    @db.Decimal(14, 2)
  date           DateTime?
  @@index([recipientId])
  @@index([sourceKey])
}

model CommitteeRoot {                        // output of lib/attribution.ts, rebuilt nightly
  committeeId String
  rootKey     String                         // a sourceKey, or "other" / "agg"
  share       Float                          // 0..1, sums to 1 per committee
  path        Json                           // [{ committeeId, share }] from C up to the root, for the "via" display
  @@id([committeeId, rootKey])
}

model CommitteeFlags {
  committeeId        String   @id
  passThrough        Boolean  @default(false)
  passThroughText    String?
  donorsPending      Boolean  @default(false)
  nextReportDue      DateTime?
  undisclosedSources Boolean  @default(false)
}

model Group {                                // loaded from data/groups.csv
  slug            String      @id           // "fairshake", "aipac", "public-first", ...
  name            String
  category        String                    // see groups.csv categories
  description     String?                   // one neutral sentence
  donorsDisclosed Boolean     @default(true)
  sourceUrl       String                    // public source for the grouping
  roots           GroupRoot[]
}

model GroupRoot {
  rootKey   String  @id                     // "cmte:C00…" or "org:<NORMALIZED NAME>"
  groupSlug String
  group     Group   @relation(fields: [groupSlug], references: [slug])
}

model Market {
  id          String   @id @default(cuid())
  raceId      String?                       // null for chamber-control markets
  race        Race?    @relation(fields: [raceId], references: [id])
  platform    Platform
  externalId  String
  label       String
  party       Party?
  probability Float                         // 0..1
  volume      Float?
  updatedAt   DateTime @updatedAt
  points      MarketPoint[]
  @@unique([platform, externalId])
}

model MarketPoint {                          // one point per market per 15 min, for sparklines
  marketId String
  market   Market   @relation(fields: [marketId], references: [id])
  t        DateTime
  p        Float
  @@id([marketId, t])
}

model ResultRow {
  raceId      String
  candidateId String
  candidate   Candidate @relation(fields: [candidateId], references: [id])
  votes       Int
  updatedAt   DateTime  @updatedAt
  @@id([raceId, candidateId])
}

model RaceStatus {
  raceId            String    @id
  race              Race      @relation(fields: [raceId], references: [id])
  reportingPct      Float?                   // as published by the source; null if the source doesn't publish it
  calledCandidateId String?
  calledBy          String?
  calledAt          DateTime?
  calledUrl         String?
  sourceUpdatedAt   DateTime?
  flagged           String?                  // e.g. "votes decreased" — admin only
}

model Setting {                              // key/value: mode = "pre" | "live"
  key   String @id
  value String
}

model JobRun {
  id         Int      @id @default(autoincrement())
  job        String
  startedAt  DateTime
  finishedAt DateTime?
  ok         Boolean  @default(false)
  message    String?
  @@index([job, startedAt])
}
```

**Search:** add a migration with `CREATE EXTENSION pg_trgm;` plus GIN trigram indexes on `Candidate.name`, `Committee.name`, and `Group.name`.

**Candidate rollup:** add a SQL view `candidate_money`. It joins `Support` → `CommitteeRoot` → `GroupRoot` and returns `(candFecId, groupKey, groupName, category, forAmount, againstAmount, earmarkedAmount, hasPreliminary, hasPassThrough)`, where `groupKey` is the group slug, or the root key when ungrouped. Pages read this view.

---

## Reference data for seeding races

**Senate, regular (33):** AL AK AR CO DE GA ID IL IA KS KY LA ME MA MI MN MS MT NE NH NJ NM NC OK OR RI SC SD TN TX VA WV WY

**Senate, special (2):** OH, FL. These are the only 2026 Senate races in those two states, so ids are `S-OH-SP` and `S-FL-SP`.

**Governor (36):** AL AK AZ AR CA CO CT FL GA HI ID IL IA KS ME MD MA MI MN NE NV NH NM NY OH OK OR PA RI SC SD TN TX VT WI WY

**House seats per state (sum must equal 435):**
AL 7, AK 1, AZ 9, AR 4, CA 52, CO 8, CT 5, DE 1, FL 28, GA 14, HI 2, ID 2, IL 17, IN 9, IA 4, KS 4, KY 6, LA 6, ME 2, MD 8, MA 9, MI 13, MN 8, MS 4, MO 8, MT 2, NE 3, NV 4, NH 2, NJ 12, NM 3, NY 26, NC 14, ND 1, OH 15, OK 5, OR 6, PA 17, RI 2, SC 7, SD 1, TN 9, TX 38, UT 4, VT 1, VA 11, WA 10, WV 2, WI 8, WY 1

At-large states (district `0`, id suffix `-00`): AK, DE, ND, SD, VT, WY.

**Special structures:**

- **Louisiana House:** Act 7 of 2026 places all candidates on one ballot **Nov 3**, with a **Dec 12** runoff if no candidate wins a majority. Seed only `H-LA-0N` on Nov 3; an editor adds `-RO` if required. [Louisiana Secretary of State](https://www.sos.la.gov/elections-voting/types-of-elections).
- **Georgia:** a general-election runoff is required if nobody gets a majority. An operator can create a `-RO` race row using the existing race helper when the official ballot is published; see the runbook.
- **Maine and Alaska:** ranked-choice voting. Show first-choice totals and a note that RCV tabulation happens later.
- **Balance of power** (seats not up in 2026): Senate holdovers R 31, D+I 34. Control thresholds are **R 50** (VP tiebreak) and **D 51**. House control is **218**.

---

## Group registry seed (`data/groups.csv`)

Columns: `slug,name,category,description,root_committee_ids,root_org_names,donors_disclosed,source_url`

- `root_committee_ids` and `root_org_names` are `;`-separated.
- Org names are stored normalized: uppercase, punctuation stripped, suffixes INC / LLC / CORP removed.
- Categories (neutral wording): `Party (D)`, `Party (R)`, `Pro-Israel`, `Crypto`, `AI (lighter regulation)`, `AI (more regulation)`, `Labor`, `Business`, `Conservative`, `Progressive`, `Single-candidate`, `Other`.

**Seeding rules:**

- Seed across all categories.
- Look up every committee ID with the FEC committee search.
- Every row needs a public `source_url` (FEC page or reporting).
- Do not add a committee to a group on reporting alone. The FEC money trail decides the attribution; the registry only names the root.

**Seed at least these** (names only; Claude Code resolves IDs):

- **Pro-Israel:**
  - AIPAC: AIPAC PAC; United Democracy Project; org "American Israel Public Affairs Committee".
  - Democratic Majority for Israel (its PAC and super PAC).
  - J Street (JStreetPAC).
  - Republican Jewish Coalition (its PAC).
- **Crypto:** Fairshake network (Fairshake; Protect Progress; Defend American Jobs).
- **AI (lighter regulation):**
  - Leading the Future network (Leading the Future; Think Big; American Mission).
  - Meta's network (American Technology Excellence Project; Forge the Future; Making Our Tomorrow): these are not registered federal committees in the verified FEC dataset; keep them out of the federal registry unless a federal registration and money trail appear.
- **AI (more regulation):** Public First network (Public First PAC; Jobs and Democracy PAC; Defending Our Values PAC; org "Public First Action", `donors_disclosed=false`).
- **Party (D):** Senate Majority PAC; House Majority PAC; DSCC; DCCC; org "Majority Forward" (`donors_disclosed=false`).
- **Party (R):** Senate Leadership Fund; Congressional Leadership Fund; NRSC; NRCC; orgs "One Nation" and "American Action Network" (`donors_disclosed=false`).
- **Conservative:** Club for Growth Action; Americans for Prosperity Action.
- **Progressive:** Justice Democrats; Working Families Party National PAC.
- **Labor:** SEIU; AFL-CIO; plus others the leaderboard surfaces.
- **Business:** U.S. Chamber of Commerce; National Association of Realtors; plus others the leaderboard surfaces.

After the first attribution run, the admin **"Needs grouping"** list shows the largest ungrouped roots. Add those to the CSV using the same rules.

---

## Phases

### Phase 1 — Foundation

1. Create the Next.js 16 app (TypeScript, Tailwind, App Router), Prisma, and a dev Postgres in `docker/compose.dev.yml`.
2. Write the schema above and run the first migration, including `pg_trgm`.
3. `scripts/seed-races.ts` builds `data/races.json` from the reference data and upserts `Race` rows, including the Louisiana rows. It **asserts**:
   - 435 House general races;
   - 35 Senate races;
   - 36 governor races.
4. Build the site shell:
   - header with a search box; footer with data sources and attribution;
   - design tokens (see "Design");
   - routes `/`, `/state/[st]`, `/race/[id]` rendering from the DB with no candidates yet.
5. Build the admin login (see "Admin login"):
   - `lib/admin-auth.ts`;
   - `/admin/login`, an empty `/admin` dashboard, `/admin/logout`;
   - a test helper that lists every file under `app/admin/(protected)/` and `app/api/admin/`.

**Done when:**
- `pnpm db:reset && pnpm seed:races` passes the assertions.
- `/state/tx` lists TX Senate, TX Governor, and 38 House races.
- `/race/H-TX-28` renders its title.
- `/admin` redirects to `/admin/login` without a cookie. The correct password gets in. A wrong password shows "Wrong password."
- The 6th wrong attempt within 15 minutes is refused.
- A tampered or expired cookie is rejected. Changing `ADMIN_PASSWORD` logs out existing sessions.
- The app refuses to boot with a password shorter than 24 characters.
- Test: every admin page, server action, and `/api/admin/*` handler calls `requireAdmin()` first. The test uses the helper and fails when a new file forgets it.

### Phase 2 — Candidates and search

1. `worker/jobs/fec-bulk.ts`, part 1:
   - download `cn26.zip`, `ccl26.zip`, `weball26.zip`;
   - stream-parse the files;
   - upsert candidates with `CAND_ELECTION_YR = 2026` and office `H` or `S`, mapped to races by state + district, with `S` in OH/FL mapped to the `-SP` race;
   - write `CandidateTotals` from `weball26`.
2. `scripts/seed-nominees.ts`:
   - For each state, fetch the 2026 House, Senate, and governor election pages via the Wikipedia REST/Parsoid HTML API.
   - Extract general-election nominees into `data/nominees.csv` (`race_id,name,party,fec_id`).
   - Print every row it could not parse or match.
   - After human review, `scripts/import-nominees.ts` sets `nominee = true`, matching by `fec_id`, falling back to normalized name within the race.
3. `data/governors.csv` → governor `Candidate` rows (no `fecId`).
4. `worker/jobs/enrich.ts`, weekly:
   - congress-legislators → `bioguideId`, `website`, `incumbent`;
   - photos from `unitedstates/images` for incumbents;
   - Wikidata (via FEC ID or confirmed Wikipedia title; only 1–7% of non-incumbents have FEC IDs in Wikidata) → photo from Commons with credit, website;
   - Wikipedia REST summary → `summary`, trimmed to 2 sentences, with a source link.
5. `/search?q=&state=&office=&party=`: trigram search over candidates (committees and groups are added in Phases 3–4). The header search box posts here.
6. `/candidate/[id]`: name, photo, party, office/race link, incumbent badge, website, summary, and fundraising totals with "as of" date.
7. `/state/[st]`: races in order Senate, Governor, House. Each race lists nominees first, then a collapsed "Also filed with FEC" list.

**Done when:**
- Searching "Ossoff" returns Jon Ossoff with photo, party, race link, and totals.
- `import-nominees` reports **0 unmatched** Senate and governor nominees.
- Every House race has at least one nominee flagged, or is listed in the script output for review.
- Tests cover the `cn` line parser and race-id mapping, including at-large seats and OH/FL specials.

### Phase 3 — Direct PAC support

1. `fec-bulk.ts`, part 2:
   - load `cm26.zip` → `Committee`;
   - stream `pas226.zip` for candidate contributions and outside spending, plus `indiv26.zip` for earmarked conduit disbursements, keeping only the transaction types in the table above, → `Support`;
   - drop conduit-platform earmarks;
   - do a weekly full reload of `origin = BULK` rows inside one transaction (delete, then insert in 5k-row batches).
2. `worker/jobs/fec-efile-ie.ts`, hourly:
   - pull the recent Schedule E efile window (24/48-hour reports), including payees; exclude future bulk dates when computing the window;
   - insert them as `origin = EFILE`;
   - reconcile matching committee/filing/transaction identities against bulk; retire amended preliminary records only after the entire window succeeds. A global date cutoff is unsafe because processing dates differ;
   - create a stub `Committee` row when a committee is not yet in `cm26`.
3. Candidate page "Money" section (direct view; Phase 4 adds the group view on top):
   - Totals: raised, spent, cash on hand, from committees.
   - **Supported by:** per committee, with columns *Direct contributions* (24K), *Bundled (earmarked)* (24I/24T), *Outside spending for* (24E + 24F), and *Party coordinated* (24C).
   - **Opposed by:** per committee, *Outside spending against* (24A + 24N).
   - Badges from committee codes: Super PAC, Hybrid PAC, Leadership PAC, Party, Corporate, Labor, Trade, Membership. Add a **Preliminary** badge when any amount comes from `EFILE`.
   - Each committee links to `/pac/[id]` and to `https://www.fec.gov/data/committee/[id]/`.
4. `/pac/[id]`:
   - committee info, badges, and ad vendors (Schedule E payees, listed as facts);
   - a candidates-supported table and a candidates-opposed table, each with race, party, amounts, and a party split bar.
5. Search also returns committees, in a separate section.

**Done when:**
- For 3 hand-picked candidates (one incumbent senator, one competitive House seat, one open seat), per-committee totals match FEC.gov for the same coverage date.
- A candidate known to receive earmarked contributions through a conduit PAC shows them under *Bundled*, and ActBlue/WinRed never appear there.
- Tests cover `oth` parsing, transaction-type mapping, the conduit filter, and the EFILE cleanup rule.

### Phase 4 — Follow the money (pass-through PACs and group networks)

1. **Registry.** Seed `data/groups.csv` per the rules above. `scripts/import-groups.ts` loads `Group` and `GroupRoot`, and fails on any row without `source_url` or with an unresolvable committee ID.
2. **Money rules.** `lib/money-rules.ts` holds every threshold and badge template from "Money-tracing rules". Nothing else hardcodes a money threshold.
3. **Upstream crawl.** `worker/jobs/fec-upstream.ts`, hourly, rate-limited to the key's hourly budget:
   1. Mark the watched set: `Committee.watched = true` for every committee over `WATCH_MIN_SUPPORT`.
   2. For each watched committee:
      - fetch detail (`firstFileDate`, `filingFrequency`);
      - fetch totals (`totalReceipts`, `receiptsThrough`);
      - fetch `schedule_a` receipts ≥ `SOURCE_MIN`, all entity types, excluding memo rows.
   3. Upsert into `Receipt` with `id = sub_id`:
      - named rows for committees, orgs, and individuals ≥ `INDIVIDUAL_NAMED_MIN`;
      - one `INDIVIDUALS_AGG` row per committee for smaller individuals.
      - Store only individuals' name and amount, never address or employer.
   4. Any committee source ≥ `UPSTREAM_MIN_EDGE` joins the watched set. Repeat until no new committees or depth 3.
   5. Resume complete coverage-bounded snapshots with persistent page cursors. Publish each committee atomically only when all pages succeed. This replaces the proposed 14-day incremental merge, which misses removed amendments and duplicates anonymous aggregates.
   6. Pull upcoming report due dates weekly into `Setting`.
4. **Attribution.** `lib/attribution.ts` is a pure function: `(receipts, totals, groupRoots, rules) → { CommitteeRoot[], CommitteeFlags[] }`. `worker/jobs/attribution.ts` runs it after the upstream crawl and replaces both tables in one transaction.
5. **UI:**
   - **Candidate page — "Who's paying to support or oppose this candidate":** two columns, For and Against. Rows are groups (or ungrouped roots) with category chip and amount. Each row expands into its `FundingChain`, e.g. `Source A → Committee B (80%) → Committee C (50%) → 40% attributed to A` (illustrative arithmetic, not a claim about a named group). Show every flag badge. A small "direct view" link drops back to the Phase 3 committee table.
   - **Race page — "Outside money in this race":** every candidate side by side, with a stacked bar by category for For and Against, so both sides show on one screen.
   - **`/pac/[id]` — "Where its money comes from":** direct sources with % and FEC links; "Ultimately funded by" (roots); group membership; flags and disclosure status.
   - **`/money` — leaderboard:** groups and ungrouped roots ranked by total attributed spending in 2026 House/Senate races. Columns: supported D, supported R, opposed D, opposed R, share routed through pass-through PACs. Filter by category.
   - **`/group/[slug]`:** description and source link; the network (every committee with share of its funding from this group); candidates supported and opposed; pass-through share.
   - Search also returns groups.
6. **Admin:** "Needs grouping" (largest ungrouped roots) and "Donors pending" (committees spending before disclosure) lists.

**Done when:**
- **Illinois fixture** (record the FEC responses): Chicago Progressive Partnership receives approximately 49% from Elect Chicago Women in the verified coverage window and must NOT be labeled pass-through on that evidence. Assert the computed proportional shares from recorded receipts and totals; do not impose a desired group percentage.
- **Other networks:** Protect Progress and Defend American Jobs roll up to Fairshake. Think Big and American Mission roll up to Leading the Future. Jobs and Democracy PAC and Defending Our Values PAC roll up to Public First with "Nonprofit — donors not public".
- **Donors pending:** a committee with efile spending and no receipts shows "Donors not disclosed yet — next report due <date>".
- **Conservation test:** for every watched committee, attributed amounts summed over roots equal its `Support` total (±$1).
- **Neutrality test:** a unit test greps `lib/attribution.ts` and `lib/money-rules.ts` and fails if any group slug or committee ID appears in them.
- **Unit tests** for `attribution.ts`: cycles (A↔B transfers), depth cap, a group root stopping recursion, zero receipts → pending, and shares summing to 1.

### Phase 5 — Map

1. `geo/build.sh` (dev-time; outputs committed to `public/geo/`):
   - **States:** use `us-atlas` `states-albers-10m.json`, verified as projected to the 975×610 Albers USA canvas.
   - **Districts:** download the Census 120th Congress district boundaries from the official TIGERweb Legislative layer 0 (GeoJSON export of the current 120th-Congress layer; 2026 GeoPackage also available, shapefile not yet published at handoff).
   - **Missouri:** replace its features with its **2022 lines** (119th Congress boundaries). Courts blocked the 2025 map for November 2026.
   - **Pipeline:** `mapshaper` (simplify, keep shapes) → `geoproject 'd3.geoAlbersUsa().scale(1300).translate([487.5, 305])'` → `geo2topo` → `public/geo/cd-2026-albers.json`.
   - Also write an unprojected `geo/cd-2026-wgs84.json`, used server-side for address lookup.
   - Every feature carries a `raceId` property.
2. `components/Map.tsx`:
   - SVG with `viewBox="0 0 975 610"`; paths computed once and memoized.
   - Layers: House / Senate / Governor. Only the `fill` changes on data updates, never the geometry.
   - Hover tooltip; click navigates to the race; clicking a state zooms to it (`d3-zoom`); a reset button.
   - States with no race in the current layer render in the "not up" color.
   - Accessibility: the SVG gets `role="img"` and an `aria-label`. An accessible table of all races sits below the map.
3. Map mode **"Outside money"**:
   - Pick a group (or "all outside money").
   - Races where that group spent are colored by direction (supporting D, supporting R, opposing D, opposing R). Intensity shows the amount. Hatched means none.
   - The tooltip shows the amount and the via chain.
4. Home `/`:
   - layer tabs, map, and balance-of-power bars;
   - a key races list;
   - "Find my district" box.
5. `POST /api/lookup` with `{address}`: on-demand Census Geocoder coordinates → `d3.geoContains` on the WGS84 districts → `{ house: raceId, senate: [raceIds], governor: raceId }`.

**Done when:**
- All 435 district features render and each resolves to an existing race.
- Missouri shows 2022 lines: the Kansas City core sits in MO-05.
- A known address returns the correct district.
- Outside-money mode for Fairshake highlights exactly the races in its `/group/fairshake` list.
- Lighthouse accessibility score ≥ 95 on `/`.

### Phase 6 — Predictions

1. `scripts/discover-markets.ts`:
   - query the verified Kalshi catalog and exact House/Senate/governor winner series (`KXHOUSERACE`, state Senate/governor series, `CONTROLH-2026`, `CONTROLS-2026`); query Polymarket `GET /public-search?q=` for exact general-election winner events;
   - write proposals to `data/markets-discovered.csv` with known race IDs and explicit party outcomes, review exclusions in `data/market-review.txt`, then copy approved rows to `data/markets.csv`;
   - include chamber-control markets with an empty `race_id`.
2. `scripts/import-markets.ts` loads the reviewed CSV into `Market`.
3. `worker/jobs/markets.ts`:
   - every 60 s in `pre` mode, 15 s in `live` mode;
   - fetch all mapped markets and update `probability` and `volume`;
   - append a `MarketPoint` at most every 15 min.
4. UI:
   - `OddsBar` per race, showing both platforms side by side with volume and an "updated" time;
   - a 30-day sparkline from `MarketPoint`;
   - chamber-control odds on the home page;
   - map **Odds** mode (5-step scale).
5. `/api/odds` returns all race probabilities with `Cache-Control: public, s-maxage=15, stale-while-revalidate=60`. Clients poll with SWR every 30 s.

**Done when:**
- The GA Senate race page shows Kalshi and Polymarket odds that update without a reload.
- The home page shows House and Senate control odds.
- The map Odds mode colors every race that has a mapped market; races without one render as "no market".

### Phase 7 — Live results

There is **no free aggregated live-results API**. Results come from each state's official results site. Race calls are entered by an editor.

1. `data/results-sources/<ST>.json`:
   ```json
   {
     "state": "GA",
     "adapter": "enhanced-voting",
     "url": "https://results.sos.ga.gov/...",
     "contests": { "<vendor contest id>": "S-GA" },
     "choices":  { "<vendor choice id>": "<candidate id>" }
   }
   ```
   Vendor IDs usually appear only once the state posts its "zero report" page before election night. Mapping happens then.
2. Adapters in `worker/results/`. Each exports `fetch(config) → { raceId, candidateId, votes }[]` plus `reportingPct` when the source publishes one.
   - `clarity.ts`: read verified `current_ver.txt`, then `{version}/json/sum.json`; scope choice IDs by contest.
   - `enhanced-voting.ts`: verified Georgia `/results/public/api/elections/Georgia/{publicElectionId}/data`; reject a mismatched election date.
   - `manual.ts`: reads what the admin typed in.
   - Every other state: write a small state-specific adapter, or use `manual`.
   - All adapters use conditional GETs (`ETag` / `If-Modified-Since`), a descriptive configurable `SOURCE_USER_AGENT`, and a 60 s interval.
3. `worker/jobs/results.ts` runs only when `Setting mode = live`. Rules:
   - A vendor contest or choice with no mapping is logged and skipped.
   - Negative numbers are rejected.
   - If a candidate's votes **decrease**, keep the new number and set `RaceStatus.flagged`.
4. Fixtures and replay:
   - Save raw responses under `fixtures/`: Georgia's 2026 primary runoff (June 16) and Aug 25 special runoff pages on results.sos.ga.gov, plus one Clarity state's 2026 primary.
   - `scripts/replay.ts fixtures/<dir> --speed 50` feeds recorded responses into the DB.
   - `pnpm results:coverage` prints, for every race, which adapter covers it.
5. `/admin`, behind the password login:
   - mode toggle (`pre` / `live`);
   - manual results entry;
   - race call form: candidate, called by, URL, time;
   - flagged races list;
   - nominee toggles;
   - job health;
   - money admin lists from Phase 4.
6. `/api/live` returns every race's leader, margin, votes, `reportingPct`, call, and `updatedAt`, with `Cache-Control: public, s-maxage=10, stale-while-revalidate=30`. Clients poll every 15 s in live mode.
7. UI in live mode:
   - map **Results** mode;
   - race pages show vote bars and "last updated";
   - called races show "Called by X at 10:42 PM ET" with a link;
   - balance-of-power bars show won + leading.

**Done when:**
- Replaying the Georgia fixture at 50× updates the race page and map without a reload.
- A manual entry appears within 15 s.
- A call displays with source and time.
- Adapter tests pass against fixtures.

### Phase 8 — Deploy and election-night hardening

1. `docker/Dockerfile`: Next.js standalone build. Reuse the Lumio CRM runner-stage pattern, including the `cp -a` fix for `sharp`. The same image runs the worker via `node dist/worker/index.js`.
2. `docker/compose.yml`: `db` (postgres:17, volume, nightly `pg_dump`), `web`, `worker`, `cloudflared`. There are no public ports.
3. Cloudflare:
   - Proxied DNS.
   - Cache Rule: cache public HTML, `/api/live` and `/api/odds` according to origin `Cache-Control`; never override `no-store` or cache errors.
   - Bypass admin, health, lookup, search, authenticated sessions and all non-GET/HEAD requests.
   - Optional: a Cloudflare rate-limiting rule on `POST /admin/login` as a second brake.
4. Page revalidation (ISR):
   - `/`, `/state/*`, `/race/*`: 60 s. Live numbers come from `/api/live`, not from the HTML.
   - `/candidate/*`, `/pac/*`, `/group/*`: 3600 s. `/money` reads its query-string category filter per request and caches the database leaderboard/categories for 3600 s. Unknown filters do not create cache entries.
   - Public route validation returns uncached 404/503 responses before ISR; admin authorization remains at each protected entry point. Empty static parameter lists let builds run without production data.
5. `/api/health` returns 503 if any job's last success is older than 3× its interval. Point your existing Prometheus/Alertmanager at it.
6. k6:
   - 2,000 virtual users polling `/api/live` every 15 s through Cloudflare. Confirm origin traffic stays low.
   - Repeat against origin with the cache bypassed to learn the real ceiling.
7. `RUNBOOK.md`: flip to live mode, add a manual source, enter a call, re-run a job, restore from backup, and rotate `ADMIN_PASSWORD` (change the env var, restart `web`; all sessions end).

**Done when:**
- The k6 test passes with origin receiving roughly one request per endpoint per cache TTL per Cloudflare location.
- `/api/health` goes red within 5 minutes of stopping the worker.
- The runbook has been followed once end to end on staging.

### After Election Day (keep the worker running)

- **Long counts:** California and other slow-counting states keep updating for weeks.
- **Georgia runoff (Dec 1)**, if triggered.
- **Louisiana House runoff (Dec 12)**, if triggered.
- **Maine / Alaska:** add RCV final-round totals when published.
- **Post-general FEC reports:** these reveal donors of PACs formed late in the cycle. The upstream crawl and attribution re-run automatically, and "Donors pending" badges resolve into real funding chains. Keep the site up through at least the post-general report deadline.

---

## Design

**Principle:** saturated color means party, and nothing else is allowed to be saturated. That keeps the map the loudest element on every page.

| Token | Hex | Use |
|---|---|---|
| Paper | `#F6F7F9` | page background |
| Ink | `#16202E` | text |
| Muted | `#5B6575` | secondary text |
| Rule | `#D9DEE5` | borders, dividers |
| Dem | `#2459C7` | tints `#6B8FDB`, `#A9BFEA` |
| Rep | `#C2352B` | tints `#DB6F66`, `#EDB0AB` |
| Other | `#8C6A1C` | independents, third parties |
| Not up / no data | `#E4E7EC` | map background states |

- **Type:** Public Sans, one family. Scale 14 / 16 / 20 / 28 / 40. `font-variant-numeric: tabular-nums` on every number.
- **Home layout (desktop):**
  ```
  | Map (2/3 width)             | Balance of power |
  | layer tabs: House Senate Gov| Key races        |
  | accessible race table below the fold           |
  ```
  Mobile stacks: balance of power → map → key races. Text is left-aligned; numbers are right-aligned.
- **Money UI:**
  - Group category chips are neutral grey with text, never party colors. Party color only marks which candidate or party the money helped or hurt.
  - `FundingChain` is a single readable line with percentages, not a graph.
- **Motion:** one deliberate animation, a 300 ms fill transition when a race's color changes. Respect `prefers-reduced-motion`.
- **Avoid:** gradient cards, identical shadowed card grids, all-caps labels, monospace data labels.
- **Accessibility:** never color alone; visible focus; AA contrast.
- **Copy:** plain, sentence case, factual. For example: "Called by AP at 10:42 PM ET"; "Pass-through PAC — at least 75% from at most two non-individual sources"; "Donors not disclosed yet — next report due Dec 3".

---

## Known limits (show these honestly on `/about`)

- **Live results:**
  - No free aggregator exists. Coverage depends on each state's official site, and several states will need manual entry.
  - **Paid drop-in:** Decision Desk HQ's API would replace `worker/results/*` with one adapter.
- **Race calls** are editorial, entered by hand with source and time.
- **Attribution is an estimate.** Money is fungible, so a group's share of a PAC's spending is estimated from its share of that PAC's funding. The math is shown on every figure.
- **The disclosure gap:** a PAC formed late can spend (reported within 24/48 hours) without revealing its donors until its next periodic report, which may come after Election Day. Those committees show "Donors not disclosed yet" until the filing arrives.
- **Hidden donors:** Some nonprofit and LLC sources do not disclose upstream funding in the records used here. The chain stops where the available evidence stops; an LLC label alone does not establish that its owners are secret.
- **No guessed links:** shared vendors, treasurers, or addresses are never used to attribute money, because many unrelated groups use the same firms. Vendors appear only as facts on PAC pages.
- **FEC data:**
  - Processed FEC data lags filings. Efile outside spending is preliminary until FEC processes it.
  - FEC rules prohibit using contributor information for commercial purposes or soliciting donations. The site shows committees, organizations, and individuals giving ≥ $100,000 to a spending committee, by name and amount only. There is no export and no contact details. **Get a legal check before launch** on naming individual megadonors, especially if the site runs ads.
- **Governor campaign finance:** not covered. OpenSecrets discontinued its API in April 2025, and FollowTheMoney's state data only runs through 2024.
- **District lines:** Missouri's 2026 lines were decided by courts in September 2026, and Louisiana's map faces challenges. Rebuild `geo/` for any state a court changes.
- **Corrections:** `/about` displays `CORRECTIONS_EMAIL` when configured; it explicitly says when no contact has been configured. Money figures are recomputed from FEC data, never edited by hand.
- **Attribution (footer and `/about`):**
  - FEC and U.S. Census Bureau (public domain);
  - Kalshi, Polymarket;
  - VoteHub (CC BY 4.0);
  - Wikidata (CC0), Wikipedia text (CC BY-SA, with links);
  - `unitedstates/*` (CC0 / public domain);
  - each state's official results site.
