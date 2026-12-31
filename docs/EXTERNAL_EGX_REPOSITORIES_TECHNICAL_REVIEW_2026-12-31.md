# External EGX repository technical review — 2026-12-31

## Executive decision

Three public repositories were inspected at source-code level. None is admitted as an automated market-data source for EGX Intelligence. The review separates reusable engineering patterns from upstream market-data rights.

| Project | Technical value | Main blocker | Decision |
|---|---|---|---|
| `ahmed-essawy/egx-mcp` | Highest: delayed quotes, primary/backup routing, EOD bars, provenance, staleness checks, corporate-action handling | Its own terms prohibit bulk copying/resale; the author states EGX/EGID have not granted redistribution permission | Do not consume its API or copy its data. Use as architecture reference only |
| `ibrasonic/TradeGlob` | Potential EGX OHLCV retrieval through TradingView, including intraday intervals | TradingView-based unofficial retrieval; no EGX-specific test evidence found; vendored tvDatafeed file states its original license could not be retrieved | Do not deploy or connect. A narrowly scoped isolated technical proof-of-concept is only worth considering after source-rights review |
| `labib2002/investor-egx` | Useful free-first pipeline and symbol-discovery design patterns | Yahoo/TradingView unofficial sources; Investing.com route reported dead (403); intraday claims do not hold for EGX; known identity and error-handling defects | Do not adopt as a provider. Reuse selected design ideas only after correcting defects |

No live provider endpoint was called, no API key/account was created, no data was downloaded, and no code from these repositories was copied into the platform. This was a static source review, not a runtime or coverage test.

## 1. EGX MCP — strongest market-data architecture, not an admissible feed

Repository: https://github.com/ahmed-essawy/egx-mcp
Reviewed main commit: `2d493889ffb87a9620f470e55230825fb4dc2d86`

### What the code actually does
- TradingView scanner is the primary quote source; Mubasher is the configured backup.
- TradingView requests the Egypt scanner endpoint and requests quote fields including ticker, ISIN, open/high/low/close, change, volume, traded value and update timestamps.
- Mubasher adapter uses the public-facing `/api/1/stocks/prices/all?country=eg` and `/api/1/listed-companies?country=eg` routes, plus separate corporate-action and fund routes.
- Snapshot acquisition tries configured providers in order, maps provider tickers to the internal ISIN directory, rejects empty/unmapped responses, and rejects stale quote batches before accepting a provider.
- The end-of-day job stores daily closes and records source attribution; it can compare primary and backup closes and emit discrepancy events.
- The public MCP surface exposes quote lookup, overview, history, corporate actions and company data. README describes about 15-minute delayed quotes, once-daily EOD additions, and no tick data.
- README identifies the EGX direct source as not implemented in the current build; the active quote route is TradingView then Mubasher.
- Its own documentation describes all market data as delayed and unofficial. It also states that EGX/EGID have not granted permission to redistribute the data.

### Rights and operational constraints
- The service Terms (updated 2026-10-28) prohibit bulk copying and resale, and the data page says EGX has not authorized redistribution.
- Published limits are 100 tool calls/account/day, 10/minute and a global 15,000 calls/day. These limits are not a licence for systematic extraction.
- Therefore **do not use the hosted MCP endpoint as a bulk price feed, do not copy its stored database, and do not connect it as a scheduled ingestion adapter**.
- Its code is valuable as an architecture reference for provider failover, timestamp freshness, ISIN mapping, source provenance, daily close capture and cross-provider discrepancy alerts.

## 2. TradeGlob — EGX is named, but this is a TradingView wrapper

Repository: https://github.com/ibrasonic/TradeGlob
Reviewed main commit: `46ed4163fdc3431d7eda3ff8962c84346bbabc0e`

### What the code actually does
- The README documents `get_ohlcv('COMI', 'EGX', 'Daily', ...)` and intraday intervals, and the configuration lists EGX/CASE in its exchange groups.
- The fetcher delegates to a vendored `TvDatafeed` implementation, calling `get_hist(symbol, exchange, interval, n_bars, ...)`; the vendored implementation uses Selenium/Chrome and a TradingView data WebSocket.
- The library supports retry, local cache, optional TradingView login, parallel requests and basic OHLCV validation.
- Default configuration includes 20 retry attempts and a 24-hour cache; requests are bounded by TradingView's documented 5,000-bar limit in the README.

### Risks and missing proof
- The project is not an EGX-specific provider; an EGX example and a config entry do not prove that the current TradingView symbol/exchange mapping resolves all Egyptian instruments.
- The inspected repository tree contains no obvious EGX integration test suite or recorded EGX-wide coverage report. The README's Egypt example is documentation, not a reproducible test result.
- It depends on unofficial TradingView access and encourages account authentication. No TradingView permission for automated retrieval, storage or republication is demonstrated.
- The vendored `tradeglob/_vendor/main.py` explicitly says the original tvDatafeed repository was unavailable and that no explicit licence file could be retrieved. The repository's MIT licence should not be assumed to resolve that vendored component's licensing uncertainty.
- No live query was performed; support for COMI, other symbols, historical depth, intraday bars, timestamps and volume remains unverified.

