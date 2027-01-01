# Private personal EGX price-data workflow

**Decision date:** 2027-01-01  
**Owner:** one private user — the project owner  
**Operating requirement:** unattended automatic refresh. The owner must not download, upload, or import a file during the normal daily workflow.

## Product behaviour

After each actual EGX trading session and the relevant source publication window, the platform must refresh the latest available prices and related market information automatically. When the owner opens the platform, it must show:
- latest successfully admitted session and timestamp;
- current/stale status for every source and dataset;
- per-instrument coverage and missing-data exceptions;
- whether the refresh was complete, partial, blocked or failed;
- source attribution and adjustment basis;
- the last successful run and next scheduled attempt.

Never present a prior-session close as today's price. Never turn missing observations into zero or infer a no-trade session without independent evidence.

A manual CSV import may remain as an exceptional recovery/research path only. It is not the daily operating workflow.

## Personal-use scope

The platform is for the owner's private research only. No commercial redistribution licence, customer access, public data API, public price display or third-party downloads are required.

Assess the exact private uses needed from each source: automated retrieval, retention in private storage, machine processing and display to the authenticated owner. A source's express ban on automated access still applies; personal use does not turn a prohibited scraper into an allowed API. Do not bypass authentication, rate limits, technical controls or published access restrictions.

## Source assessment

### EGX official site
Use as the authoritative reference for listed instruments, market notices, disclosures and official market information. The current project registry has not verified an approved automated retrieval method or personal retention terms. Do not build a scraper against the public web pages. Continue seeking an official machine-readable access route or published terms.

### EGID
EGID identifies itself as the EGX-owned authorized data provider and describes live, delayed, historical and EOD services. A broader Feed API v1 Swagger UI is indexed at https://ticker.egidegypt.com/index.html, with market-watch, symbol-history, chart/date-range, trades and delayed-feed routes. It also lists POST /api/Settings/GetToken and request schemas. The advertised OpenAPI JSON and full schemas could not be retrieved in this review, so authentication, entitlement, request/response contracts, rate limits, OHLCV meaning and complete EGX coverage remain unverified. Route names are leads, not proof of a free feed or permission. No free personal-use entitlement for automated private retrieval, retention and processing has been established. See docs/EGID_TICKER_FEED_API_RESEARCH_2027-01-01.md.

Official pages:
- https://www.egidegypt.com/
- https://egidegypt.com/market-data.html
- https://ticker.egidegypt.com/index.html
- https://indx.egidegypt.com/index.html

### EGX0
EGX0 provides personal-use CSV exports, but its published terms prohibit automated scraping/programmatic extraction. It is excluded from unattended collection. Its manual CSV remains an exceptional user-controlled recovery path only.

### DataCedar
DataCedar publishes a REST API and a free Explorer tier with one year of daily history, seven days of minute history, a documented batch bars endpoint for up to three symbols per request and one request per second. However, the EGX landing page still describes one call per symbol, so batch applicability to EGX is unresolved. Its EGX directory lists 261 symbols, but daily availability varies by symbol and directory presence does not guarantee same-session coverage. The Terms permit reasonable bounded internal research queries and derived analytics, but prohibit systematically acquiring, mirroring or maintaining a substitute for a substantial portion of the archive and do not grant bulk/offline/database-replication rights without a separate written order. A scheduled all-EGX daily mirror is therefore not admitted. A genuinely bounded research query may be evaluated separately and cannot be converted into a recurring whole-market collector. See `docs/DATACEDAR_EGX_EOD_REASSESSMENT_2027-01-01.md`.

References:
- https://datacedar.com/markets/egx
- https://datacedar.com/docs
- https://datacedar.com/pricing
- https://datacedar.com/terms

### borsa open-source aggregator
The MIT-licensed borsa project is useful software for normalizing provider responses and falling back between providers. It is not an independent data source or market-data licence. Its documented providers are Alpha Vantage, Finnhub and optional Yahoo/yfinance. The project's own README says Yahoo is disabled by default and that provider terms remain the operator's responsibility. Do not integrate borsa as if its software licence granted rights to upstream prices.

References:
- https://github.com/7ashraf/borsa
- https://github.com/7ashraf/borsa/blob/main/DISCLAIMER.md

### Alpha Vantage and Finnhub
These services are not currently proven as a full-universe EGX feed. Alpha Vantage documents global-equity daily history and symbol search, but its free limit is 25 requests/day; support for a specific EGX ticker and complete EGX coverage must be tested before considering it. Finnhub's free plan is labelled personal use, but its documented real-time quote endpoint is for US stocks and international real-time quotes are enterprise-only; its free fundamental coverage is US. Do not assume Finnhub supplies Egyptian EOD bars.

References:
- https://www.alphavantage.co/documentation/
- https://www.alphavantage.co/support/
- https://finnhub.io/docs/api
- https://www.finnhub.io/pricing

## Private platform and hosting requirement

The repository is currently public and the existing front end is deployed through GitHub Pages. That is not an owner-private application by default. Do not write private price archives, private research results, or credentials into public repository files, GitHub Pages assets, public workflow logs or public workflow artifacts.

