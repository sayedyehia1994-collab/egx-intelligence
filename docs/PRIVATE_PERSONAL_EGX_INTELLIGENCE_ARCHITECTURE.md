# Private personal EGX Intelligence: operating architecture

**Decision date:** 2027-01-01  
**Product owner and sole user:** repository owner  
**Purpose:** private investment research for one person. No sale, customer access, public market-data service, public download, or redistribution.

## Product acceptance rule

The owner must not have to download, upload, or import files as part of the normal daily routine. The target experience is: open the authenticated private platform and see the latest successfully retrieved EGX session, with per-source timestamps, coverage, stale/missing flags, and an explicit failed/partial state when updates did not complete.

A manual CSV workflow may remain as an exceptional recovery/import tool, but it is not the operating solution.

## Personal use changes the scope, not each source's access rules

Do not require a commercial redistribution licence merely because this is a research platform. Assess only the actual private uses required here: automated retrieval, retention for the owner's own use, machine processing, and display inside a private authenticated application.

A source-specific prohibition on automated retrieval still applies. Public webpage visibility, a free API tier, or an API key does not by itself establish permission for every form of automated collection, retention, or processing. Do not scrape a source that prohibits automation, bypass controls, or infer permission from technical accessibility.

Public display and redistribution are out of scope and must stay disabled.

## Critical hosting/privacy constraint

The current architecture decision describes a static GitHub Pages front end with GitHub Actions as the backend. A public Pages site and data committed to a public repository are not a private personal platform. Do not put private price archives, API credentials, or private research outputs into public repository files, Pages assets, public Actions logs, or public artifacts.

Before enabling automatic personal data ingestion, the platform must have a genuinely private data path:
- authenticated access restricted to the owner;
- provider credentials stored only as encrypted runtime secrets;
- private durable storage for raw responses, normalized bars, run history and derived outputs;
- no price payloads, secrets, or sensitive request headers in logs or build artifacts;
- least-privilege scheduled jobs and an auditable update ledger;
- backups and recovery for the private store.

If the current hosting cannot provide those controls without a paid service, do not silently weaken privacy or purchase a service. Keep the UI/data path local to the owner's browser/device or propose a no-cost private deployment design for review.

## Target daily pipeline

1. Determine the EGX session calendar and whether a session has closed; do not invent a session on holidays or weekends.
2. Run source adapters independently after the expected end-of-session publication window, with bounded retries and source-specific rate limits.
3. Retrieve only fields and history the source actually provides and the reviewed personal-use terms permit.
4. Preserve immutable raw bytes, SHA-256, source, retrieval timestamp, source as-of/session date, schema version and request metadata in private storage.
5. Normalize instrument identity, currency, timezone, OHLCV, adjustment basis and corporate actions.
6. Reconcile every instrument against the point-in-time EGX universe; classify valid observation, evidenced no-trade/suspension, not-yet-listed/delisted, provider-missing, identity-unresolved and invalid data separately.
7. Compare overlapping sources. Quarantine unexplained conflicts; never average them or silently overwrite the selected value.
8. Admit only batches passing independent rights, provenance, identity, quality and session-coverage gates.
9. Refresh research engines and private UI only from admitted records.
10. Publish a private run status showing last success, source freshness, session coverage, gaps, quarantine count and next retry.

A successful HTTP request or adapter status is not proof of data admission or full-market coverage.

## Current evidence and blockers

- The EGX official beta site exposes a market summary and market-watch information, but the repository currently has no verified permission record for automated retrieval/storage/processing. Do not scrape it until the relevant access terms or permission are established.
- EGX0 offers personal-use CSV downloads but its published terms prohibit automated scraping/programmatic extraction. It cannot power the unattended daily collector.
- DataCedar advertises an EGX directory/API and a free Explorer tier with a one-year daily-history window and seven days of minute history. Its EGX directory count is not proof of complete price coverage; per-symbol history and freshness vary, and bulk archive replication is outside the reviewed free-use scope. Do not treat it as a full-universe feed.
- EGID describes official market-data products, including EOD and delayed/real-time services. A public Feed API v1 Swagger UI at ticker.egidegypt.com now exposes candidate market-watch, symbol-history, chart/date-range and delayed-feed routes. Its OpenAPI schema, authentication/entitlement, OHLCV response contract, rate limits and full-universe coverage remain unverified; no free personal-use automated retrieval/storage/processing entitlement has been established. See docs/EGID_TICKER_FEED_API_RESEARCH_2027-01-01.md.
- The existing source-refresh orchestrator is fail-closed and has no production provider adapter. It can report blocked/not-configured sources but cannot fetch prices by itself.
- The local CSV importer is a useful recovery path, not an automated source.

## Work sequence

### A. Unblock source acquisition
- Reassess the existing source catalogue specifically for private personal collection/storage/processing, without requiring redistribution rights.
- For each candidate, record exact terms, whether automated API access is allowed, personal retention limits, rate limits, coverage by ticker and date, freshness, corporate-action handling and API-key requirements.
- Prefer official or expressly documented APIs. Exclude sources that prohibit automation.
- Do not create credentials or accept paid trials/subscriptions. If a free key is needed, the owner must create it and place it in the private runtime secret store; never request it in chat or commit it.

### B. Build one adapter at a time
- Add isolated provider adapters only after the personal-use access method is supported by the source's current terms.
- Test with synthetic fixtures first, then a bounded live sample only after the required source access is available.
- Keep retrieval and data admission separate.
- Add coverage and conflict reports before connecting data to analysis engines.

### C. Make the platform genuinely private
- Verify repository visibility, Pages visibility, workflow log/artifact exposure, and whether a private authenticated application/data store exists.
- If the existing public static architecture cannot protect owner-only data, design the private data boundary before any live dataset is written or displayed.
- No public deployment of private price data.

### D. Acceptance before calling it operational
- unattended scheduled refresh on every actual EGX trading session;
- all expected active instruments explicitly classified;
- no silent missing-to-zero conversion;
- source and session timestamps visible;
- stale data visibly flagged;
- immutable provenance and correction history;
- private storage and owner-only access verified;
- no manual daily intervention;
- failed or partial runs are visible and recoverable.

## Current status

**Not yet an automated live feed.** No production provider adapter is currently connected, no live market-data batch has been admitted, and the existing GitHub Pages architecture has not yet been verified as private. This document records the target and blockers; it does not grant source permissions, create credentials, enable ingestion, deploy, or merge anything.
