# Long-term EGX market-data source candidate review — 2026-12-29

## Decision

No free source reviewed in this pass is approved as a continuous, full-universe, historical OHLCV feed for EGX Intelligence.

**EGID remains the preferred party to approach** because it is fully owned by EGX and describes itself as the authorized EGX market-data distribution route. Its public product page advertises historical prices, EOD reports, delayed feeds, and listed-company information. This makes EGID the strongest institutional continuity candidate found, but not a free or licensed feed for this project by default.

No credentials were supplied, no API token was requested, no authenticated endpoint was called, and no data was ingested.

## Candidate findings

### 1. EGID — preferred institutional route, rights and access unresolved

Public sources:
- https://egidegypt.com/market-data.html
- https://egidegypt.com/
- https://egidegypt.com/contact-us.html
- https://ticker.egidegypt.com/index.html
- https://indx.egidegypt.com/index.html

EGID describes itself as a fully EGX-owned subsidiary and authorized market-data distributor. Its market-data page lists Level 1/Level 2 services, historical prices, delayed data, EOD reports, corporate actions, listed-company information and market indicators.

Two public Swagger surfaces were discovered during review. The indexed `ticker.egidegypt.com` Swagger UI lists a `DelayedFeed` group (including `getSymbolGraphData`, `getIndexHistory`, `getSymbolTrades`) and a `Feed` group (including `GetSymbolHistory`, `GetSymbolHistories`, `GetSymbolsChartByDateRange`, `GetAllSymbolsChartByDateRange`, `GetSymbolTrades`, `GetMarketDepth` and `GetIndexHistory`). The existing registry also records a separate `indx.egidegypt.com` Swagger surface. These names indicate a potentially relevant delayed/historical chart interface, but do not establish OHLCV fields, history depth, completeness, access entitlements or rights. The Swagger page was not independently retrieved as a readable specification in this review.

**Critical boundary:** public API documentation is not an access grant. No endpoint, token route or feed should be called until EGID confirms in writing:
1. Whether a complimentary/non-commercial developer or research licence exists.
2. Whether automated non-display research and derived indicator calculations are permitted.
3. Whether daily OHLCV history is available for all active and delisted securities, with exact start dates and corporate-action treatment.
4. Whether local retention, backup, replay, derived features and model research are permitted.
5. Whether derived outputs may appear in the platform and what user/display limits apply.
6. Update schedule, corrections policy, service continuity, API limits, support and termination/export rights.
7. Whether any fees apply now or later.

Contact published by EGID: marketdata@egidegypt.com and commercial@egidegypt.com. No message was sent by this review.

### 2. EGX0 — excluded from automation

Public CSV downloads include OHLCV history, but the published terms updated 2026-12-19 explicitly restrict use to personal purposes and prohibit automated scraping and republication of data files. This is a direct conflict with automated platform ingestion. It is not an approved backup feed.

Terms: https://www.egx0.com/terms
Data page: https://www.egx0.com/data

### 3. essamanalyst/egx-data — not an independent provider

Repository: https://github.com/essamanalyst/egx-data

The README and application source describe a browser app using Yahoo Finance data through corsproxy.io. The project is a client wrapper, not an exchange data source. A public repository licence for application code does not grant rights to Yahoo Finance data, and a CORS proxy does not establish source permission, provenance, service-level continuity or full EGX coverage. The README claims 35+ companies and up to ten years, but those claims were not independently measured. Reject as a foundation for the platform's canonical archive.

### 4. EGX.news — capable product, paid and excluded

The provider advertises historic daily adjusted series and 1-minute intraday CSV, with paid per-stock/per-day products and automated S3 delivery. It may be a technically relevant commercial option, but it violates the current free-sources-first/no-paid-subscription constraint. No purchase, API key, subscription or integration is authorized.

https://www.egx.news/en/our-data

### 5. Apify EGX Stock Data actor — paid extraction product, excluded

The actor listing claims 230+ EGX securities and historical OHLCV, with pricing starting at USD 15 per 1,000 results. Upstream source provenance, rights, continuity and complete coverage were not independently established. A hosted actor and its output do not create upstream market-data rights. Excluded under the current policy.

https://apify.com/mansalabs/egx-stock-data

### 6. ICE and DirectFN

Both advertise professional market-data distribution and historical/EOD coverage for EGX. They remain commercial vendor candidates only; no free licence or project entitlement has been verified. They are not part of the current free-source implementation path.

- https://developer.ice.com/fixed-income-data-services/catalog/egyptian-exchange-egx
- https://directfn.com.eg/data_feed.aspx

## Sustainable architecture

The preferred architecture is not a brittle single-site scraper. It is:
- EGID or another rights-approved primary market-data contract as the canonical price source.
- Official EGX, FRA, MCDR and issuer documents as primary corporate-event and fundamentals evidence, with per-document provenance and rights checks.
- An immutable local archive only for data the applicable licence permits us to retain.
- A secondary price source only when its own licence permits comparison and storage.
- Per-bar source lineage, correction history, instrument identity, raw/adjusted basis and explicit source-specific admission gates.
- No automatic source failover across incompatible price bases or unapproved licences.

## Current status and next gate

- No new provider is production-approved.
- No free, continuous, full-market, rights-cleared historical OHLCV source has been established.
- EGID is the next best route to resolve through a written rights and technical inquiry, not by probing undocumented or authenticated endpoints.
- Until rights and coverage are confirmed, the technical engine remains limited to synthetic fixtures or separately approved datasets; CI success does not demonstrate a real historical market-data audit.

This review does not change source-rights flags, ingest data, enable paid services, alter the technical engine, merge any PR, or deploy the site.


## Additional candidate review (2026-12-29)

A follow-up review examined EGXAPI, EGXPY/tvDatafeed, Neuro Systems (formerly EGXLytics), and SikaFinance. Full details are recorded in [EGXAPI_EGXPY_EGXLytics_SIKA_SOURCE_REVIEW_2026-12-29.md](./EGXAPI_EGXPY_EGXLytics_SIKA_SOURCE_REVIEW_2026-12-29.md).

- **EGXAPI:** marketing claims free full-history data, but its legal page explicitly labels the Terms of Service a design draft with placeholder body copy. The product also labels itself developer preview and live order routing pilot. No account, key, API call or ingestion is authorized; reject pending verified operator, final legal terms, upstream authority and written data rights.
- **EGXPY:** the public Python wrapper installs tvDatafeed. MIT licensing of the wrapper does not license TradingView data or establish upstream access, retention or redistribution rights. Experimental code reference only.
- **Neuro Systems / EGXLytics:** current terms state that data is aggregated from third parties, disclaim completeness/continuity and prohibit automated scraping/systematic extraction and redistribution of platform data. Not a primary data source or collection route.
- **SikaFinance:** the inspected download page is specifically for the EGX 30 index, describes OHLCV-like CSV fields and limits each download to one month. It does not establish all-stock coverage or automated collection/storage rights. Manual index cross-check only, pending rights clarification.

These findings do not change the decision: no free source is currently approved for continuous full-market OHLCV ingestion. EGID remains the preferred institutional inquiry, not an approved source.
