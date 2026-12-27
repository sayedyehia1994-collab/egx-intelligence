# EGX Intelligence — External Data Source Acquisition & Qualification Plan

**Status:** research/procurement plan; no external provider is yet production-approved by this document.  
**Created:** 2026-12-27  
**Branch:** research/data-source-acquisition-plan

## 1. Objective

Qualify additional primary and independent data sources to strengthen the platform's Egyptian-market data foundation. Preserve all existing snapshots and pipelines. Do not replace, overwrite, silently repair, or merge legacy data until a source passes the admission and reconciliation gates below.

This is an acquisition and validation plan, not a live vendor integration. Public documentation does not establish a right to use, store, derive from, or redistribute a provider's data.

## 2. Existing baseline to preserve

The current repository contains an immutable imported reference snapshot at `data/legacy-snapshot/`, identified as `legacy-main-2026-12-24`. Its manifest records eight files: status, market summary, screener, signals, patterns, fundamentals, levels, and probability. The screener snapshot contains 299 rows according to the legacy audit; the snapshot is historical, not a live feed.

Keep these files byte-for-byte unchanged. New acquisitions must be stored separately under a future versioned raw-data location, with a manifest and checksums. The old `egx-screener-site` repository remains untouched.

## 3. Candidate source register

### A. EGID — first commercial enquiry for market data

Public evidence:
- EGID describes itself as a wholly owned EGX subsidiary and authorized EGX market-data provider: https://www.egidegypt.com/
- Market-data services page: https://egidegypt.com/market-data.html
- Public API/Swagger portal: https://ticker.egidegypt.com/index.html

The public API catalogue exposes candidate operations including `GetSymbolHistory`, `GetSymbolsChartByDateRange`, `GetAllSymbolsChartByDateRange`, `GetIndexHistory`, `GetAllSectorsIndexHist`, `GetSymbolTrades`, `GetMarketWatchForSymbol`, `GetEGXINDICESDETAILS`, and reference/sector operations. These endpoint names are discovery evidence only. Do not assume public Swagger means unauthenticated access, complete history, free access, stable API availability, or redistribution rights.

Request from EGID:
1. Full daily OHLCV history for all currently listed and delisted instruments, including instrument status history and symbol/ISIN mapping.
2. Exact coverage start/end by instrument, including gaps and suspensions.
3. Raw versus adjusted price basis; adjustment factors and corporate-action event history.
4. Index and sector history, constituent membership history, and calculation methodology.
5. Delivery formats, API limits, update SLA, correction policy, historical restatement policy.
6. Written license covering storage, derived analytics, backtesting, website display, user access, and redistribution (each separately).
7. A representative sample with source timestamps and field dictionary.

### B. ICE — independent institutional market-data cross-check

Public product specification: https://developer.ice.com/fixed-income-data-services/catalog/egyptian-exchange-egx

ICE advertises EGX daily, end-of-day, real-time/delayed and historical coverage, with a stated history start of February 2012. It also describes instrument identifiers, trading status, market phases, native timestamps, and historical delivery products. Actual symbol-level history and field availability require a coverage report and sample; product-page claims are not a guarantee that every EGX instrument has every field for the entire period.

Request:
- daily OHLCV and, if commercially practical, intraday/tick samples;
- per-symbol coverage and delisted-instrument support;
- raw/adjusted basis and corporate-action treatment;
- native EGX timestamps, currency, volume units, corrections and status flags;
- licensing for internal research, derived metrics, public display and redistribution.

### C. MIST — financial statements, disclosures and event cross-check

Public product description: https://www.mist-net.com/EGX-Information-Products.aspx

MIST advertises an XML data feed containing market data, technical data, financial news, corporate news, insider actions/trades, financial statements, company announcements and audit reports. Its product page also describes an IR service containing listed-company data. This is a promising candidate for financial/disclosure workflow evaluation, but public material does not establish full historical depth, exact statement coverage, machine-readable line-item detail, or point-in-time publication timestamps.

