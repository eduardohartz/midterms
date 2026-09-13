# midterms.online operations

The app is one Next.js web process, one scheduled worker and PostgreSQL 17. Cloudflared is the only public ingress. Never expose the web or database ports publicly. The development database, local replay database and Docker staging database are separate.

## Current release and launch gates

Phases 1–7 and the local implementation of Phase 8 are complete. The production image, worker, backup/restore workflow, health endpoint and load-test scripts have passed local rehearsal. Public deployment and Cloudflare acceptance remain open. Evidence, including measured origin latency limits, is recorded in `research/verification.md`.

Before public launch, provide a host, Cloudflare tunnel and DNS access, a production password, an FEC key and a working corrections contact. Actual November zero-report URLs and contest/choice mappings remain pending. All 50 states currently have manual fallback; historical fixture IDs are never used for November. Delaware and Louisiana House ballots and the unmatched House names in `data/nominee-review.txt` still need editorial confirmation.

The currently configured FEC key has a 60-request/hour limit. A larger approved FEC allowance speeds upstream reviews; do not set the budget above the key's real limit. Partially crawled committees remain visibly unreviewed. A paused hourly crawl is normal and resumes at its saved cursor.

## Use the built local site

Open http://127.0.0.1:3000. The local web and worker use the existing development database and the existing private `.env`; replay data stays separate. Docker Desktop must be running.

```sh
docker compose -f docker/compose.dev.yml up -d
docker volume create midterms-local-backups
docker compose -f docker/compose.local.yml up -d
```

After changing code, rebuild with `docker build -f docker/Dockerfile -t midterms:local .`, then run the local Compose command again to replace the web and worker. To pause them, use `docker compose -f docker/compose.local.yml stop`. Preserve database and backup volumes.

The root, race and state HTML revalidate every minute; candidate, committee and group HTML every hour. The category-filtered money page renders per request with its database results cached for an hour. Live APIs have their own short response caches and client polling.

## Publish the production image

The **Build and publish image** workflow in `.github/workflows/docker.yml` builds `docker/Dockerfile` for Linux AMD64 and ARM64 and publishes `ghcr.io/eduardohartz/midterms` from `eduardohartz/midterms`:

- Pushes to `main` publish `latest` and `sha-<full commit SHA>`.
- Pushing a `v*` tag publishes that exact tag (for example, `v1.0.0`) and the commit tag. Release tags do not replace `latest`.
- Pull requests to `main` build the image without publishing it.
- **Run workflow** in GitHub Actions rebuilds the selected ref; only `main` updates `latest`.

Publishing uses the repository's built-in `GITHUB_TOKEN` with `packages: write`; no custom registry secret is required. See [GitHub's image publishing documentation](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images).

Wait for the first successful publishing run before pulling on the production host. For anonymous pulls, set the package visibility to public after its first publication. For a private package, sign in on the host with `docker login ghcr.io -u eduardohartz`, using a classic personal access token with `read:packages` as the password. See [GHCR authentication and visibility](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry).

## Prepare a production host

Install Docker with Compose. Check out the verified commit. Generate a private environment file from `.env.example`; set `POSTGRES_PASSWORD` to a URL-safe random value, `ADMIN_PASSWORD` to a random value of at least 24 characters, `DATABASE_URL` through Compose, `SITE_URL=https://your-domain`, `FEC_API_KEY`, `FEC_HOURLY_BUDGET`, `CORRECTIONS_EMAIL`, `SOURCE_USER_AGENT` with a working contact, and `CLOUDFLARE_TUNNEL_TOKEN`. Keep the file outside Git and restrict it to its owner.

Production Compose pulls the same published image for web and worker. It defaults to `ghcr.io/eduardohartz/midterms:latest`; set `MIDTERMS_IMAGE` in the private environment file to a full reference such as `ghcr.io/eduardohartz/midterms:v1.0.0`, `ghcr.io/eduardohartz/midterms:sha-<full commit SHA>`, or an image digest to deploy a fixed version. The local and staging Compose files continue to use locally built images.