The target architecture must provide:
- owner-only authentication at the application edge;
- server-side secrets for any provider credentials;
- private durable storage for raw responses, normalized observations, update history and derived research;
- no raw market payloads or credentials in logs;
- scheduled server-side jobs independent of the owner's browser;
- auditable backups, idempotent ingestion and recovery after missed runs.

A candidate no-cost architecture to validate is Cloudflare Workers (scheduled backend and authenticated API), Cloudflare Access (owner-only gate), and D1 (private SQL store), with static assets hosted alongside the Worker. Cloudflare documents a free Access plan for up to 50 users, Workers Free at 100,000 requests/day, and D1 Free at 5 GB with 100,000 row writes/day and 5 million row reads/day. These limits appear ample for a single-user daily workflow at small scale, but Cron CPU, per-invocation subrequests, storage growth, data residency, account configuration and actual privacy controls must be tested before choosing it. This is a candidate, not a deployed or approved service.

References:
- https://www.cloudflare.com/id-id/products/access/
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/d1/platform/pricing/

## Target unattended pipeline

1. Determine the EGX session calendar and confirm whether a real trading session has closed.
2. Start the refresh after the source's EOD publication window, using bounded retries and source-specific rate limits.
3. Call only source adapters whose personal collection, retention and processing scope has been independently reviewed and enabled.
4. Preserve raw response bytes, SHA-256, source ID, request ID, retrieval timestamp, source as-of date, session date and schema version in private storage.
5. Normalize canonical instrument identity, currency, timezone, OHLCV, volume and adjustment basis.
6. Reconcile the response against a point-in-time EGX universe. Distinguish valid bar, evidenced no-trade/halt, not-yet-listed, delisted, suspended, provider-missing, unresolved identity and invalid bar.
7. Compare overlapping sources. Quarantine unexplained conflicts; never average or silently overwrite.
8. Run the independent market-data admission gate. Adapter success alone is not admission.
9. Update analysis engines only from admitted data.
10. Refresh the private dashboard and update ledger. Show stale/partial/failed states explicitly.
11. Retry recoverable source failures and reconcile late corrections without deleting prior observations.

## Acceptance criteria

The workflow is operational only when:
- it runs unattended after every actual EGX trading session;
- every expected instrument has a valid same-session bar or independently evidenced non-trading state;
- identity and universe coverage are complete and point-in-time;
- no duplicate or invalid bars are admitted;
- missing rows are never silently zero-filled;
- source, retrieval and session timestamps are visible;
- raw/adjusted price bases are never mixed;
- private storage and owner-only access are verified end-to-end;
- the owner performs no daily manual download/upload/import;
- missed, partial and failed runs are visible and recoverable.

## Current status

**Not yet operational.** No production price adapter is connected, no live batch has passed data admission, and the current public GitHub Pages deployment is not verified as private. The hosting and provider-access gates must be solved before real private price data is collected or displayed. This document records the operating target; it does not create provider credentials, change source permissions, deploy infrastructure, or merge to main.


## EOD-only operating decision — 2027-01-01

The owner has explicitly confirmed that live/intraday quotes are unnecessary. Collect only daily end-of-session records after the EGX closes and the source publishes its daily batch. Do not build streaming ingestion, order-book capture, tick/trade capture or minute-bar refresh for the daily price requirement.

The minimum full-bar record is session date, instrument ID, open, high, low, close and volume, plus currency, raw/adjusted basis, source as-of timestamp, retrieval timestamp and provenance. Close-only data must be labelled as such and must not be passed off as OHLCV.

Priority is now: (1) EGID official EOD Daily Report / historical daily prices and a permitted machine-readable delivery path; (2) official EGX EOD files or reports with published automated-use terms; (3) bounded secondary validation where source terms permit it. EGID's public EOD product listing does not by itself prove free API access or permission for unattended private retention and processing. DataCedar's daily bars are symbol-specific and its terms prohibit bulk archive replication; EGX0 CSV is manual-only because automated extraction is prohibited. ICE documents EGX daily EOD/history, but it is a commercial route and excluded under the current no-purchase boundary.

Schedule the collector only after the actual session close and the provider's EOD publication window. Retry late publication safely; never substitute a previous session's close for today's bar or treat missing rows as zero/no-trade.


## Additional EOD leads — 2027-01-01

- EGX.news advertises a Historic Daily (EOD) CSV for 276 EGX stocks, described as adjusted full IPO-to-present history at USD 1 per stock. It is a paid route and therefore excluded under the current no-purchase rule; its public page is useful only as evidence that a packaged all-market EOD dataset is commercially available. It does not establish a free feed or our rights to store/process it.
- FoudaLens states that SIA House has an EGID market-data agreement and publishes daily market summaries. This is not evidence of a public raw OHLCV endpoint or free API entitlement.
- EGX0's methodology says its closing prices are received from an unnamed commercial provider after the session. That supports the operational timing model but does not change EGX0's prohibition on automated extraction or reveal an alternative upstream access route.

References: https://www.egx.news/en/our-data ; https://foudalens.com/en/reports ; https://www.egx0.com/methodology
