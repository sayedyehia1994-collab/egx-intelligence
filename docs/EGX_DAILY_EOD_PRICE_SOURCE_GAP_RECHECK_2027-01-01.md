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


## EGID Feed API v1 recheck — public API inventory is not a free EOD entitlement

The currently indexed EGID Swagger UI is:
- https://ticker.egidegypt.com/index.html
- OpenAPI document advertised by the UI: https://ticker.egidegypt.com/swagger/v1/swagger.json

The public index labels the API as Feed API v1 / OAS3 and exposes these candidate historical/chart routes:
- `POST /api/Feed/GetAllSymbolsChartByDateRange`
- `POST /api/Feed/GetSymbolsChartByDateRange`
- `POST /api/Feed/GetSymbolsChart`
- `POST /api/Feed/GetSymbolsChartWithValues`
- `POST /api/Feed/GetSymbolHistory`
- `GET /api/Feed/GetSymbolHistories`
- `GET /api/Feed/GetSymbolChart`
- `GET /api/Feed/GetSymbolGraphData`

It also exposes distinct `/api/DelayedFeed/*` equivalents for selected history/market-watch routes and token issuance at `POST /api/Settings/GetToken`. The schema names visible in the index include `HistoryReqDto`, `SymbolChartRequest`, `SymbolChartByDateRequest`, `DateInterval` and `AuthenticationParameterReqDto`.

Important distinction: EGID's own Market Data page describes real-time and delayed feeds as separately tailored services and describes EOD reports as packaged products. Therefore, the existence of chart/history API paths is not proof of free EOD access, daily OHLCV completeness, or a right to automate and retain responses.

The OpenAPI JSON body and full request/response schemas were not retrievable through the public review route. No authenticated endpoint was called; no token was requested; no account or credential was created; no sample market data was downloaded. We therefore cannot assert that these routes return OHLCV rather than chart points/aggregates, or that they cover all securities/history dates.

### EGID acceptance test contract (not yet executable without permitted schema/access)

An EGID route can only become a candidate after all of the following are independently demonstrated:
1. OpenAPI request/response schema identifies date, symbol, open, high, low, close, volume, currency and adjustment basis.
2. Daily frequency and finalized EOD timestamp are explicit; not intraday snapshots or chart-only points.
3. A permitted, representative response proves coverage of the full current universe and the required historical date range, including delisted/renamed instruments where evidence exists.
4. Pagination/batching and documented rate limits can retrieve the whole eligible universe without bypassing controls.
5. Written terms authorize automated collection, private retention, internal processing and owner-only display for this exact use; no-cost entitlement is explicit.
6. Correction/restatement and corporate-action semantics are documented and provenance is retained.

Until then EGID stays a priority research lead, not an admitted provider. Do not infer access rights from a public Swagger page or call the token endpoint.

Public evidence:
- Swagger UI: https://ticker.egidegypt.com/index.html
- EGID Market Data services and separately packaged EOD products: https://egidegypt.com/market-data.html
- EGID contact details (market data department): https://www.egidegypt.com/contact-us.html


### Additional leads: EGX.news free live tier and community downloaders

The EGX.news catalogue also advertises a free developer tier for its RapidAPI live-price/depth REST API. This is a limited live quote/depth lead, not evidence of a free historical daily EOD OHLCV archive or a right to retain and process the feed. Its own Historic Daily (EOD) product remains separately priced at USD 1 per stock, while automated EOD S3 delivery is billed per day. No RapidAPI account, key, API call or download was made.

Two public GitHub projects surfaced as download tools (`mmabas77/egxpy` and `essamanalyst/egx-data`). Their descriptions point to Yahoo Finance and/or a CORS proxy rather than an independently licensed EGX primary feed; the latter advertises 35+ companies, not the full exchange universe. Open-source code licensing does not grant rights to the upstream market data, and proxying a provider does not change its terms. Neither project is admitted as a source or used for collection.

Sources:
- https://egx.news/en/our-data
- https://github.com/mmabas77/egxpy
- https://github.com/essamanalyst/egx-data

