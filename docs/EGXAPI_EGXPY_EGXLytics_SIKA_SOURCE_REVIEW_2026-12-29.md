# Additional EGX data-source review — 2026-12-29

## Decision

This review adds four candidates to the source registry. None qualifies as a production-approved, free, continuous, full-universe daily OHLCV feed with verified storage and derived-display rights.

## 1. EGXAPI — reject pending legal and operator verification

Public claims:
- https://egxapi.com/
- https://egxapi.com/pricing/
- https://egxapi.com/docs/
- https://egxapi.com/legal/

The marketing and pricing pages claim free real-time market data, full historical bars, all EGX listings, a 3,000 requests/minute limit and a 99.9% uptime target. The docs quickstart demonstrates account and paper-order requests. However:
- The product labels itself a developer preview; live order routing is described as pilot.
- The legal page explicitly labels the Terms of Service a design draft and says the body text is placeholder copy to be replaced by counsel.
- The API licence, DPA, privacy and other legal document shells therefore do not establish an enforceable data-use grant.
- No independently verified operator identity, upstream data provider/distribution chain, historical OHLCV response schema, symbol coverage matrix, archive depth, corrections policy or service history was established.

**Disposition:** Do not create an account, request a key, call the API, ingest data, or rely on the free/forever claims for platform continuity. Reconsider only after verified operator identity, final legal terms, upstream market-data authority, written research/retention/derived-display rights and measured sample coverage are provided.

## 2. EGXPY / tvDatafeed — code is not a data licence

Repository: https://github.com/mmabas77/egxpy

The public repository describes a Streamlit EGX historical-data downloader and claims intraday/daily/weekly/monthly downloads. Its requirements and setup metadata install `tvDatafeed` from a third-party Git repository. The README describes a programmatic API as a future plan, not an existing supported API.

The MIT licence applies to the wrapper code. It does not grant rights to TradingView's upstream market data, nor prove full EGX coverage, historical completeness, permitted retention, automated reuse or redistribution.

**Disposition:** Experimental code reference only. Do not treat it as an independent provider, canonical archive or production feed.

## 3. Neuro Systems (formerly EGXLytics) — analytics platform, not primary data source

Public pages:
- https://egxlytics.com/docs
- https://egxlytics.com/about
- https://egxlytics.com/termsofservice

The current docs page links to a separate EGXPY documentation site, which was not independently retrievable in this review. The platform's Terms of Service (last updated 2026-04-26) state that it aggregates data from third-party sources and disclaim completeness, accuracy and uninterrupted availability. They prohibit redistribution of Platform Data outside the organization and automated aggregation, scraping or systematic extraction.

**Disposition:** Not an independent market-data source. Do not scrape its platform or redistribute its outputs. Its current terms make it unsuitable as a collection route for EGX Intelligence.

## 4. SikaFinance — narrow EGX 30 index CSV, not full-market stock history

Observed page: https://www.sikafinance.com/marches/download/EGXIDX.eg

The page title is “EGX 30 EGYPT” and says CSV fields include code, date, open, high, low, close and share volume. It limits each download to one month and presents a login/create-account flow. Sika's about page describes the service as focused on the eight UEMOA markets, not as an EGX-wide primary data distributor.

The page is useful as a possible manual cross-check for the EGX 30 index only. No permission for automated collection, long-term storage, research reuse or redistribution was established. It does not demonstrate a complete per-stock EGX OHLCV feed.

**Disposition:** Manual index-only reference candidate; no automation or ingestion.

## What remains viable

- **EGID:** strongest institutional path, but requires a written no-cost research/developer arrangement and explicit rights. No API endpoint was called.
- **Official EGX/FRA/MCDR/issuer sources:** continue as primary event, corporate-action and issuer-fundamentals evidence, not assumed OHLCV replacements.
- **DataCedar:** bounded free history may support carefully limited diagnostics under its terms, not a full archive or platform feed.
- **EGXAPI, EGXPY, EGXLytics and SikaFinance:** not approved for production ingestion for the reasons above.

## Acceptance gate (unchanged)

A source is not admitted until all of the following are evidenced:
1. Verified legal operator and upstream data authority.
2. Final terms/licence permitting automated access for the intended purpose.
3. Explicit local retention, backup and historical replay rights.
4. Explicit internal quantitative research and derived-feature/model rights.
5. Explicit rights for any displayed derived analytics; raw redistribution remains separately gated.
6. Measured symbol-by-symbol coverage, history depth, OHLCV schema, adjustments and corporate-action treatment.
7. Reproducible freshness, correction, outage and continuity checks.

No credentials, endpoints, scraping, ingestion, paid services, rights flags, merges or deployments were changed by this review.


## 5. Official EGX publications — a useful partial route, not a full OHLCV replacement

Public evidence:
- Market Watch: https://beta.egx.com.eg/en/market?annTab=members
- Index since inception: https://beta.egx.com.eg/en/market/indices/since-inception?index=EGX30_TR
- Official monthly report: https://beta.egx.com.eg/api/periodicals/reports/56142/file/en
- Capital Market Law 95/1992, Article 102: https://eg.andersen.com/wp-content/uploads/2025/07/Capital-Market-Law-No.-95-of-1992.pdf#page=115

The current EGX Market Watch page exposes a useful live snapshot (Reuters code, name, ISIN, last price, percentage change, volume, traded value and trade count). Official index history pages provide daily OHLC-like history for indices. Monthly EGX Information Center reports include index summaries and selected-stock aggregates, including close, high/low, traded value and volume.

Article 102 of Capital Market Law 95/1992 describes a daily price bulletin prepared by the Exchange, including sequential execution prices, closing prices, bid/ask prices, security types and comparisons with previous closes. This is a promising official historical evidence route. However, this review did not locate a complete public downloadable archive of those daily bulletins, establish daily per-stock OHLCV fields, or verify automated access, retention and reuse rights.

**Disposition:** Keep official EGX pages and reports as primary market/event context and cross-check material. Treat index history and monthly reports as supplementary only. The next institutional question to EGX/EGID should explicitly ask for the historical daily price-bulletin archive, per-security fields, retention, research and derived-display permissions. No endpoint was probed and no message was sent.
