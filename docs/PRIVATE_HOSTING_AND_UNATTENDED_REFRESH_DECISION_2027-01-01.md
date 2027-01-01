# Private hosting and unattended refresh architecture decision

**Date:** 2027-01-01  
**Status:** proposed technical direction; not deployed  
**Owner:** single private user  
**Cost constraint:** no paid subscriptions or infrastructure purchases without explicit approval

## Problem found in the current repository

The GitHub repository is public and the current deployment workflow publishes a GitHub Pages site from the main branch. GitHub Actions currently runs an audit-only daily session ledger; it does not fetch prices or persist a private market-data database.

This means the current deployment cannot simply be extended to write the owner's private price archive into repository JSON, Pages assets, public Actions artifacts, or logs. Doing so would expose personal research data and possibly provider credentials. Keep all private market data out of this public path.

## Proposed no-cost candidate

Evaluate a single Cloudflare Worker application with:
- Workers Static Assets for the existing front-end build;
- Cloudflare Access in front of the Worker for owner-only authentication;
- Worker API routes for the private dashboard and server-side provider adapters;
- D1 for normalized observations, source/session status, instrument identity, corporate actions and append-only run history;
- Cron Triggers for the unattended post-session workflow;
- encrypted Worker secrets for provider credentials;
- no raw price payloads or secrets in logs.

This is a candidate architecture only. No Cloudflare account, domain, credentials, database, deployment or paid service has been created or changed.

## Official free-tier constraints checked 2027-01-01

Cloudflare's published documentation currently states:

| Component | Free allowance / constraint | Engineering consequence |
|---|---|---|
| Access | Free plan supports up to 50 users | Sufficient for one owner; configure a strict allowlist identity policy |
| Workers | 100,000 requests/day | Ample for a single-user dashboard at expected low traffic |
| Worker CPU | 10 ms per HTTP request and 10 ms per Cron invocation on Free | Keep scheduled handler lightweight; dispatch bounded work units and avoid heavy parsing in one invocation |
| Worker subrequests | 50 per invocation | Do not fetch hundreds of symbols in one Cron invocation; chunk work across separate invocations |
| Cron Triggers | 5 per account on Free | Keep schedules compact; use one coordinator and a small number of bounded workers or continuation jobs |
| Cron wall time | 15 minutes | A job must checkpoint progress and resume safely |
| D1 storage | 5 GB total on Free | Track growth and retention; never assume unlimited historical storage |
| D1 writes | 100,000 rows/day | Likely enough for a single daily OHLCV row per listed instrument, subject to other writes |
| D1 reads | 5 million rows/day | Likely enough for a single-user research dashboard with indexed queries |

Official documentation:
- Access pricing: https://www.cloudflare.com/id-id/products/access/
- Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Cron Triggers: https://developers.cloudflare.com/workers/configuration/cron-triggers/
- D1 pricing: https://developers.cloudflare.com/d1/platform/pricing/

These are product quotas, not an uptime guarantee. Free-tier execution may be throttled or stop accepting work after a quota is reached. Cron runs are UTC-based and must be translated against the Africa/Cairo session calendar. Every job must be idempotent and resumable.

## Privacy boundary

Before any private data is written:
1. Place Access in front of every dashboard and API route, including preview/staging routes.
2. Allow only the owner's verified identity; deny by default.
3. Keep API keys in Worker secrets, never in front-end JavaScript, GitHub, D1 plaintext config, logs or chat.
4. Ensure no unauthenticated route returns price records, company research, portfolio data or run history.
5. Ensure provider responses and raw payloads are not emitted into request logs or public artifacts.
6. Test unauthenticated, wrong-identity, expired-session and direct-API access.
7. Confirm D1 data is private to the Worker binding and no public export or object URL exists.
8. Keep backups private and verify restore before production use.

A public GitHub source repository may still hold source code and synthetic tests, but never personal market data, secrets, private watchlists or derived research outputs. Repository visibility must not be confused with application data privacy.

## Scheduled ingestion design

A single lightweight coordinator should:
- validate the actual EGX session and publication window;
- create an immutable refresh-run record;
- enqueue or schedule bounded source/instrument chunks;
- enforce per-provider rate limits and retry-after values;
- checkpoint each chunk before continuing;
- stop cleanly on source-level denial, schema change, stale response or quota exhaustion;
- call the independent market-data admission gate before any row becomes research-eligible;
- update a latest-status view only from admitted observations.

The coordinator must never mark a session complete based only on adapter success. Full coverage requires a point-in-time universe denominator and an explicit classification for every expected instrument.