## DataCedar EGX plan and request-shape recheck — 2027-01-01

A fresh public-page review confirms the following current claims:
- The EGX-specific directory lists 261 symbol pages, but explicitly says daily and minute availability varies by symbol and that a directory entry does not establish current or continuous history.
- The EGX-specific API description says one request per symbol. It advertises a free key with up to one year of available daily bars and seven days of minute bars; paid plans extend the history window.
- The general stock-history plan page describes Explorer as allowing three symbols per request, while the EGX-specific page still describes one call per symbol. This request-batching discrepancy is unresolved and must not be used to assume a bulk EGX entitlement or rate capacity.
- Even under the more favorable generic three-symbol description, a hypothetical 261-symbol sweep would require at least 87 request groups; under the EGX-specific one-symbol description it would require 261 requests. These are arithmetic illustrations only, not a proposed collection plan or permission to call the API.
- The public EGX directory does not prove that all 261 instruments have bars, that all bars are same-session finalized EOD, or that the one-year free window is complete across every symbol. The provider also states that its bars are not an official exchange feed and that daily and minute feeds can differ.

Decision unchanged: do not create an account/key or run a bulk test. The free window and request-shape ambiguity do not resolve the previously identified restriction on systematic archive mirroring/reconstruction, nor establish the project's required automated collection, private-retention and internal-processing rights. DataCedar remains a bounded research lead only, not an admitted unattended full-universe source.

Public evidence reviewed:
- https://datacedar.com/markets/egx
- https://datacedar.com/stock-historical-data
- https://datacedar.com/press


## Official EGX index-history page recheck — 2027-01-01

The official EGX beta page for **EGX30-TR — Index Since Inception** was re-opened during this review:
- https://beta.egx.com.eg/en/market/indices/since-inception?index=EGX30_TR
- The publicly rendered table contains dated OHLC/index-value rows, including 27–31 December 2026. The visible 31 December 2026 row reports Open 23,842.34, High 23,980.31, Low 23,840.12, Close 23,979.46, Change 137.12 and Change % 0.58.
- The official EGX index overview describes EGX30-TR as a total-return index, launched on 22 August 2019 with a 1 February 2009 base date, and says its calculation uses the last price rather than VWAP closing price: https://beta.egx.com.eg/en/market/indices/overview?index=EGX30_TR.

### What this establishes — and what it does not

- This is direct public evidence that EGX publishes historical daily index rows for EGX30-TR. A specific retained row/page capture may be considered as positive, date-specific corroboration that the index was calculated for that date, after the exact capture has been preserved and independently reviewed.
- It is **not** a daily equity OHLCV source for all EGX-listed securities. The index is a single derived index series and must not be mapped into individual instrument prices or used as a proxy for full-universe coverage.
- The fact that the page currently renders a historical row does not itself create a retained original-byte artifact. The web-rendered text is not the original response bytes; no HTML/PDF/XLS capture has been added to the repository in this review.
- Public visibility does not establish project rights to automate retrieval, retain a durable copy, process the data or display/redistribute it. The EGX source permission registry therefore remains denied for all uses.
- The page is historical index evidence, not an annual 2027 trading calendar. No official EGX 2027 calendar artifact was located in this review. This is a search outcome, not proof that EGX has not published one elsewhere.

### Decision

Keep the official EGX index-history page as a **manual, date-specific session-evidence research lead only**. Do not widen the official calendar coverage, add observed dates to closure/open-day overrides, enable source refresh, or claim daily equity price coverage from it. Reconsider only after an exact original capture is legitimately retained, its source identity and publication/retrieval chronology are reviewed, and the applicable storage/processing rights are established.

## EGID market-data access and EOD-rights recheck — 2027-01-01

Official EGID public material was reviewed alongside the public Swagger UI documentation:

- Market Data service description: https://egidegypt.com/market-data.html
- Public Feed API v1 Swagger UI: https://ticker.egidegypt.com/index.html
- EGID company description: https://www.egidegypt.com/

### Findings