From the repository root (replace `.env.production` if your private file has another name):

```sh
docker compose --env-file .env.production -f docker/compose.yml pull web worker
docker compose --env-file .env.production -f docker/compose.yml up -d db
docker compose --env-file .env.production -f docker/compose.yml run --rm web node node_modules/prisma/build/index.js migrate deploy
docker compose --env-file .env.production -f docker/compose.yml run --rm worker node dist/scripts/seed-races.js
docker compose --env-file .env.production -f docker/compose.yml run --rm worker node dist/worker/index.js bulk
docker compose --env-file .env.production -f docker/compose.yml run --rm worker node dist/scripts/import-nominees.js
docker compose --env-file .env.production -f docker/compose.yml run --rm worker node dist/scripts/import-groups.js
docker compose --env-file .env.production -f docker/compose.yml run --rm worker node dist/scripts/import-markets.js
docker compose --env-file .env.production -f docker/compose.yml run --rm worker node dist/worker/index.js attribution
docker compose --env-file .env.production -f docker/compose.yml up -d
```

The first FEC bulk import downloads the large individual-contributions file and scans it as a stream. Keep at least 15 GB free for downloads, image layers, PostgreSQL and backups. The downloads volume is reused. Do not restart an import repeatedly; watch its logs.

Both web and worker use the same image and schema. The image includes the migration CLI and worker dependencies in addition to Next's standalone trace. Builds need neither credentials nor database access. Native sharp assets are copied with preserved symlinks.

For later updates, choose the desired `MIDTERMS_IMAGE`, then pull, migrate and replace both application services:

```sh
docker compose --env-file .env.production -f docker/compose.yml pull web worker
docker compose --env-file .env.production -f docker/compose.yml run --rm web node node_modules/prisma/build/index.js migrate deploy
docker compose --env-file .env.production -f docker/compose.yml up -d web worker
```

## Cloudflare configuration

In the tunnel dashboard, route the site's public hostname to `http://web:3000`. Use proxied DNS and HTTPS. Disable public host firewall ingress to web/PostgreSQL. Restrict direct access to administrative endpoints if desired, while retaining the app's password check.

Order cache rules so admin bypass wins:

1. Bypass `/admin`, `/admin/*`, `/api/admin/*`, `/api/health`, `/api/lookup`, and all non-GET/HEAD requests. Never cache responses with `Set-Cookie` or authenticated admin cookies. `/search` also bypasses.
2. Allow caching of public HTML and `/api/live`, `/api/odds` using **origin Cache-Control**, preserving all query parameters in the cache key. Do not impose an Edge TTL that overrides `no-store`, `private` or error responses.
3. Cache `/geo/*` and Next static assets according to origin headers. Keep API and HTML caching separate from immutable build assets.

Verify actual responses after enabling rules. `/api/live` must advertise `s-maxage=10, stale-while-revalidate=30`; `/api/odds` must advertise `s-maxage=15, stale-while-revalidate=60`. Admin and health must be `no-store`. Repeated public requests should change `CF-Cache-Status` to HIT; admin requests must never HIT. Do not cache 4xx or 5xx pages.

## Election-night preparation

Run `pnpm results:coverage` before switching live. Inspect every automatic source against the state's November **zero report**, including its election date, exact race ID and exact candidate IDs. Record the public source link in each `data/results-sources/ST.json`.

An Enhanced Voting URL ends in `/results/public/api/elections/{jurisdiction}/{publicElectionId}/data`. A Clarity URL is the election directory, with a trailing slash; the worker reads `current_ver.txt` and `{version}/json/sum.json`. The schema is validated on every fetch. Enhanced Voting also rejects mismatched election dates. For Clarity, verify the election date explicitly while reviewing its directory.