Request:
- consolidated and standalone statements, all statement types, notes and auditor reports;
- original Arabic documents and any structured line-item feed;
- publication/receipt timestamps, restatement/version history, period end, currency and units;
- corporate-action and insider-event histories;
- ticker/ISIN mapping and delisted issuer coverage;
- XML schema, sample payloads, update cadence, correction policy and written license.

### D. EGX official site — authoritative issuer and exchange evidence

Public listed-stock directory: https://beta.egx.com.eg/en/listed/stocks

Use official EGX disclosures, issuer notices, monthly/quarterly reports, listed-company records and index methodology as primary evidence for issuer identity, listing status, corporate actions, announcements and methodology. Official web pages and PDFs may require controlled retrieval and manual/source-specific parsing; do not treat every page as a bulk API.

### E. CBE — macroeconomic context

Historical exchange-rate page: https://www.cbe.org.eg/en/economic-research/statistics/cbe-exchange-rates/historical-data

Use for official historical exchange rates and other relevant macro series where available. Store the observation date separately from publication/release date, and retain series definition and unit.

### F. EGX.news and DataCedar — secondary candidates

- https://www.egx.news/en/our-data
- https://datacedar.com/markets/egx

Keep as secondary candidates only until samples establish per-symbol coverage, provenance, adjustment basis, correction policy, historical depth, and licensing. Do not use marketing statements as validation evidence.

## 4. Non-negotiable admission contract

Every acquired dataset must carry:
- provider ID and product/feed name;
- immutable raw-file or response reference and SHA-256 checksum;
- retrieval timestamp (UTC) and provider publication/update timestamp when available;
- exchange session/observation date and native timezone;
- canonical instrument ID only after exchange/ISIN verification, plus original provider symbol;
- field dictionary, units, currency, frequency and schema version;
- raw/adjusted/unknown price basis, including adjustment methodology;
- license status and allowed use cases;
- source correction/version metadata where available.

Missing, zero, not applicable, stale, suspended and not supplied are separate states. Never infer zero from a blank. Never join by company display name alone.

## 5. Reconciliation tests

### Daily market bars
- expected-session coverage against a documented EGX calendar;
- duplicate instrument/date records and duplicate timestamps;
- OHLC invariants, positive prices, non-negative volume and turnover;
- source-to-source absolute and relative price differences;
- exact volume comparison with explicit unit conversion only;
- missing sessions, stale records, suspensions and no-trade sessions;
- open-price semantics (actual open versus previous-close proxy);
- raw/adjusted basis consistency.

### Corporate actions
- reconcile instrument identity, event type, announcement date, record date, ex-date/effective date, ratio, subscription terms and cash amount to EGX/company primary documents;
- distinguish cash dividends, stock dividends, splits, rights issues, capital decreases, demergers and other events;
- do not apply generic adjustment factors;
- retain unresolved events in quarantine; no automatic price adjustment.

### Financial statements
- distinguish consolidated and standalone;
- preserve original reported labels, signs, units and currency;
- capture fiscal period, comparative period, publication timestamp, auditor status and restatement version;
- independently recompute balance-sheet equation and cash-flow arithmetic where applicable;
- retain dashes/blank disclosures as unavailable, not numeric zero;
- compare provider fields with original company/EGX filings.

### Point-in-time and universe integrity
- retain historical listed, suspended, delisted and renamed instruments;
- reconstruct ticker/ISIN/security identity over time;
- use the earliest verifiable publication/availability timestamp in backtests;
- prevent current constituents or later-restated statements from leaking into historical observations.

## 6. Pilot design

Do not start with the entire universe. Select a deliberately varied pilot:
- large, liquid names;
- mid-cap names;
- thinly traded names;
- instruments with known splits, stock dividends or rights issues;
- at least one delisted/renamed security with available official evidence.