### Decision
Do not add TradeGlob to production or scheduled collection. If later rights review clears a limited private experiment, test one liquid EGX name and one thinly traded name, first daily then intraday, record raw timestamps and compare against an independently authorized reference. Stop if access requires evasion, credentials not authorized for automation, or terms do not permit the intended use.

## 3. Investor EGX — useful pipeline patterns, but several documented defects

Repository: https://github.com/labib2002/investor-egx
Reviewed main commit: `fda02b7651cd1b9052438e7182ccb29b53446c93`

### What the code actually does
- TradingView screener discovers symbols and provides fundamentals/analyst sentiment.
- Yahoo Finance via `yfinance` supplies daily OHLCV.
- The Investing.com route is present through `investiny`; the project's README says its chart endpoints return HTTP 403 and the adapter produces no data.
- The repository includes a SQLite pipeline, idempotent upserts, per-phase orchestration and a source assessment matrix.
- The README reports a 343-symbol discovery run on 2026-07-10, but this is a project-reported result, not a reconciled EGX official instrument universe.

### Documented limitations confirmed in source
- The README says Yahoo intraday calls return roughly one bar/day for EGX even when minute/hour intervals are requested; it explicitly says this is not true intraday.
- The Yahoo daily adapter returns empty results on download exceptions and its README notes that no OHLC anomaly validation is applied to this path.
- The ticker collector merges records by ISIN when present, otherwise by EGX symbol. The README acknowledges that TradingView ticker-keyed rows and Yahoo ISIN-keyed rows can remain as two records for the same issuer.
- The README acknowledges swallowed exceptions, no logging and no tests.
- API keys for EODHD, Alpha Vantage, Marketstack and FMP are read by configuration, but the README says no adapter consumes them.

### Decision
Do not use this repository's price outputs as an upstream feed. Its useful ideas are phased ingestion, persistent run logs, idempotent writes and a source matrix. Its identity merge, error reporting, and intraday semantics would need correction before any reuse.

## 4. Relevance to EGX Intelligence

### Patterns worth implementing independently
1. Provider-level failover that never treats a stale response as current.
2. Per-row source and event-time provenance, not merely batch fetch time.
3. ISIN-first identity mapping with explicit unresolved/duplicate cohorts; never silently join ticker names to ISINs.
4. Primary-vs-secondary close comparison with discrepancy thresholds and an auditable exception queue.
5. Separate snapshot and EOD acquisition, with completeness measured against the expected eligible universe.
6. Explicit distinction between daily bars and genuine intraday bars; never label a repeated daily bar as minute data.

### What remains blocked
- None of the three repositories supplies a demonstrated, rights-cleared source for EGX Intelligence's required collection, storage, processing, display and redistribution.
- No source permission is opened by this review.
- No adapters, credentials, external account, scheduled task or data ingestion are added.
- No paid data or paid service is proposed.
- No merge to main or deployment is authorized.

## 5. Proposed acceptance test — only after source rights are established

For a small, controlled sample:
- one highly liquid stock (COMI),
- one second liquid stock from a different sector,
- one thinly traded/less liquid stock,
- and one temporarily suspended or inactive instrument if a permitted historical reference exists.

For each, capture:
- exact symbol, ISIN and issuer mapping;
- OHLCV, currency, market/session date and provider event timestamp;
- fetch timestamp, source, delay, and whether the record is daily or intraday;
- expected versus returned sessions, gaps, duplicate bars and stale rows;
- OHLC consistency, zero-volume behavior and corporate-action adjustment status;
- comparison against a separately authorized reference source.

Pass criteria: zero identity ambiguity, no fabricated intraday bars, explicit missingness, freshness within the agreed delay, and full per-symbol session coverage reporting. A few matching prices are not evidence of full-market coverage.

## Reviewed source files
- EGX MCP: `README.md`, `src/providers/tradingview.ts`, `src/providers/mubasher.ts`, `src/jobs/snapshot.ts`, `src/jobs/end-of-day.ts`, `src/mcp/provenance.ts`.
- TradeGlob: `README.md`, `tradeglob/core.py`, `tradeglob/config.py`, `tradeglob/_vendor/main.py`, `tradeglob/utils/validators.py`, `DOCS/04_DATA_FETCHING.md`, `LICENSE`.
- Investor EGX: `README.md`, `investor_egx/pipeline.py`, `investor_egx/sources/prices.py`, `investor_egx/sources/source_matrix.py`, `investor_egx/sources/ticker_universe.py`, `docs/architecture_report.md`.