- EGID describes its market-data feed as a service disseminated directly or through its **Licensed Vendors**. It distinguishes real-time display/non-display services and describes delayed data as a subscriber service (15-minute delay, excluding order book).
- EGID separately lists EOD reports as packaged **EOD Data products**, including Daily Report, index reports, sector reports, and intraday data reports.
- The public Swagger UI exposes a documented Feed API surface, including endpoints named `GetSymbolsChartByDateRange`, `GetAllSymbolsChartByDateRange`, `GetSymbolHistory`, and `GetSymbolHistories`. The existence of public API documentation establishes that route names and schemas are publicly discoverable; it does not establish anonymous operational access, a free entitlement, or permission for unattended bulk retrieval.
- The Swagger JSON endpoint was not retrievable through the public review path in this pass. No authenticated endpoint, token issuance flow, hidden route, or protected service was probed. No credentials were requested or used.
- EGID's public material does not provide an explicit grant for this project to automate collection, retain a private archive, process the data, display it to users, or redistribute it. Nor does it establish that the documented historical endpoints are free for this intended use.
- EGID's corporate history also records that it changed its Market Data Policies in 2015 to align with FISD market standards and applied a prior-approval Data Feed Policy in 2016. This reinforces the need to obtain the applicable policy and written authorization rather than infer rights from public documentation. The public history page does not itself supply the full policy text or project-specific approval.

### Rights and ingestion decision

Keep EGID Feed API and EOD products **denied / not admitted** for automated ingestion pending written confirmation of the applicable product, pricing/entitlement, and rights for each intended use (automated retrieval, retention, internal processing, user-facing display, and redistribution). Do not create credentials, call protected routes, infer permission from Swagger visibility, or enable an adapter. This is a rights/entitlement gap, not a technical integration task.

### Public evidence reviewed

- https://egidegypt.com/market-data.html
- https://ticker.egidegypt.com/index.html
- https://www.egidegypt.com/

### Official EGX mobile app and Market Totals page — interface/snapshot only, not an EOD source — 2027-01-01

A further official-channel check found the Egyptian Exchange's own mobile application listing on Google Play and Apple's App Store. The store descriptions identify EGX as the developer and describe the app as an official market-data access interface. The App Store description states that third-party display of trade data is delayed by default under EGX rules (typically 15 minutes). This is a display-timing statement, not a licence for an external system to collect, retain, process or republish the underlying feed.

The official beta Market Totals page is publicly indexed and exposes a current aggregate snapshot, including market-capitalization, traded-volume/value and listed-stock summary fields. It is not a historical per-instrument OHLCV archive. The surfaced summary also contains differing stock counts in adjacent table sections (for example, 224 in the top Listed/Stocks row versus 225 in the separate Listed stocks summary), so those headline counts must not be used as a reconciled point-in-time universe denominator without inspecting and resolving the underlying official instrument directory.

**Decision:** retain both as official discovery/reference interfaces only. Do not treat the mobile app as an API, automate app access, extract its session data, or infer collection/storage/processing rights from its public availability or the third-party delay note. Do not use Market Totals aggregates as substitutes for per-security daily OHLCV or as a complete instrument master. No app login, API call, download, scraping, account access or external contact was performed.

Evidence:
- EGX official Market Totals: https://beta.egx.com.eg/en/market/market-watch/totals
- EGX mobile app on Google Play (developer: The Egyptian Exchange): https://play.google.com/store/apps/details?hl=en&id=com.egx.egxgate
- EGX mobile app on Apple App Store: https://apps.apple.com/eg/app/the-egyptian-exchange/id6753709305


### Community aggregator borsa — software reference, not historical EOD source — 2027-01-01

Reviewed https://github.com/7ashraf/borsa. The repository is MIT-licensed software, but its own legal note says the software licence is not a market-data licence and leaves upstream terms to the operator. Inspected Alpha Vantage and Finnhub adapters are quote-only (`GLOBAL_QUOTE` and `/quote` respectively); Finnhub's mapped quote volume is null. Optional Yahoo/yfinance support is disabled by default and does not establish unattended collection or retention rights. No complete historical daily OHLCV contract or full-universe provider coverage is demonstrated.