Map `contests` from source contest ID to this site's race ID. Map Enhanced Voting choices by `contestId:choiceId` (or the globally unique choice UUID), and Clarity choices by **`contest K:choice P`**, since choice IDs repeat between contests. Set `enabled: true` only after reviewing all relevant choices. Rebuild/restart the worker after a config change. Re-run coverage. Unmapped choices and contests are logged and skipped.

For an unsupported or unavailable source, leave the state manual. An editor must cover it. The site does not imply nationwide automatic coverage.

## Mode, manual entry and calls

Sign in at `/admin`. Set the mode to **Live results**. The map and race pages discover the switch on their next poll (up to 60 seconds while in pre mode), then refresh every 15 seconds. Leading colors are provisional; the software never calls a race.

Open **Results and ballot editor**, select a race, and enter vote totals for every confirmed candidate. Add the official HTTPS source URL. Leave reporting percentage blank unless the source publishes one; never estimate it from turnout. Saving manual results pauses automatic ingestion for that race. A later official correction can reduce totals; the update is retained and flagged for editorial review.

To enter a call, select the winner, enter the organization making the call, link its HTTPS source and supply the source's time in ISO 8601 with an explicit time zone, for example `2026-11-04T02:42:00Z`. The public display converts it to Eastern time. **Retract call** removes a mistaken call. **Clear review flag** acknowledges a reviewed correction. **Resume automatic feed** releases a manual override once its source is ready.

Use **Ballot review** to confirm or remove nominees. This flag controls public ballot lists, not the FEC's historical filings. Weekly candidate imports preserve reviewed names and party affiliations. Repeat nominee CSV imports only after incorporating editorial changes into that file.

## Runoffs and ranked-choice counts

Georgia's potential runoff is December 1; Louisiana House runoffs are December 12. Do not mark a general race called merely because someone leads first-choice totals. Add a runoff race with the existing `raceId` helper and `-RO` suffix when the official ballot is published, with its own candidates and date. Update source mappings and verify it in staging. The editor should record the eventual seat winner on the original general race as well; the balance/map currently use general-seat calls. Maine and Alaska final RCV rounds require a separately reviewed adapter or manual final totals, with a source explicitly identifying the round.

## Worker and job recovery

The worker checks its schedule every five seconds. Market quotes target a refresh every minute before Election Day and every 15 seconds in live mode; results every minute in live mode; recent FEC spending and upstream crawls hourly; attribution and polls daily; candidate/committee bulk, enrichment and report deadlines weekly. Backups run nightly at 03:00 UTC and also on initial startup if none exists. Jobs use PostgreSQL advisory locks; money imports/crawls/attribution share a lock so their writes cannot overlap. Errors back off and preserve prior public data. Job runs and messages are visible in admin.

The admin **Request refresh** control asks the worker to run that job on its next tick. Requests are coalesced flags, not a queue. A request made while a job runs remains pending. To run a job from the host:

```sh
docker compose --env-file .env.production -f docker/compose.yml run --rm worker node dist/worker/index.js markets
```

Replace `markets` with `polls`, `results`, `efile`, `upstream`, `attribution`, `bulk`, `enrich`, `reporting`, or `backup`. A second invocation cannot overlap the same job or another money job. If a worker dies during an import, its lock is released; the upstream cursor resumes and atomic snapshot imports retain their previous published data. A stale unfinished JobRun is an audit record, not a held lock.

## Health and alerts

`GET /api/health` returns 503 when the database is unreachable, the worker heartbeat is over three minutes old, or a job's last success is older than three times its current interval. Pre mode excludes results from the deadline check. A new worker has a grace window of three intervals for jobs never run. A budget-limited upstream crawl that saves its checkpoint is a successful partial pass.

Point the existing Prometheus/Alertmanager HTTP probe at this URL with caching bypassed. Alert on non-200 and transport failure. In staging, stop the worker; within three minutes the heartbeat check must be red. Restart and verify recovery. A current heartbeat alone cannot conceal overdue jobs.

## Back up and restore

