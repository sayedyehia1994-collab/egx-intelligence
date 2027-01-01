# EGX personal price-data acquisition, ingestion and coverage work pack

**Review date:** 2027-01-01  
**Project scope:** one owner's private EGX Intelligence research platform. No sale, customers, public price feed, public display, third-party download or redistribution.  
**Cost boundary:** no paid data plan, purchase, subscription or billing commitment without explicit owner approval.  
**Status:** research and engineering preparation; no live provider is connected by this document.

## Executive operating decision

The required product is an unattended daily personal research platform. The owner must not download or upload data as part of the normal daily routine.

Assess source terms against the actual private uses required:
1. automated retrieval;
2. private retention of raw responses and normalized observations;
3. machine processing and derived research;
4. display only to the authenticated owner inside the private application.

Do not require a commercial redistribution licence for a one-person private tool. Do not infer permission from personal use where a source expressly prohibits automated access, bulk replication, storage or the intended processing. Public display and redistribution are outside scope and remain disabled.

An adapter success is not data admission. A provider directory is not price coverage. A free key is not proof of a complete EGX feed.

## Current source findings

### 1. Egyptian Exchange official website
- Official pages: https://beta.egx.com.eg/en and https://beta.egx.com.eg/ar
- The website exposes market summaries, listed instruments, index information, disclosures and market notices.
- The current project registry has not established a repeatable automated retrieval method or the terms for private machine retention and processing.
- Do not scrape public pages or reverse-engineer hidden endpoints. Continue investigating an officially documented machine-readable access route and published terms.

### 2. EGID — official market-data route
- EGID identifies itself as a wholly owned EGX subsidiary and authorized data provider: https://www.egidegypt.com/
- Its market-data page describes real-time Level 1/Level 2, delayed data, historical prices, corporate actions and EOD reports: https://egidegypt.com/market-data.html
- A broader public Swagger UI is now discoverable at https://ticker.egidegypt.com/index.html (Feed API v1), advertising market-watch, chart/history, symbol-history, multi-symbol date-range, trades, statistics and delayed-feed routes. It also lists POST /api/Settings/GetToken and request schemas such as HistoryReqDto and SymbolChartByDateRequest.
- The UI's OpenAPI JSON is advertised at https://ticker.egidegypt.com/swagger/v1/swagger.json, but the document and full schemas could not be retrieved through the current review channel. Route names are research leads only: request/response fields, token lifecycle, entitlement, rate limits, OHLCV semantics and complete-universe coverage remain unverified.
- EGID's market-data page describes delayed, historical and EOD products, but no free personal-use entitlement or permission for automated private collection/storage/processing has been established. See docs/EGID_TICKER_FEED_API_RESEARCH_2027-01-01.md for the indexed route inventory and verification gates.
- The previously discovered https://indx.egidegypt.com/index.html remains a separate narrow Swagger surface; its index-details route is not an all-equity OHLCV feed.
- Continue investigating whether a free personal research entitlement or published personal-use API terms exist. No inquiry has been sent and no credentials have been requested.

### 3. EGX0
- Download page: https://egx0.com/data
- Terms: https://egx0.com/terms
- EGX0 offers personal-use CSV downloads, but its published terms prohibit automated scraping/programmatic extraction.
- It is therefore excluded from unattended daily ingestion. A manually supplied CSV may remain an exceptional recovery path only; it is not the operating workflow.

### 4. DataCedar
- EGX coverage: https://datacedar.com/markets/egx
- API docs: https://datacedar.com/docs
- Pricing: https://datacedar.com/pricing
- Terms: https://datacedar.com/terms
- Explorer is free and requires an API key. It provides up to one year of available daily history, seven days of minute history, three symbols per request and one request per second.
- DataCedar lists 261 EGX directory entries, but explicitly says directory presence does not guarantee daily bars, current intraday coverage or continuous history. First available dates vary by symbol.
- Its published terms allow bounded internal research queries and derived analytics, while prohibiting substantial archive replication and raw or substantially similar redistribution.
- Do not use it to mirror a bulk all-EGX price archive. A bounded personal research sample can be evaluated separately, with no assumption of complete coverage.

### 7. OANOR EGX API marketplace listing — new candidate, not admitted

- Listing: https://www.oanor.com/api/egx-api
- Documentation examples: https://www.oanor.com/quickstart/python/stocks-middle-east-africa
- The listing describes delayed EGX quote, screener and EGX30 index endpoints. The quote endpoint accepts ticker codes in batches of up to 20 and advertises price, open/high/low, volume, market cap, P/E and sector fields.
- This is a gateway/marketplace listing, not the EGX or EGID official feed. The surfaced description does not document historical OHLCV bars, corporate-action-adjusted history, or a complete point-in-time instrument/session archive. It is therefore not a candidate for the required historical daily collector on current evidence.
- The listing's free quota is internally inconsistent: its plan table advertises 12,200 calls/month and 2 requests/second, while its FAQ says 100 calls/month and 1 request/second; the same page separately advertises 10 daily playground test calls. Treat the usable production quota as **unverified** until the provider confirms it in writing.
- The gateway requires an API key for ordinary calls. No account or key has been created, no API call has been made, and no upstream market-data rights for automated private retention/processing have been established.
- Decision: keep as a low-priority possible secondary quote/snapshot validation lead only. Do not use for unattended ingestion, do not rely on its directory/marketing claims for full-universe coverage, and do not subscribe to a paid tier.

### 5. borsa open-source aggregator
- Repository: https://github.com/7ashraf/borsa
- borsa is MIT-licensed aggregation software, not an independent market-data source or data licence.
- Its README documents Alpha Vantage, Finnhub and optional Yahoo/yfinance providers. It explicitly says upstream provider terms remain the operator's responsibility and Yahoo is disabled by default.
- The software may be useful as a reference for ticker mapping and response normalization, but it must not be integrated as if its MIT licence grants rights to upstream prices.

### 6. Alpha Vantage and Finnhub
- Alpha Vantage docs: https://www.alphavantage.co/documentation/
- Alpha Vantage free limits: https://www.alphavantage.co/support/
- Finnhub docs: https://finnhub.io/docs/api
- Finnhub pricing: https://www.finnhub.io/pricing
- Alpha Vantage documents global-equity daily time series and symbol search, but its free tier is limited to 25 requests/day. Actual EGX ticker support and full-universe coverage have not been tested.
- Finnhub's free plan is described as personal use, but its documented real-time quote endpoint is for US stocks and international real-time quotes are enterprise-only; free fundamental coverage is US.
- Neither is currently proven as a complete EGX EOD provider. Do not connect either based on generic “global” marketing alone.

