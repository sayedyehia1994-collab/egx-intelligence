# EGX daily EOD price-source gap recheck — 2027-01-01

## Scope

One-owner private research; daily end-of-session OHLCV after the EGX close; full current and point-in-time listed-equity universe; historical backfill; no intraday feed; no paid subscriptions or data purchases; no redistribution.

This is a source-discovery and rights assessment. No account, API key, token, paid trial, provider endpoint, bulk download, external contact, or data collection was performed.

## Findings

| Candidate | What is publicly evidenced | Why it does not close the gap |
|---|---|---|
| EGX official beta + monthly reports | Official directory, market snapshot, disclosures, indices and published reports. Monthly report has stock-level summary fields including close, max/min, traded value, volume and trades. | The monthly report is not daily per-stock OHLCV. Automated retrieval, durable storage, processing and display rights remain unverified. |
| EGID official Feed API v1 | Public Swagger index lists `GetAllSymbolsChartByDateRange`, `GetSymbolsChartByDateRange`, `GetSymbolHistory`, `GetSymbolHistories` and schemas such as `HistoryReqDto` / `SymbolChartByDateRequest`. | The OpenAPI response schema could not be retrieved through the public review channel. Exact OHLCV fields, EOD semantics, complete-universe batching, auth, history depth, free entitlement and private retention rights remain unknown. EGID's own product page describes customer-tailored real-time/delayed feeds and separately packaged EOD products. This remains the top official route to resolve, but not an approved free source. |
| EGX0 manual CSV | Public download page offers selected-symbol daily OHLCV CSV and market snapshot CSV; it states personal use up to 100 downloads/hour. | Its terms expressly prohibit automated scraping and republishing data files. Manual user-initiated local import may be a limited recovery path after inspecting the actual CSV schema; it cannot be used for scheduled ingestion. |
| DataCedar Explorer | 261 symbol pages; one year of available daily bars and seven days of minute bars on free tier. Daily availability varies by symbol. | Terms allow reasonable bounded research queries but prohibit systematic archive mirroring/reconstruction. No full-universe daily EOD coverage or same-session completeness; project scope remains denied pending explicit approval. |
| EGX.news | Advertises adjusted daily EOD CSV from IPO to present for 276 stocks at USD 1 per stock, and post-close S3 delivery. | Paid and excluded. Exact retention/derived-use licence and recurring S3 fee are not fully specified in the visible catalogue. |
| Mansa Labs Apify Actor | Advertises daily history for 231 securities and daily OHLCV rows; pricing starts at USD 15/1,000 results plus USD 0.005/run. | Paid and excluded. The published history example has `open: null`; upstream provenance and rights are not established by the listing. No actor run was made. |
| EODHD Free | 20 calls/day; whole-exchange bulk route documented at 100 calls/day; EGX directory lists 277 tickers. | Free quota cannot cover the documented full-market bulk request; paid EOD tier excluded. |
| Thndr official MCP | Interactive owner-approved price-history tool is documented. | No public proof of unattended scheduled full-universe EOD OHLCV, durable external storage, or retention/processing permission. |

## Key evidence and interpretation

### Official EGX monthly report is not the daily price archive

The October 2026 EGX Monthly Report contains monthly market/index aggregates and stock-level summary tables. For example, the stock table includes close price, percentage change, maximum/minimum price, traded value, volume and number of trades. Those are monthly summary fields, not a dated daily OHLCV time series for each stock. It is useful for monthly reconciliation only.

Source: https://beta.egx.com.eg/api/periodicals/reports/55819/file/en

### EGX0: manual-only fallback, not a collector

The download page explicitly offers a selected-stock OHLCV CSV. The terms say the data are closing prices received after the session and permit personal-purpose use, but expressly prohibit automated scraping and republication. Therefore:
- Do not build a fetcher, browser automation, scraper or scheduled task for EGX0.
- A user-initiated manual download followed by local-only import may be evaluated as a personal recovery workflow; inspect the actual file headers/date format first.
- Do not upload the CSV to public GitHub, public Pages, public artifacts or any shared data store.
- The existing local importer requires `date,open,high,low,close,volume`, ISO `YYYY-MM-DD`, one ticker per file, and valid OHLC relationships. Actual EGX0 CSV compatibility has not yet been verified.

Sources:
- https://www.egx0.com/data
- https://www.egx0.com/terms

### EGID remains the only high-priority official path to a legitimate automated EOD feed

The next technical evidence needed is not another anonymous endpoint probe. It is the actual public OpenAPI schema through a permitted documented route, plus EGID's current entitlement/policy confirmation. The required scope is narrowly:
- EOD-only after session close;
- all active and point-in-time listed EGX equities;
- daily raw OHLCV plus adjustment basis and corporate-action data;
- historical backfill depth and corrections;
- scheduled API access, authentication, quotas and finalization time;
- explicit permission for automated collection, private retention, internal processing and owner-only display;
- confirmation whether this exact personal-use scope is free.

Do not request tokens, call protected routes, create accounts, or contact EGID without the owner's explicit approval.

## Decision

**No fully free, documented, legally admitted, unattended full-universe daily OHLCV source has been found.**

The gap is now narrowed to two practical tracks:
1. Resolve the EGID official EOD API contract and zero-cost private-use entitlement.
2. Preserve EGX0 as a manual user-operated local-file recovery route only, after a real sample file's format is inspected.

Paid candidates (EGX.news, Apify, EODHD paid, EGID paid products, ICE) remain excluded. No rights gate is changed by this assessment.


### EGX0 upstream lineage clarification

A review of EGX0's own methodology page says closing prices, dividends, splits, symbol lists and news come from an unnamed commercial market-data provider. EGX0 says closing prices are loaded after the session when the provider's daily file arrives, and warns that corporate actions missing from that provider can create false price moves and thinly traded securities can carry stale last prices. The provider's identity, upstream licence, data corrections and private archive rights are not identified on that page.

This makes EGX0 a useful manual CSV discovery/recovery lead, not a verified independent or primary source. Even for a user-initiated local file, preserve the provenance label as 'EGX0 / upstream commercial provider undisclosed', keep adjustment basis unknown unless the CSV documents it, and do not admit it to the research archive until the exact CSV semantics and project-use rights are independently reviewed.

Source: https://www.egx0.com/methodology