The worker runs PostgreSQL 17 `pg_dump -Fc` into its `/backups` volume and rotates completed backups older than 14 days (minimum seven days). Failed `.part` files are not treated as backups. Backups on the same host are not disaster recovery: copy the backup volume to the operator's existing off-host backup system and test it regularly.

Request `backup`, confirm its successful JobRun and nonzero dump, then restore a **copy into a new database** first:

```sh
docker compose --env-file .env.production -f docker/compose.yml exec db createdb -U midterms midterms_restore_check
docker compose --env-file .env.production -f docker/compose.yml run --rm -e RESTORE_DATABASE_URL worker sh -c 'pg_restore --no-owner --no-acl --exit-on-error --dbname="$RESTORE_DATABASE_URL" /backups/SELECTED.dump'
```

Export `RESTORE_DATABASE_URL` in the host shell for this one restore command, naming the new database; `-e` passes it to the container without printing it. Replace `SELECTED.dump` with the actual completed backup file. Check race/candidate/support counts, calls and latest job timestamps. For an actual production recovery, stop web/worker, retain the old database for rollback, restore into a new database and change the configured database name only after validation. Do not run `db:reset`, `prisma migrate reset`, or drop the current database.

## Rotate the admin password

Change `ADMIN_PASSWORD` in the private environment file to a new random value of at least 24 characters. Recreate web:

```sh
docker compose --env-file .env.production -f docker/compose.yml up -d --force-recreate web
```

Every old session immediately fails because its HMAC key derives from the old password. Confirm that an old cookie returns 401 at `/api/admin/session`, then sign in with the new password. The worker does not authenticate visitors, but recreate it too when updating its environment as part of a full deployment.

## Local staging and replay

The staging worker uses `REPLAY_MODE=true`, which requires a `_replay` database and disables external imports while keeping heartbeat, results, attribution and real backups active. This mode is never set in production. The staging Compose project publishes only loopback ports: web `3001`, PostgreSQL `55432`. It uses its own named volumes and `midterms_replay` database. Start with the existing local admin password from `.env`:

```sh
docker compose --env-file .env -f docker/compose.staging.yml up -d db
docker compose --env-file .env -f docker/compose.staging.yml run --rm web node node_modules/prisma/build/index.js migrate deploy
docker compose --env-file .env -f docker/compose.staging.yml run --rm web node dist/scripts/seed-races.js
docker compose --env-file .env -f docker/compose.staging.yml --profile worker up -d web worker
DATABASE_URL=postgres://midterms:staging-local-only@127.0.0.1:55432/midterms_replay pnpm exec tsx scripts/replay.ts fixtures/results/georgia-june --speed 50
```

Open `http://127.0.0.1:3001/race/S-GA` and the home map. The replay writes only to a database whose name ends `_replay`, labels its race and displays a staging banner. It replays recorded final primary snapshots, with no invented intermediate counts. Review the live API, enter a manual correction and a sourced call, check the map and balance without reloading, retract the test call, then restore the recorded snapshot. Never point the normal site at this database.

## Load test

Install k6 from its official distribution or use `grafana/k6`. The script's default is 2,000 users polling every 15 seconds for 90 seconds, with their first polls spread across one interval. Set `BURST=true` to also measure simultaneous connections and a fully synchronized polling burst. Keep the two results separate. Always use a staging hostname for a public load test and tell the operator before placing that traffic on a live deployment.

```sh
k6 run -e BASE_URL=https://staging.example.org tests/load/live.js
k6 run -e BASE_URL=http://127.0.0.1:3001 -e ORIGIN=true tests/load/live.js
```

Record p95 response time, failure rate, `CF-Cache-Status` hit ratio and requests observed at the origin. CDN testing requires an actual configured Cloudflare hostname; local results cannot prove edge caching. Public API responses have small server-side snapshot caches to coalesce concurrent origin requests. Use the origin run to measure that real deployment, including database and connection limits.