## Per-session coverage reconciliation contract

`scripts/build-session-coverage.mjs` and its synthetic test define a diagnostic contract for comparing one exact EGX session with a supplied point-in-time instrument universe. It separates valid OHLCV bars, provider-missing records, explicitly evidenced no-trade/halt cases, suspended instruments, not-yet-listed instruments and delisted instruments. A missing bar is never inferred to mean zero volume, no trade or a halt.

The report is deliberately labelled `PROVISIONAL_NOT_ADMITTED` even when the caller supplies a verified-universe flag: this evaluator does not itself re-hash retained official directory bytes, verify effective-dated identity evidence, or admit a licensed price batch. It cannot establish full-universe coverage until those independent controls are connected and re-verified. Synthetic fixtures test the classifications only; no live EGX directory or price data is embedded.

## Private hosting is a prerequisite

The GitHub repository is public and the current UI uses GitHub Pages. Neither is an owner-private data store by default. Never commit private prices, provider keys, personal watchlists or derived research outputs to the public repository, Pages artifact, Actions artifact or logs.

A no-cost candidate to validate is Cloudflare Workers + Access + D1:
- Access Free supports up to 50 users;
- Workers Free currently allows 100,000 requests/day, 10 ms CPU per invocation and 50 subrequests per invocation;
- the Free account allows five Cron Triggers;
- D1 Free currently includes 5 GB storage, 100,000 row writes/day and 5 million row reads/day.

Official references:
- https://www.cloudflare.com/id-id/products/access/
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/workers/configuration/cron-triggers/
- https://developers.cloudflare.com/d1/platform/pricing/

This is a candidate, not a deployed environment. The short CPU budget and 50-subrequest cap require a resumable chunked design. The application must be owner-authenticated at the edge, use server-side secrets, and keep all market records in private storage. The current public Pages publication boundary must not be weakened.

## Target unattended pipeline

1. Determine the actual EGX trading session from the reviewed calendar; never infer a session solely from weekday.
2. Start collection after the expected close and source publication window, using bounded retries and source-specific rate limits.
3. Invoke only sources whose exact personal automated collection, private storage and processing uses have been verified and enabled.
4. Retain immutable raw response bytes in private storage with SHA-256, source ID, request ID, retrieval timestamp, as-of/session date and schema version.
5. Normalize canonical instrument identity, currency, timezone, OHLCV, volume and adjustment basis.
6. Reconcile every expected instrument against a point-in-time EGX universe.
7. Classify each instrument/session as valid_bar, evidenced_no_trade_or_halt, not_yet_listed, delisted, suspended, provider_missing, identity_unresolved, invalid_bar or rights_blocked.
8. Compare overlapping sources. Quarantine unexplained conflicts; never average or silently overwrite.
9. Run the independent market-data admission gate. Retrieval success alone must remain not_evaluated.
10. Feed only admitted observations to research engines.
11. Update the private dashboard and append-only run ledger. Show last successful session, source freshness, coverage, stale rows, quarantine count and retry status.
12. Resume missed chunks and reconcile late corrections without deleting earlier observations.

## Full-universe acceptance

Coverage must use an authoritative point-in-time EGX instrument universe, not the provider's symbol-directory count.

For each confirmed session:
- every expected instrument has a valid same-session bar or an independently evidenced non-trading state;
- all identities are resolved by reliable identifiers and effective dates;
- no duplicate, malformed or mismatched-session bars are admitted;
- no missing observation is converted to zero;
- raw and adjusted price bases are never mixed;
- unexplained source conflicts are quarantined;
- expected, observed, valid, missing, unresolved and quarantined counts are reported;
- source timestamp, retrieval time and session date are visible.

Do not claim a session is complete until 100% of the expected universe is classified and no unexplained missing rows remain.

## Implementation sequence

1. Preserve the existing fail-closed source permission and data-admission gates; do not create a parallel policy system.
2. Validate the private Workers/Access/D1 proof of concept with synthetic fixtures only.
3. Complete a source-by-source personal-use access and EGX coverage assessment.
4. Implement one isolated adapter only after the source's personal automation, storage and processing scope is supported.
5. Test the adapter with synthetic fixtures, then a small permitted live sample.
6. Validate same-session completeness and independent reconciliation before enabling research consumption.
7. Run a full-session shadow test and verify owner-only access before operational acceptance.

## Current status

**Not yet an automated live feed.** The source-refresh orchestrator has no production provider adapter. The current source registry blocks live retrieval; no live batch has passed market-data admission. The GitHub Pages deployment is public and is not verified as private. This work pack defines the personal operating target and source evidence; it does not grant provider permission, create credentials, make external contact, deploy infrastructure or merge to main.


## EOD-only scope refinement — 2027-01-01

The owner has confirmed that intraday/live prices are not required. The operating requirement is **daily end-of-session prices, collected after the EGX session closes and the provider publishes its EOD batch**. Do not spend engineering effort or data budget on Level 1, Level 2, order-book depth, tick trades, streaming sockets or minute bars for this requirement.

### Required daily record

Minimum acceptable daily bar per instrument/session: session date, canonical EGX instrument identifier, open, high, low, close and volume, with currency, raw/adjusted basis, source as-of time, retrieval time and provenance. If a source only supplies close/last price, classify it as a close-only snapshot; it cannot satisfy OHLCV history or feed engines that require full bars. Corporate actions and adjusted history must remain separate from raw traded prices.

### Source priority after narrowing to EOD