Decision: software architecture reference only; not admitted as a market-data source or production adapter. No code execution, API key, provider request or data retrieval occurred.


## Mansa Markets API — free quote tier versus paid EOD history — 2027-01-01

A fresh review identified Mansa Markets as a useful *latest-quote* lead, but not a free historical EOD OHLCV source:

- Its developer page advertises a Standard free key with 100 requests/day and up to 1,500/month, latest stock quotes, and a quotes endpoint accepting up to 50 stocks in one call.
- The API documentation places daily stock history behind the Professional plan; the Egypt history depth is advertised from 1995, but that is not a free entitlement.
- The developer page says quote data updates every 30 minutes during market hours and includes an `updated_at` timestamp. This is not a guaranteed finalized post-close EOD batch.
- The API Terms grant a limited licence for internal business purposes or personal projects, but the pricing FAQ separately says financial-data, research or analytics platforms require a Research or Platform licence. Whether a private, one-owner EGX research platform falls within the free personal-project allowance is not unambiguously resolved.
- The Terms also state that underlying exchange data remains the exchange's intellectual property and that the API licence does not grant broader rights to that underlying data.

**Decision:** add Mansa as a research candidate for latest quote snapshots only, not as an admitted source. Do not create an account, request a key, call the API, automate refresh, retain or display results until the provider confirms the exact private one-owner project scope, automated collection, private retention and derived-analytics rights. It does not close the daily historical OHLCV gap because history is paid.

Sources:
- https://www.mansamarkets.com/developers
- https://www.mansamarkets.com/terms
- https://www.mansamarkets.com/pricing
- https://mansaapi.com/docs/markets
- https://www.mansamarkets.com/methodology


### Mansa Markets free tier — correction and rights boundary — 2027-01-01

The official developer documentation and pricing page clarify that the Standard free tier includes the EGX stock directory, latest stock quotes and quote batches of up to 50 symbols, with 100 requests/day and 1,500/month. Quote data updates every 30 minutes during market hours and responses include `updated_at`. The pricing page explicitly permits display in the user's own app or public site with visible Mansa attribution.

This does **not** provide free historical daily OHLCV. The history endpoint is Professional-only (daily history for Egypt is advertised from 1995). The Terms permit internal business purposes or personal projects through the API, but prohibit bots against the web terminal, preserve underlying exchange data rights, and the pricing FAQ says financial-data/research/analytics products require a Research or Platform/AI licence. Whether this private owner-only EGX Intelligence project qualifies as a personal project is not unambiguously resolved; automated collection and durable private retention are not expressly granted.

**Decision:** Mansa remains blocked for unattended ingestion and storage pending scope and underlying EGX rights clarification. Its free tier is only a potential latest-quote reference, not the free historical EOD solution. No account, key, API call, external contact or data retrieval was performed.

Sources:
- https://www.mansamarkets.com/developers
- https://www.mansamarkets.com/pricing
- https://www.mansamarkets.com/terms
- https://mansaapi.com/docs


## EODHD personal-use rights and free-tier feasibility clarification — 2027-01-01

A detailed review of EODHD's current personal-use FAQ, storage FAQ, automation FAQ, limits FAQ and EGX exchange catalogue refines the earlier summary.

### Rights for a genuinely private one-owner workflow

EODHD's published personal-use materials explicitly state that a single individual may use the data for private investment research, quantitative research, backtesting, screening, automated calculations and a private software application used only by that individual. They expressly permit:
- automated downloads and scheduled private research pipelines, provided the API is included in the plan and published limits are respected;
- local or private-cloud storage of raw responses, normalized copies, databases and encrypted backups;
- private processing, derived analytics and retention of provenance records;
- display to the subscriber alone on their own devices, including a privately authenticated cloud-hosted application.

They prohibit account/key sharing, access by others, public or third-party display, redistribution and use on behalf of a business, group, client or another person. The provider's personal-use FAQ says it reflects the governing Terms. This is materially clearer than a generic inference from the phrase personal use; it is specific to the intended private owner-only use case, provided the platform remains genuinely private and personal.

### The free quota still fails the full-universe daily requirement