The sample must be chosen from the existing inventory and official event register, not selected only because a provider has clean data for it. Request overlapping dates from EGID and ICE for market bars, and overlapping statement/disclosure examples from MIST and official EGX/issuer filings.

## 7. Scorecard and decision gates

Score each provider separately by dataset class; do not force one overall winner.

| Dimension | Required evidence |
|---|---|
| Coverage | Per-instrument start/end dates, missing-session rates, delisted coverage |
| Accuracy | Exact/near-exact OHLCV reconciliation and documented tolerances |
| Corporate actions | Event completeness, correct terms/dates, adjustment transparency |
| Financial statements | Statement/issuer coverage, consolidated/standalone, notes, source fidelity |
| Point-in-time | Publication timestamps and restatement/version history |
| Provenance | Raw payload, source identifiers, reproducibility |
| Operations | API stability, SLA, rate limits, corrections and support |
| Legal | Written storage, analysis, display and redistribution permissions |
| Cost | Setup, subscription, history backfill, API and redistribution fees |

Decision states:
- `candidate`: publicly identified, not yet tested;
- `sample_received`: sample and documentation received;
- `research_qualified`: passed defined data tests for a specific dataset class;
- `production_licensed`: written license and operational requirements approved;
- `rejected_or_limited`: failed or incomplete, with reasons recorded.

No provider is production-approved merely because it is official, paid, or widely used. EGX/EGID is the preferred first enquiry for market data; ICE is the independent cross-check; MIST is the financial/disclosure candidate. This is a procurement priority, not a pre-judged quality verdict.

## 8. Rollout sequence

1. Freeze and checksum current legacy snapshot.
2. Request product sheets, sample files, field dictionaries, per-symbol coverage, and license terms from EGID, ICE and MIST.
3. Build a pilot source-to-source comparison report without changing production inputs.
4. Qualify each source separately for prices, corporate actions, statements and macro series.
5. Import only licensed, validated data to a separate immutable raw layer.
6. Normalize into a versioned analytical layer with full lineage.
7. Rebuild indicators, fundamental metrics, behavioral fingerprint and backtests only after the relevant source gates pass.
8. Compare old and new results; publish differences and exclusions.
9. Keep legacy data available for audit. Replace a legacy field/window only after evidence-based approval.

## 9. Explicit safeguards

- No credentials, tokens, paid API calls, or scraping of restricted endpoints are assumed.
- No automated data correction, corporate-action adjustment, imputation, or silent overwrite.
- No deployment, production feed switch, or trading-signal activation is authorized by this plan.
- Do not commit vendor sample payloads or credentials to the public repository unless the license explicitly permits it.
- A successful internal parity test is not proof of external source accuracy.
- If data quality or license status is unresolved, fail closed and mark the affected window ineligible.


## 10. Free-only source research (2026-12-27)

**Hard budget constraint:** EGX Intelligence must not incur any data-provider subscription, paid API, purchase, or other data-access charge. Evaluate only genuinely free access. If a free source is not legally usable for the intended platform workflow or fails quality checks, retain the legacy snapshot and existing approved sources. Do not request payment approval.

### Findings and disposition