1. **EGID official EOD products / historical daily prices:** first priority. Ask whether a daily machine-readable EOD file or API route exists for private owner-only retrieval, retention and processing; establish full active-universe coverage, fields, delivery time, history depth, price adjustment basis, access method, rate limits and terms. The product page listing an EOD Daily Report is evidence that a packaged EOD product exists, not evidence of a free API or automated entitlement.
2. **EGID Feed API historical routes:** technical investigation only. Prioritize GetAllSymbolsChartByDateRange, GetSymbolsChartByDateRange, GetSymbolHistory and delayed equivalents only to establish whether the returned data is daily OHLCV and accessible under an authorized EOD entitlement. Do not call protected routes or infer auth/rights from Swagger route names.
3. **Official EGX downloadable daily reports/files:** investigate whether there is a published machine-readable EOD archive with terms supporting automated private use. Public display pages alone do not authorize extraction.
4. **DataCedar:** not admitted for full-universe daily ingestion. Its API reference documents a batch bars endpoint for up to three symbols per request on Explorer, but the EGX landing page still says one call per symbol; applicability is unresolved. More importantly, its published terms prohibit systematic acquisition, mirroring or maintaining a substitute for a substantial portion of its archive, and do not grant bulk/offline/database-replication rights absent a separate written order. Daily availability varies by symbol and no same-session EOD publication SLA is established. A narrowly bounded research query may be assessed separately, but it must not become a scheduled all-EGX mirror. See `docs/DATACEDAR_EGX_EOD_REASSESSMENT_2027-01-01.md`.
5. **EGX0:** manual recovery only. Although its CSV exports include OHLCV, its terms prohibit automated extraction; exclude it from scheduled collection.
6. **ICE EGX data:** documented daily EOD and historical coverage exists, but this is a commercial/licensed route and outside the no-purchase boundary unless the owner later explicitly approves a cost.

### EOD acceptance gate

A candidate is not admitted until it proves (a) EOD publication timing after the session, (b) complete point-in-time EGX instrument coverage or explicit coverage limitations, (c) OHLCV semantics and raw/adjusted basis, (d) automated access and private storage/processing permission, and (e) reproducible historical backfill. A daily run should execute after the source's normal publication window with bounded retries, then reconcile every expected instrument. No real-time freshness SLA is required.


### Additional EOD market-data leads reviewed — 2027-01-01

- **EGX.news (commercial, excluded under current budget boundary):** its public dataset page advertises 276 EGX stocks and a Historic Daily (EOD) CSV dataset described as full IPO-to-present adjusted daily series, priced at USD 1 per stock. This is unusually explicit EOD coverage/format evidence, but the displayed price model is paid, the page does not establish free personal access, and the adjustment basis is described as adjusted rather than raw. Do not purchase or integrate. Retain only as a benchmark for what complete EOD coverage could look like if the owner ever changes the no-purchase rule.
- **FoudaLens / SIA House:** its reports page states that the company signed an agreement with EGID for EGX market data and shows daily index/market breadth summaries. This confirms another downstream EGID relationship, not an open API or a public raw OHLCV feed. Its published archive currently reads as market summaries, so it is not admitted as the underlying price collector.
- **EGX0 methodology disclosure:** the site says its close prices arrive after the session from a commercial market-data provider, but does not identify that upstream provider publicly. This supports the feasibility of a post-close file workflow in principle, not permission for us to automate EGX0 downloads or identify/license its upstream feed.

References: https://www.egx.news/en/our-data ; https://foudalens.com/en/reports ; https://www.egx0.com/methodology

## Recheck of EGXAPI public claims and legal status — 2027-01-01

A fresh review of the provider's live pricing, product, documentation and legal pages was completed on 2027-01-01:

- Pricing page claims EGP 0, real-time market data, full historical bars, all EGX listings, and a default limit of 3,000 requests/minute: https://egxapi.com/pricing/
- Product page describes the service as a **Developer preview** and claims market data for every EGX listing: https://egxapi.com/
- The public docs quickstart says a free account and API key are required, but the documentation surface currently presents a quickstart for paper trading rather than a complete independently inspectable OHLCV reference: https://egxapi.com/docs/
- The legal center's Terms of Service page is explicitly marked **Design draft**; it states that body copy is placeholder text to be replaced with counsel-supplied wording. The page also lists API License & Developer Agreement and Data Processing Agreement, but their substantive completed terms were not exposed in the reviewed page: https://egxapi.com/legal/

**Assessment:** the headline free/full-history/whole-market claims remain unverified provider claims, not production evidence. The legal page itself says its terms are draft placeholders, so it cannot establish permission for automated retrieval, private retention, internal processing or owner-only display. The developer-preview label, absence of a verified operating entity/data-provenance chain, and absence of a complete inspectable market-data contract remain disqualifying for production admission.

**Decision unchanged:** do not create an account, request an API key, call market-data endpoints, route orders, or ingest EGXAPI data. Keep the source as an unverified discovery lead only. Reconsider only after independently verifying the operating/legal entity, upstream EGX data source and distribution authority, completed binding API/data licence, privacy/data-processing terms, documented EOD OHLCV schemas and full-universe coverage. No trading or order-routing capability is needed by this project.

### EOD Historical Data (EODHD) — personal-use terms fit, Egypt EOD coverage does not currently qualify — 2027-01-01

- Personal-use terms: EODHD defines a Non-Professional User as an individual using data solely in a personal capacity for their own personal investment activities. Its terms expressly permit private, non-commercial storage, manipulation and analysis, while prohibiting sharing, resale, retransmission, redistribution and display/access for others: https://eodhd.com/financial-apis/terms-conditions
- Pricing: the currently advertised Free Package is USD 0 with 20 API calls/day and one year of history; the EOD Historical All-World tier is paid (advertised at USD 19.99/month on the reviewed page) and advertises 30+ years of history: https://eodhd.com/pricing
- Initial coverage verification was incomplete; the provider-specific follow-up and corrected assessment are recorded in the correction section below. Do not use another provider's exchange support matrix as evidence about EODHD.
- Decision: **not admitted**. The personal-use storage/analysis terms are directionally compatible with the owner's one-person private workflow, but actual EGX daily OHLCV availability, exchange licensing, historical depth for Egyptian tickers, source provenance and the free plan's Egypt eligibility remain unverified. Do not create an account, request a key or make API calls until EODHD confirms in writing that Egypt EOD equity data is available to a Non-Professional user under the free tier (or an expressly free entitlement) and specifies the supported EGX instruments, history, OHLCV fields and exchange licence conditions. Paid plans remain outside the current no-purchase boundary.

**Important provider distinction:** Twelve Data's support page lists Egypt among exchanges needing a licence or not supported for its EOD service. That is evidence about Twelve Data only, not EODHD. Do not transfer one provider's exchange coverage or licensing statements to another provider.