Because Workers Free has a 50-subrequest limit per invocation and 10 ms CPU budget, one job must not attempt to download and normalize the entire EGX universe synchronously. Use small resumable chunks, a bounded number of triggers, or another free-tier-compatible orchestration design. Benchmark this before selecting the final implementation.

## Provider feasibility is a separate gate

Cloudflare can provide private hosting and scheduling; it does not solve the absence of an admissible full-universe EGX data source.

Current findings:
- EGX0 is excluded from automated retrieval by its published terms.
- DataCedar's free plan has a small request batch/rate limit and cannot be used to replicate a bulk archive under its published terms.
- Finnhub's free market-data scope is US-focused; international real-time data is enterprise-only.
- Alpha Vantage advertises global equity time series, but the free plan's 25 requests/day is insufficient for a full-universe daily refresh at one request per ticker, and EGX symbol coverage is unverified.
- EGID is the strongest official route. A broader public Feed API v1 Swagger UI at ticker.egidegypt.com lists market-watch, symbol-history, chart/date-range and delayed-feed routes, but its OpenAPI schema, authentication/entitlement, OHLCV response contract and full-universe coverage remain unverified. No free personal-use automated collection/storage/processing entitlement has been established; see docs/EGID_TICKER_FEED_API_RESEARCH_2027-01-01.md.
- borsa is aggregation software, not an independent upstream feed or licence.

No provider should be connected until its exact personal automated collection, storage and processing scope is verified and its EGX coverage is measured.

## Implementation sequence

1. Keep the current Pages publication boundary unchanged; do not add private data to it.
2. Build a Cloudflare Worker/D1/Access proof of concept using synthetic data only.
3. Test Access denial and owner-only dashboard/API access.
4. Test scheduled invocation, UTC/Cairo session mapping, chunk continuation, idempotency, retry and D1 persistence using synthetic fixtures.
5. Port only the existing validated market-data admission contracts; do not fork or weaken the source-rights gate.
6. Perform provider coverage and source-scope research independently.
7. Connect a provider only after its personal-use scope is evidenced and a bounded live sample is independently admitted.
8. Run a full-session shadow test before allowing the private UI to consume live data.

## Acceptance

This architecture is acceptable only when:
- owner-only access is verified at the edge and application API;
- no private records or credentials are exposed through the public GitHub repository or Pages;
- scheduled work completes and resumes safely within free quotas;
- the D1 ledger preserves raw provenance, corrections and append-only run history;
- provider-level data rights and actual EGX coverage are independently established;
- the UI clearly shows last successful session, freshness, coverage and failures;
- no paid plan is activated and no billing commitment is made.

## Repository/build reality check — 2027-01-01

A recursive inspection of the current PR head found no Worker entrypoint, no `wrangler.toml` / `wrangler.jsonc`, and no root `package.json`. The current PR changes documentation plus the Pages publication-audit script; it does not implement a Worker application. Cloudflare's GitHub integration nevertheless starts a Workers build for the repository. The latest observed build for commit `6cabb5c894dd4488ba787a395dc22ee5a2a52ef7` was still in progress at the time of this check; the Cloudflare dashboard build detail is not readable through the available authenticated GitHub/web context, so the exact failure cause from the earlier build cannot be asserted.

**Safety decision:** do not add Worker source/configuration to this PR or attempt a preview build until the Cloudflare Git integration's preview/deployment behavior and build command are understood. A successful build could create a preview deployment; this project has not authorized a new deployment. The current PR is documentation-only and is not a Worker proof of concept.

The GitHub Actions validation run on the preceding commit passed, but its independent historical-data job correctly skipped legacy data checkout and downstream historical tests because the source-rights gate was not approved. That is a successful fail-closed decision, not evidence that the full historical research suite ran.

Cloudflare's own pull-request bot comment subsequently confirmed that this repository's Git integration **builds and deploys previews for pull requests**. For commit `13c7dc5881bdc921661875f54fc86a1c15e404af`, Cloudflare reported **Failed / Not deployed** and an empty preview URL. This is stronger evidence than the earlier generic assumption: successful builds can create preview deployments, so do not trigger or repair a successful Worker build from this PR until preview deployment is explicitly authorized and the privacy boundary is verified. The current build failure is a Cloudflare build-pipeline issue, not proof of an application runtime defect; the dashboard build logs remain inaccessible in this review.

## Current status

**Proposed, not deployed.** This document is a design proposal based on current public Cloudflare documentation. It does not create an account, change hosting, configure Access, create a database, request credentials, enable live data, deploy or merge to main.