| Candidate | Publicly stated free access | Findings / limitations | Current disposition |
|---|---|---|---|
| EGX0 CSV archive — https://www.egx0.com/data | Free CSV downloads, no sign-up; single-stock OHLCV/dividends and ready-made market files | Its terms updated 2026-12-19 restrict use to personal purposes, prohibit automated scraping, and prohibit republishing its data files. The site also says prices may be delayed/incomplete/wrong and are post-session closes. | **Do not ingest, automate, or republish** in EGX Intelligence. It is not a permitted platform data feed under the published terms. |
| EGXAPI — https://egxapi.com/pricing/ | Claims EGP 0, full API, real-time data and full historical bars | The legal page explicitly labels its Terms of Service a design draft with placeholder wording pending counsel. The docs require account/API key; independent data provenance, exchange authorization, coverage, and usable data licence are not established by the reviewed pages. | **Quarantined / not approved.** A free price claim alone is insufficient; no credentials or integration. |
| TradeGlob — https://github.com/ibrasonic/TradeGlob | MIT-licensed software; supports EGX symbols through TradingView | The repository documents TradingView-backed fetching and optional account authentication. MIT covers the software code, not the underlying market data. No redistribution/data-use licence was established; upstream access is not an official public API contract. | **Do not use as production ingestion.** Could inspect code as software, but no automated collection or redistribution of upstream data. |
| egxpy — https://github.com/mmabas77/egxpy | Open-source MIT project and free downloader interface | Project page says it can download intraday/daily/weekly/monthly EGX data, but the reviewed public README does not establish a data-source licence, symbol coverage, historical depth, or provenance guarantees. MIT code licence does not license upstream data. | **Research-only code candidate; not a data source approval.** Inspect source before any execution. |
| Public GitHub EGX CSV repositories | Public files are viewable/downloadable | Located examples are index series (EGX30/EGX100), not a verified full security-level OHLCV universe. Data origin, completeness, adjustments, timestamps and redistribution rights are not established merely by repository visibility or an MIT code licence. | **Cross-check only after provenance/licence review; not production data.** |
| Yahoo Finance / yfinance wrappers | Public website and unofficial community wrappers | Yahoo's help page says information from Yahoo Finance must not be redistributed. Third-party wrappers are not an official public finance API; some repositories explicitly warn that Yahoo support is unofficial. | **Exclude from platform data ingestion and redistribution.** |
| DataCedar free tier — https://datacedar.com/markets/egx | Publicly states free API key, one year of available daily bars and seven days of available minute bars | Requires account/API key; daily start date varies by symbol; minute data is not backfilled. A free tier does not establish permission to redistribute/display data in the platform; terms and licence need review. | **Optional future evaluation only if no payment is involved and terms explicitly permit the intended use.** No account or integration created. |
| Official EGX disclosures — https://beta.egx.com.eg/en/listed/stocks | Public issuer/exchange information and notices | Strong primary evidence for issuer identity, listing status, announcements and corporate actions; public visibility does not by itself prove a bulk OHLCV API or unrestricted automated reuse. | **Use as primary manual verification evidence; automate only where permitted and technically documented.** |
| CBE historical data — https://www.cbe.org.eg/en/economic-research/statistics/cbe-exchange-rates/historical-data | Public historical FX/macro information | Useful for macro/FX context, not a replacement for stock OHLCV. Preserve observation and publication dates; verify reuse conditions per dataset. | **Free macro-data candidate, separate from market-price feed.** |

### Immediate free-only engineering path

1. Preserve the legacy price and fundamentals snapshots exactly as they are.
2. Use EGX official disclosures and issuer reports as primary evidence to verify corporate actions, security identity, and financial statement facts, subject to the relevant reuse terms.
3. Use CBE public historical series only for macro/FX context, with source and date lineage.
4. Inspect open-source downloader code for implementation ideas only; do not equate an MIT code licence with a data licence.
5. Do not automate EGX0 downloads, use unofficial Yahoo/TradingView endpoints, or ingest third-party GitHub CSVs until the relevant upstream rights and provenance are established.
6. If no free source grants sufficient rights and quality, continue using the legacy data. This is an acceptable outcome, not a project failure.

### Qualification rule

A source is not admitted because it is labelled "free", "open source", "official", or "real-time". It must pass all of: (a) no-cost access, (b) explicit permission for the exact intended use (internal analysis, automated retrieval, storage, derived analytics, display, redistribution as applicable), (c) source-level provenance and coverage, (d) reproducible quality checks, and (e) no dependency on paid credentials or a trial that later bills. Unknown rights or provenance mean **not approved**.