### Correction / stronger EODHD EGX evidence — 2027-01-01

A subsequent provider-specific search found that EODHD **does list an Egyptian Exchange (EGX) exchange page**, with 277 active tickers and MIC shown as NILX: https://eodhd.com/exchange/EGX . Individual Egyptian ticker pages (for example https://eodhd.com/financial-summary/IBCT.EGX and https://eodhd.com/financial-summary/AMPI.EGX) explicitly advertise an EOD Historical Data package at USD 19.99/month for End-of-Day, Intraday and Live APIs. This is direct EODHD evidence that at least some EGX instruments have EOD product pages, and it supersedes any inference that EODHD has no Egypt listing.

However, it does **not** establish a free EOD entitlement. The free-plan marketing page advertises 20 calls/day and one year of history generally, but the Egyptian ticker pages route EOD access to the paid EOD package. The 277 active-ticker directory count is not a verified point-in-time EGX universe or proof that all 277 have complete daily OHLCV history. No API key or request was made.

**Updated decision:** EODHD is now a technically credible *paid EGX EOD candidate*, but remains excluded under the no-purchase rule. It is not a free-source solution on the evidence currently visible. The prior personal-use terms remain relevant only to usage classification; they do not make the EOD feed free or prove upstream exchange entitlement for this exact EGX dataset. If the owner later changes the no-purchase boundary, require written confirmation of Egypt EOD entitlement, exact coverage/history, adjusted vs raw OHLCV, API quotas, source provenance, and private retention/processing rights before any subscription.


### EODHD personal-use clarification — 2027-01-01

A further review of EODHD's own Help Center resolves the owner-only display question that remained open in the earlier assessment:

- The personal-use FAQ explicitly says that an individual's private research, backtesting, paper-trading system and automated calculations are covered by a personal plan, provided data and results are not provided to anyone else: https://eodhd.com/help/personal-use
- It explicitly permits private display to the subscriber on their own computer, phone and tablet. Displaying to anyone else, sharing, retransmission and redistribution remain prohibited.
- The plans FAQ confirms the Free plan offers 20 API calls/day and one year of EOD history, but does not identify Egypt/EGX as a guaranteed free entitlement or prove that the Egyptian ticker pages' EOD package is included: https://eodhd.com/help/plans
- The pricing page continues to advertise the EOD Historical tier at USD 19.99/month: https://eodhd.com/pricing

**Correction to the earlier blocker:** owner-only display is no longer an unresolved rights question for a qualifying personal plan; EODHD's published personal-use FAQ explicitly permits it. No separate written display permission is needed for that stated personal-use case. The remaining admission blocker is data entitlement and coverage: the free plan's generic global wording does not prove free EGX EOD availability, while Egyptian ticker pages advertise the paid EOD package. The source remains denied in the production registry until free EGX EOD entitlement, actual daily OHLCV access and sufficient universe/history coverage are established. No account, key, API call or purchase was made.


### EODHD free-plan whole-market quota assessment — 2027-01-01

The provider's current Help Center establishes a second, independent blocker to using EODHD Free as the daily full-EGX collector:

- Free plan: 20 API calls/day and one year of EOD history: https://eodhd.com/help/plans
- Whole-exchange Bulk API request: 100 API calls per exchange per day: https://eodhd.com/help/limits
- EODHD's EGX directory lists 277 active tickers: https://eodhd.com/exchange/EGX
- Egyptian individual ticker pages advertise the paid EOD package at USD 19.99/month.

The documented whole-exchange bulk route costs five times the entire free daily quota. A per-symbol approach would require more than 20 calls/day if each of the 277 active tickers needs its own request. Therefore, even before proving exact free EGX ticker entitlement or validating all OHLCV records, the published free quota cannot support the required daily full-market update. Do not integrate or poll this source under the current no-purchase policy.

**Rights-field correction:** EODHD's specific personal-use FAQ says owner-only display on the subscriber's own computer, phone and tablet is permitted, and says the FAQ reflects the terms. The terms page has broader wording prohibiting display; the FAQ provides the explicit narrow interpretation for the exact personal-use scenario. The registry now records owner-only display as allowed within that scope, while display to others and redistribution remain prohibited. This does not make the source eligible for collection: free whole-market daily access is still not viable.

No account was created, no API key was requested, no endpoint was called, and no paid plan was purchased.

### Additional EOD route comparison — SikaFinance and EGX.news — 2027-01-01

#### SikaFinance: manual CSV cross-check only

- The public SikaFinance download page for the EGX 30 index describes CSV fields containing code, date, open, high, low, close and traded volume.
- The download interface limits each requested date range to one month.
- The previously catalogued page is specifically the EGX 30 index page. A targeted search did not establish a corresponding Egypt-equity universe download/API or complete listed-equity coverage.
- No automated access, data retention, internal processing or owner-only display permission was established; the site's rights notice remains a blocker.

Decision: keep `sikafinance_egx_index_csv` as a manual index cross-check lead only. Do not treat it as an equity-price source or automate downloads.

Evidence: https://www.sikafinance.com/marches/download/EGXIDX.eg

#### EGX.news: technically closest automated EOD delivery, but paid and excluded

- The current catalogue advertises historic daily EOD CSV for 276 EGX stocks, full IPO-to-present adjusted daily series, priced at USD 1 per stock.
- It separately advertises automated daily delivery to the customer's own S3/S3-compatible bucket after market close. This is the first publicly documented candidate in this review that explicitly describes unattended EOD file delivery to customer-controlled storage.
- The public page does not state the recurring S3 automation fee or a complete data-retention/derived-data licence in the visible catalogue. Those terms would still need written confirmation.
- Even without those unresolved details, this is a paid dataset and the user policy prohibits purchases/subscriptions. It is therefore explicitly excluded from implementation and must not be used to justify an exception.

Decision: record as a technically relevant paid alternative only; no order, account, S3 bucket, credentials or contact was created.

Evidence: https://egx.news/en/our-data

**Current practical conclusion:** no newly reviewed free route meets all four conditions together: full EGX daily OHLCV coverage, automated post-close delivery, private retention/processing permission, and no payment. EGX.news appears to meet the automation/coverage shape but fails the no-payment constraint; SikaFinance provides a limited manual index CSV lead without established reuse rights.

### EGX0 and EGXAPI recheck — 2027-01-01