The EGX exchange catalogue currently lists 277 active tickers under exchange code EGX / MIC NILX, with individual symbols using the .EGX suffix. EODHD's Free plan is limited to 20 core API calls/day and one year of EOD history. Its limits FAQ states that a whole-exchange Bulk API request costs 100 calls per exchange per day. That documented bulk request therefore exceeds the entire Free daily allowance. A per-symbol strategy would also require up to 277 requests for a 277-symbol universe if each symbol needs its own EOD request; the Free plan cannot complete that daily cycle. The advertised 20 calls/day is a real limit, not a per-minute limit.

The Free plan's general availability of limited EOD data does not prove that the EGX whole-exchange bulk endpoint is included or that 277 individual symbol calls can be made. The provider's EGX page confirms directory coverage, not a free bulk entitlement or complete daily OHLCV availability for every listed ticker. The paid EOD Historical plan and the paid Bulk API route remain excluded by the no-purchase rule.

### Decision

EODHD should not be described as blocked because private automated storage or owner-only display is categorically prohibited. Its published personal-use guidance appears to permit those exact activities for one person. The operational blocker is narrower and measurable: the Free plan's 20-call/day quota is below the documented 100-call whole-exchange bulk cost and below the 277-symbol per-ticker request count. Therefore:
- keep EODHD out of the unattended full-market adapter under the current no-paid-data policy;
- do not create an account/key or make a sample request without explicit approval;
- retain it as a legally clearer personal-use benchmark if the project's cost policy ever changes, but do not recommend a paid upgrade;
- keep redistribute prohibited and keep all live operational permissions denied because the free plan cannot satisfy the required full-universe daily workflow.

This clarification does not change any source permission, admit an adapter, establish actual bar completeness, or authorize data retrieval.

Public evidence reviewed:
- https://eodhd.com/exchange/EGX
- https://eodhd.com/lp/historical-eod-api
- https://eodhd.com/help/plans
- https://eodhd.com/help/limits
- https://eodhd.com/help/personal-use
- https://eodhd.com/help/storage
- https://eodhd.com/help/ai-tools
- https://eodhd.com/financial-apis/terms-conditions


## EGXAPI free-market-data candidate — legal gate remains closed — 2027-01-01

A fresh review of EGXAPI's current marketing, documentation and legal centre identifies it as a technically interesting candidate but not an admissible data source today.

### What the provider currently claims
- Its pricing page advertises a free account with no card, REST and WebSocket APIs, real-time quotes/trades/bars for every EGX listing, full historical bars and a 3,000-request/minute rate limit.
- Its product page describes real-time and historical bars, quotes and order-book data for every EGX listing.
- The quickstart requires creating an account and API key; no account was created and no endpoint was called.

### Why it is not admitted
The linked legal centre currently labels its Terms of Service Version 1.0 (effective June 6, 2026) as a **design draft** whose body is placeholder text to be replaced by counsel. The same placeholder treatment applies to sections governing eligibility, service description, fees, user responsibilities, API limits, suspension, disclaimers, liability, governing law and changes. Consequently there is no final, substantive public contract establishing the user's rights to unattended collection, durable storage, internal analysis, private display, retention, derived outputs or the underlying exchange-data redistribution/display rights. The marketing claim of a free API is not a data licence.

The documentation also places the product in developer preview and its quickstart includes both paper and live trading environments. This project has no need to invoke trading functionality; any future investigation must be restricted to market-data endpoints and must not create orders or enable live trading.

### Decision
- Keep EGXAPI as a **research lead only**, not an approved feed or fallback.
- Do not create an account, request a key, make a data request, or integrate it while the operative terms remain draft/placeholder.
- Revisit only after the provider publishes substantive final terms and a clear market-data permission grant that covers the exact private owner-only workflow and retention/display scope, and after a no-key documentation audit verifies the market-data endpoints and historical coverage.
- No source permission or adapter admission is changed by this note.

Public evidence reviewed:
- https://www.egxapi.com/pricing/
- https://www.egxapi.com/docs/
- https://www.egxapi.com/legal/
- https://www.egxapi.com/