#### EGX0 public CSV downloads: personal-use boundary reconfirmed

Reviewed the live download page, current Terms of Use and methodology:
- https://www.egx0.com/data
- https://www.egx0.com/terms
- https://www.egx0.com/methodology

The download page offers individual-symbol daily/weekly/monthly OHLCV CSVs (including open, high, low, close and volume), plus market snapshot files, and states a personal-use allowance of up to 100 downloads per hour. This is a manually initiated download interface, not evidence of a permitted automated feed.

The current Terms of Use (last updated 2026-12-19) expressly say to use the service for personal purposes, not to scrape it with automated programs, and not to republish its data files. The methodology identifies the upstream source only as an unnamed commercial market-data provider. It also warns that missing bonus/right issue records may create false price moves, thinly traded stocks can show stale last prices, and published reports are not rewritten after later provider corrections.

**Decision:** EGX0 remains a manual personal-reference lead only. No scheduled collector, scraping, automated download, ingestion into the platform archive, user-facing redisplay or republication. The registry was refreshed to record the current terms date, lineage gap and methodology risks; all operational permissions remain denied.

#### EGXAPI free API claim: legal and data-contract gates remain open

Rechecked:
- https://egxapi.com/pricing/
- https://egxapi.com/docs/
- https://egxapi.com/legal/

The pricing page claims a free API, real-time market data and full historical bars. However, the legal page labels its Terms of Service a design draft and states that substantive clause text is placeholder wording pending counsel. The reviewed quickstart demonstrates authenticated account and paper-order calls, but does not establish a verifiable market-data bars schema, final OHLCV semantics, point-in-time EGX universe completeness, source provenance, or a completed data licence/retention grant.

**Decision:** keep EGXAPI blocked and unintegrated. Do not create an account, request credentials, call endpoints or ingest data until a final enforceable agreement and verifiable data contract/provenance are published and reviewed. A zero price claim is not permission to collect, retain or process market data.

**Updated source-gap conclusion:** neither candidate closes the daily full-universe ingestion gap. EGX0 explicitly prohibits automated scraping/republication and has undisclosed upstream lineage; EGXAPI's public legal terms remain placeholder draft text and its market-data contract is not independently verifiable. No credentials, account, download, endpoint call or external contact was made.

### Community GitHub EGX downloaders — software licences do not license Yahoo/TradingView data — 2027-01-01

Two public community projects were inspected at repository/file level rather than treated as price sources solely because their code is open-source.

#### essamanalyst/egx-data

- Repository metadata declares MIT for the application code. Its README describes a static browser application with a manually curated list of 35+ tickers, not the full point-in-time EGX universe.
- The README identifies Yahoo Finance as the data provider and corsproxy.io as the CORS relay. The inspected index.html confirms requests to Yahoo's chart endpoint are sent through that third-party proxy.
- The downloader emits OHLCV-shaped rows, but missing open/high/low values are coerced to zero (value || 0), which can turn absent fields into apparently valid numeric prices. Its timestamps are converted with UTC ISO formatting; session-date/time-zone handling needs separate validation.
- The MIT licence applies to the repository's software, not Yahoo Finance's underlying market data, Yahoo endpoint access, proxy service, or any EGX exchange-data rights. The README's 'up to 10 years' and '35+ companies' claims are project claims, not verified full-market coverage.

Decision: DO NOT reuse as a provider, adapter, or ingestion mechanism. The code may be a UI/export reference only after independent review; it does not close source provenance, rights, full-universe coverage, or robust OHLCV validation.

Evidence: https://github.com/essamanalyst/egx-data ; https://github.com/essamanalyst/egx-data/blob/main/README.md ; https://github.com/essamanalyst/egx-data/blob/main/LICENSE ; https://github.com/essamanalyst/egx-data/blob/main/index.html

#### mmabas77/egxpy

- Repository metadata declares MIT for the package code.
- Its README advertises historical daily/weekly/monthly and intraday EGX data, but the inspected egxpy/download.py imports tvDatafeed / TvDatafeedLive, queries TradingView using exchange EGX, and returns only the close series for daily/weekly/monthly retrieval. The intraday function also selects only close.
- The implementation is an unofficial TradingView access wrapper, not an independently licensed EGX data feed. It does not demonstrate a complete daily OHLCV schema, full point-in-time EGX universe, historical continuity, or permission for unattended collection/retention in this project.
- The code catches broad exceptions around stock iteration and continues, which can silently leave symbols missing; it is not a production-grade coverage proof.

Decision: DO NOT integrate or execute. MIT covers the software code, not TradingView's data, access mechanisms, or upstream exchange rights. Treat it as an implementation reference only, not a data source.

Evidence: https://github.com/mmabas77/egxpy ; https://github.com/mmabas77/egxpy/blob/main/README.md ; https://github.com/mmabas77/egxpy/blob/main/LICENSE ; https://github.com/mmabas77/egxpy/blob/main/egxpy/download.py

Cross-project conclusion: open-source EGX downloader code found in this review is an aggregation/access client over Yahoo Finance or TradingView, not a permissively licensed independent market-data dataset. No third-party code was copied, executed, installed, or integrated. No Yahoo/TradingView endpoints or CORS proxy were called. These projects do not change the source permission registry or close the EGX EOD ingestion gap.

### Public GitHub EGX30 CSV snapshot — M-Abdelmegeed/Project-EGX — 2027-01-01

- A public repository contains an EGX 30 Historical Data.csv file with 5,001 lines and index-level Date, Price, Open, High, Low, Volume and Change % fields. It is an index series, not individual listed-equity OHLCV or a full market archive.
- The repository metadata reports no detected licence. The repository README describes an LLM financial-advisor project and does not identify a verifiable primary source, data vendor, data-use grant, refresh cadence or correction policy for the CSV.
- The visible CSV rows are historical snapshots; their presence in a public repository does not establish permission for automated extraction, retention, processing or reuse in EGX Intelligence.

Decision: manual research reference only; do not ingest, mirror, automate or treat as a licensed index source. It does not close the per-security daily OHLCV gap. No file download, execution or integration was performed.

Evidence: https://github.com/M-Abdelmegeed/Project-EGX ; https://github.com/M-Abdelmegeed/Project-EGX/blob/main/EGX%20Stock%20data/EGX%2030%20Historical%20Data.csv ; https://github.com/M-Abdelmegeed/Project-EGX/blob/main/Readme.md


### Younit by EFG Hermes — official API/SDK review — 2027-01-01

- Official launch announcement: https://efgholding.com/en/media/news/YounitLaunch. EFG Hermes describes Younit as opening trading APIs, SDKs and market data to retail traders, developers and students, including analytics and application-building use cases.
- Official SDK repository: https://github.com/efg-hermes-younit/younit-python. Its repository licence is Apache 2.0; this applies to the SDK software and does not grant rights to the underlying market data.
- Authentication documented by the SDK requires an EFG Hermes ONE account with Younit enabled, a Trading ID and API key. No account was created, credentials requested, token obtained or endpoint called.
- The official market-data guide documents historical daily/weekly/monthly candles, current live prices and today's trade-tape candles. It explicitly says historical daily `open` is usually the previous session's close rather than the first trade; historical `close` is the last trade and is not necessarily the official EGX closing price. Today's trade-tape candles use first/last trade semantics. The reviewed docs do not establish a complete point-in-time universe export, historical continuity for every instrument, correction policy, or exact upstream data lineage.
- Public EFG Hermes ONE Terms and Conditions: https://www.efghermesone.com/TermsConditions. The copyright section says users undertake not to download any portion of EFG Data or copy, reproduce, republish, distribute or transmit it. The terms also reserve EFG/third-party ownership and grant only a limited platform-use licence. The public Younit launch announcement's developer positioning does not itself resolve this restriction for a separate unattended EGX Intelligence archive.
- No Younit-specific developer/data licence or written exception was found that explicitly authorizes this project's automated retrieval, private retention, internal processing, display or redistribution. The exact scope and interaction of the Younit API terms with the general EFG Hermes ONE terms therefore remain unresolved.

Decision: **NOT ADMITTED**. Keep all five operational permissions denied. Do not create an account, request Trading ID/API credentials, authenticate, call API endpoints, or ingest Younit data. Reconsider only after a current Younit-specific agreement or written authorization explicitly grants the exact project uses and confirms upstream provenance, coverage, correction handling and field semantics. The SDK may be studied as public software documentation, but no code was copied, installed or executed.

Evidence: https://github.com/efg-hermes-younit/younit-python ; https://github.com/efg-hermes-younit/younit-python/blob/master/LICENSE ; https://github.com/efg-hermes-younit/younit-python/blob/master/src/younit/guides/en/market-data.md ; https://www.efghermesone.com/TermsConditions ; https://efgholding.com/en/media/news/YounitLaunch


### Hugging Face CC0 Egypt stock-symbol metadata — secondary reference only — 2027-01-01

- Dataset: https://huggingface.co/datasets/kjhq/Egypt-Stock-Symbols-and-Metadata
- The dataset card declares CC0-1.0 and contains 251 rows with company name, ticker, market and sector fields. The card says it is updated weekly when changes occur.
- This is symbol/company metadata only; it contains no daily OHLCV, price history, session volume or corporate-event evidence. It therefore cannot close the EOD price-data gap.
- The publisher does not identify a primary source or describe an auditable point-in-time capture/provenance chain in the reviewed card. The 251-row count also differs from the 268-entry official EGX directory observation already recorded for 2026-12-29; the difference is not reconciled and may reflect timing, scope or omissions.

Decision: retain as a **CC0 secondary discovery/cross-check lead only**, not as the authoritative EGX universe or an identity-ledger source. Any future comparison must be reconciled against a retained official EGX directory capture and must preserve unresolved/extra rows rather than silently accepting the dataset's count. No dataset download, import or ingestion was performed.

Evidence: https://huggingface.co/datasets/kjhq/Egypt-Stock-Symbols-and-Metadata


### mekaweey/egx-data — public community full-market archive review — 2027-01-01

- Repository: https://github.com/mekaweey/egx-data. GitHub repository metadata reports `license=null`; the root contains no `LICENSE` file. The README calls the dataset/research code private despite the repository being publicly visible.
- README states the dataset was built 2026-10-06..10 from a TradingView account, with Yahoo cross-checks/FX fallback and FRED macro. It claims 271 symbols and daily/intraday data across several timeframes. The 2026-10-30 correction note claims 996,010 daily rows over 271 symbols and documents significant limitations: 423,295 rows have no true open, no opening-auction prints, no closing-auction ticks, incomplete bid/ask history, and several unresolved corporate-action and point-in-time coverage gaps.
- The verification note describes Yahoo cross-checks and identifies gaps tied to vendor corporate-action timing and stale Yahoo weeks. These are useful QA observations, not independent provenance or a data licence.
- A GitHub Release `delivery-2026-10-31` advertises a 197,356,452-byte ZIP with a published SHA-256 digest. It was not downloaded. Public repository/release access does not authorize copying or integrating the data.
- No explicit data licence, source-specific permission, or written authorization for automated collection, private retention, internal processing, display or redistribution was found. The upstream TradingView-account and Yahoo-derived data remain subject to their respective terms. The README's statement that no paid sources were used does not resolve rights.

Decision: **NOT ADMITTED**. Keep all five operational permissions denied. Do not download the release asset, mirror its files, run its scripts, or use it as a fallback feed. The README and correction note may inform independent QA design only; no data or code was copied, downloaded, imported or executed. Reconsider only if the publisher supplies a clear data licence and evidence of rights covering every upstream component and the exact intended uses.

Evidence: https://api.github.com/repos/mekaweey/egx-data ; https://github.com/mekaweey/egx-data/blob/main/README.md ; https://github.com/mekaweey/egx-data/blob/main/DATA_FIXES_2026_10_30.md ; https://github.com/mekaweey/egx-data/blob/main/docs/pack_docs/VERIFICATION.md ; https://github.com/mekaweey/egx-data/releases/tag/delivery-2026-10-31


### DataCedar terms and coverage recheck — 2027-01-01

- Current public terms are dated 2026-12-23: https://datacedar.com/terms. Section 4 grants a limited, revocable right to query and use data for internal research, analysis, model development, backtesting and trading, and to retain reasonable query results and derived analytics needed for those activities, provided derived results do not expose or enable reconstruction of substantial records.
- Section 5 expressly prohibits systematically acquiring, mirroring, reconstructing or maintaining a substitute for a substantial portion of the DataCedar archive; raw or substantially similar redistribution is prohibited. Normal cursor pagination for a bounded research query is allowed, but repeated pagination/automation whose purpose or practical effect is archive replication is not. Section 2 says a plan is query access, not bulk/offline/object-storage/database-replication/full-archive delivery unless a separate written order expressly grants it.
- Current EGX market page says 261 listings, variable per-symbol daily history, and no symbol begins before 2016. It says free Explorer gives one year of available daily bars and seven days of minute bars, with an API key. API docs state 3 symbols/request and 1 req/sec for Explorer, and warn that bars are for research/screening/backtesting, not official exchange feeds or regulatory records. Intraday can omit auction executions; daily bars are separately sourced and may differ in price and volume.
- This refines the earlier review: bounded internal research queries and reasonable query results/derived analytics are expressly permitted under the terms, subject to the plan and all other restrictions. It does **not** authorize the platform to collect the entire EGX universe every day, mirror the archive, maintain a substitute data feed, or expose raw/substantially similar records to users. Therefore it remains a bounded research-only candidate, not the project's full-universe unattended EOD ingestion source. No account/key was created and no endpoint was called.

Evidence: https://datacedar.com/terms ; https://datacedar.com/markets/egx ; https://datacedar.com/docs


### ICE EGX coverage confirmation — commercial route excluded — 2027-01-01

- ICE's official developer catalogue confirms Egyptian Exchange equities/ETFs, bonds and indices are available as real-time, delayed, EOD and historical data, with daily history shown from February 2012. Delivery routes include ICE Data API, ICE Data Files, ICE Consolidated Feed and ICE Consolidated History: https://developer.ice.com/fixed-income-data-services/catalog/egyptian-exchange-egx
- ICE describes normalized reference data, native exchange timestamps, instrument/market phase status and a bulk historical archive product. This confirms a mature licensed commercial distribution route exists for EGX historical market data, but does not establish free access or the project's personal-use entitlement.
- No pricing or free licence sufficient for this project was established from the public catalogue. No sales contact, account, trial, API, subscription or purchase was initiated.

Decision: keep `ICE_paid_products` explicitly excluded under the no-purchase boundary. This is a documented commercial fallback only if the owner later explicitly changes the cost constraint; it is not a current source candidate and does not close the free-source gap.



### labib2002/investor-egx — community pipeline source and rights review — 2027-01-01

- Repository: https://github.com/labib2002/investor-egx
- README describes a free-data EGX pipeline using TradingView scanner/TA for ticker discovery, fundamentals and analyst sentiment, and yfinance/Yahoo Finance for daily OHLCV. It reports 343 ticker rows (289 from TradingView and 55 from Yahoo ISIN search), but the two cohorts are not merged reliably because one is keyed by trading ticker and the other by ISIN.
- The README explicitly says Yahoo OHLC anomalies occur and no validation layer is applied; the full 343-ticker sweep is untested and rate-limit sensitive; Yahoo does not provide true intraday bars for EGX in the described workflow; and several source adapters swallow errors and return empty results.
- Inspected README, requirements.txt and pyproject.toml through GitHub. No LICENSE file was found at the inspected main-branch path. The README's statement that the pipeline is free does not establish permission to reuse Yahoo or TradingView data, and no upstream licence chain for automated collection, private retention, internal processing, display or redistribution was identified.
- No code was copied, installed or executed; no Yahoo/TradingView endpoint was called; no account, credentials or data were accessed.

Decision: **NOT ADMITTED**. Record as a community implementation/QA discovery lead only. Do not integrate its adapters or data. Any future reconsideration requires a clear software licence plus source-specific upstream permissions covering the exact project uses, and independent technical validation of ticker identity, OHLCV fields, corrections, session alignment, completeness and failure reporting.

Evidence: https://github.com/labib2002/investor-egx ; https://github.com/labib2002/investor-egx/blob/main/README.md ; https://github.com/labib2002/investor-egx/blob/main/requirements.txt ; https://github.com/labib2002/investor-egx/blob/main/pyproject.toml


### 7ashraf/borsa — open-source aggregator technical and rights assessment — 2027-01-01

Repository: https://github.com/7ashraf/borsa

Inspected the public MIT LICENSE, README, pyproject.toml, .env.example, DISCLAIMER.md, and these source files through GitHub:
- `src/borsa/fetchers/alpha_vantage.py`
- `src/borsa/fetchers/finnhub.py`
- `src/borsa/fetchers/yahoo.py`
- `src/borsa/main.py`
- `src/borsa/models.py`

Findings:
- The MIT licence applies to the borsa software. Its README and DISCLAIMER explicitly distinguish the software licence from market-data rights and place provider terms/rate limits/permitted use on the operator.
- The Alpha Vantage adapter calls `GLOBAL_QUOTE`, which returns a quote snapshot, not a historical daily OHLCV series.
- The Finnhub adapter calls `/quote`; its own model mapping sets volume to `null`. This is not a daily OHLCV archive.
- The optional Yahoo adapter uses `yfinance` to read a recent one-month history for quote calculation; Yahoo access is disabled by default in the example configuration and is described as unofficial. This does not establish rights for unattended full-universe collection, retention, processing or display.
- The inspected code does not establish a licensed, complete, historical per-security OHLCV source. A broad symbol catalog and provider failover do not prove provider coverage or full-market history.
- The repository is an alpha software reference and requires user-supplied provider keys for Alpha Vantage/Finnhub. No provider calls or keys were used in this review.

Decision: **NOT ADMITTED as a data source or production adapter**. Retain only as a software architecture reference for symbol normalization, attribution, provider health and failover patterns. Do not copy or enable its provider adapters for EGX Intelligence unless the upstream provider separately grants the exact collection, retention, processing and display rights and the technical contract is independently proven.

No repository code was installed or executed; no API key, account, endpoint, market data or external service was accessed.



### Alpha Vantage and Finnhub official coverage recheck — 2027-01-01

Official documentation reviewed:
- Alpha Vantage API docs: https://www.alphavantage.co/documentation/
- Alpha Vantage support/quota: https://www.alphavantage.co/support/
- Finnhub API docs: https://api.finnhub.io/docs/api
- Finnhub market-data pricing: https://finnhub.io/pricing-stock-api-market-data and https://www.finnhub.io/pricing

Findings:
- Alpha Vantage documents `TIME_SERIES_DAILY` as global daily OHLCV and gives sample venues such as US, London, Toronto, Germany, India and China. The reviewed docs do not identify EGX or establish an Egyptian venue suffix/mapping. The free tier is 25 requests/day; compact daily history is 100 points, while full history is premium. The existence of a global API is not proof of EGX coverage or project-specific collection/retention/display rights. No EGX symbol was queried.
- Finnhub documentation states international real-time stock quotes require Enterprise. Its stock-candle OHLCV endpoint is marked Premium. Published international OHLC pricing lists TSX, LSE, Euronext and Deutsche Börse, not EGX; the free plan is US-focused. No free EGX OHLCV entitlement is demonstrated.
- No account, key, API request, test symbol lookup or data retrieval was performed.

Decision: both remain **NOT ADMITTED** for EGX Intelligence's unattended full-universe daily OHLCV. Alpha Vantage is an unverified venue-coverage lead with a restrictive free quota and premium full history; Finnhub's published plan/market coverage excludes a demonstrated free EGX OHLCV path. Keep all five operational permissions denied until exact EGX coverage and written rights for automated retrieval, retention, internal processing, display and redistribution are established.


## Control Center session-coverage integration — 2027-01-01

- Wired the per-session coverage reconciler output into `build-control-center.mjs` as a dedicated `session_coverage` gate and exposed a `--session-coverage` input.
- Added it as an explicit dependency of `price_history` and the top-level `control_center` capability. The report exposes active-universe OHLCV bar coverage separately from session-classification coverage, plus valid bars, separately evidenced no-trade/halt rows and unresolved provider-missing instruments.
- The gate accepts only structurally consistent `PROVISIONAL_NOT_ADMITTED` reconciler output and deliberately reports `review_required`, including for a 100% synthetic fixture. Missing or malformed coverage remains `unknown`; no coverage percentage can grant source rights or market-data admission.
- Corrected the central bundle document from 15 to 19 required artifacts and added the four newer research/governance artifacts to its inventory.
- CI on head `c0adf4e939c6304303c7e423937d00a34942423d`: Control Center syntax and fail-closed tests passed; session-coverage reconciler syntax and tests passed; all listed PR validation workflows completed successfully. The full-history research and Control Center artifact build remained skipped by the independent source-rights gate. At that commit, Mubasher was still an `UNKNOWN_SOURCE` and TradingView was prohibited for collection/storage/processing, with display denied. The subsequent registry update adds an explicit denied Mubasher decision; the new head's CI must confirm the updated evaluator output.
- This is a wiring and diagnostic improvement only. No source permission changed, no historical dataset was checked out or processed, and no provider access, deployment or merge occurred.


## Mubasher rights and coverage recheck — 2027-01-01

- Mubasher Info official Terms of Use permit downloading only some content for personal use, prohibit reproduction/publication/distribution without source attribution, prohibit altering downloaded content, and state that downloading does not grant intellectual-property rights. Its public page states market data is delayed by 15 minutes.
- A separate Mubasher Capital customer agreement says service information is limited to the customer's own Trading Account and prohibits automated access unless the relevant software/application is approved in writing. This agreement is recorded only as contextual evidence; it is not assumed to govern Mubasher Info's public website.
- Public Mubasher Info descriptions advertise market data and investor tools, but do not establish a complete full-universe historical OHLCV API contract, unattended retrieval entitlement, or permission for a separate EGX Intelligence research platform.
- Added explicit `mubasher` entries to source-permissions, free-market-data-sources and update-status registries. All five project uses remain denied pending written authorization; no provider account, login, API, app session, data request, download or external contact occurred.
- This resolves the previous `UNKNOWN_SOURCE` registry error with an explicit rights decision; it does not admit Mubasher as an ingestion source.


## SikaFinance EGX historical CSV recheck — 2027-01-01

- The inspected SikaFinance download page is specifically titled for EGX 30 EGYPT (EGXIDX.eg). It advertises a CSV with code, date, open, high, low, close and volume, but caps each download to one month.
- The page exposes login/create-account controls and a copyright notice. No applicable terms or licence granting automated collection, durable retention, internal processing, display or redistribution were located in the reviewed page.
- This is index-only evidence, not proof of per-stock or full-universe daily OHLCV coverage. No login, CSV download, endpoint call or data retrieval was performed.
- Added sikafinance_egx_index_history to the three source registries with all five project uses denied pending explicit rights and a wider data contract. Decision: NOT ADMITTED; manual reference only.


## DataCedar bounded research adapter — 2027-01-01

- Rechecked the current official DataCedar terms (updated 2026-12-23), EGX market page and v3 API reference. Section 4 permits internal research, analysis, model development and backtesting, including retaining reasonable query results and derived analytics. Section 5 prohibits systematic archive acquisition/replication and raw or substantially similar redistribution; normal cursor pagination for a bounded query is permitted. The Explorer plan is free/no card, with one year of daily history, seven days of minute history, three symbols per request and a published one-request-per-second limit. The EGX directory contains 261 symbol pages, but daily history varies by symbol and does not guarantee full coverage.
- Added `scripts/datacedar-bounded-research.mjs`: a one-shot, user-initiated, daily-raw-bars query for exactly one explicitly named EGX symbol over at most 365 days. Although the general v3 API reference documents a batch endpoint, the EGX-specific page still says one call per symbol; the adapter therefore uses the single-symbol route until EGX batch support is clarified. It makes exactly one API request, does not enumerate the exchange universe, does not paginate or retry, validates per-row symbol identity, OHLCV values and timestamps, and writes the result only to stdout. The adapter does not publish or persist raw data in the repository.
- Added synthetic-only tests for single-symbol scope/identity, duplicate and multi-symbol rejection, the free-plan time window, future dates, missing key, pagination refusal, lossless volume validation and OHLC integrity. Added both checks to the standard validation workflow.
- This is a bounded internal research route under the published terms, not a full-universe EOD source and not a substitute for the central ingestion source-rights gate. The main `datacedar_free` registry permissions remain denied for unattended platform collection/storage/processing and all display/redistribution; no project-wide permission was opened.
- No DataCedar account or API key was created, no external API request was made, no raw data was retrieved, and no paid plan or add-on was activated. Live validation awaits an owner-created Explorer key supplied at runtime as `DATACEDAR_API_KEY`.
