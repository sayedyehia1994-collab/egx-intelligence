# EGX Intelligence — Platform execution priorities

**Assessment date:** 29 December 2026  
**Scope:** Full platform: source access, data history, identity, corporate actions, analysis engines, research validity, interface and operational controls.  
**Status:** Evidence-based engineering priorities; not a production-readiness claim.

## Executive decision

The platform's highest-risk gap is not a missing indicator or dashboard. It is the absence of an admitted, rights-cleared, point-in-time market-data foundation covering the full EGX universe. The current research engines can calculate on supplied arrays, but they cannot turn an incomplete, stale, identity-uncertain or unlicensed archive into reliable decision evidence.

No new technical indicator, strategy score or chart control should be promoted ahead of this foundation.

## P0 — Blocking foundations

### 1. Source rights and permitted access

**Observed state**
- The independent source-permission registry contains 11 sources and zero approved uses.
- The EGX beta website currently exposes a public market summary, index values, a price ticker, most-active stocks and issuer disclosures for manual review. This is evidence that official information is publicly viewable, not permission to automate collection, store, process, display or redistribute it. EGX, FRA, MCDR and issuer primary-source rights for those uses remain unverified.
- EGX0 offers free CSV downloads for individual OHLCV histories and market snapshots, but its terms restrict use to personal purposes and explicitly prohibit automated scraping and republication. Its methodology says the underlying closing prices, dividends, splits and symbol lists come from an unnamed commercial market-data provider. It is therefore a manual personal-reference lead only, not a platform ingestion source; the upstream provider and rights chain are not disclosed.
- Yahoo Finance terms prohibit automated collection without express prior permission and restrict using Yahoo material to create databases, archives, data feeds or competing substitutes. The open-source `yfinance` wrapper does not grant rights to Yahoo's underlying data.
- TradingView's published terms prohibit automated extraction without express prior written consent and restrict non-display machine processing, dataset creation and competing products. Display-only chart access is not permission to feed the platform's research engines.
- SikaFinance exposes a downloadable historical CSV page for the EGX 30 index with OHLCV fields and a one-month maximum request window. This is an index-only lead, not verified per-equity coverage; no data-reuse or automation licence was located and the page states all rights reserved, so all project permissions remain denied.
- Public GitHub EGX projects are not data licences. The inspected `egxpy` repository uses unofficial Yahoo Finance endpoints and a CORS proxy; the MIT licence applies to its code, not Yahoo's market data. Another inspected project describes scraping TradingView. Static CSV repositories often do not document upstream provenance or data rights. None is admitted as a production data source.
- DataCedar's 23 December 2026 terms allow reasonable bounded internal research queries and derived analytics, but prohibit substantial archive replication and raw/substantially similar redistribution. Its current EGX coverage page lists 261 directory entries yet reports only 3 of 261 with enough recent daily prices for a full page; free Explorer is limited to 3 symbols/request, 1 request/second, one year of daily history and 7 days of minute history. The project keeps all DataCedar permission keys denied pending explicit scope approval; it is not a full-universe source or a platform raw-data feed.
- EGID is an official distribution route, but its relevant products are commercial and excluded from the no-paid-subscriptions plan unless that requirement is explicitly changed.
- TradingView and Mubasher are not approved sources in the current free-first source registry; absence from the registry is not permission.

**Acceptance**
- Obtain a free/open official access route or written permission that covers each intended use.
- Record exact source terms/version, evidence URL, review timestamp and scope in the independent permission registry.
- Keep each source/use decision independent. A denied provider must not block a different permitted provider.
- Never infer rights from public visibility, an HTTP response, a free API key or a successful parser.

### 2. Source-isolated refresh and run accounting

**Observed state**
- No live provider adapter or scheduled collector is connected.
- The source-refresh orchestrator now runs adapters sequentially, blocks denied sources before invocation, isolates provider failures, and reports partial outcomes without false success.
- The actual permission registry currently blocks all source adapters.

**Acceptance**
- Add adapters only after source-specific permissions pass.
- Maintain per-source retry limits, rate limits, last success, last attempt, requested session, missing instruments and error codes.
- A single provider failure must never abort other permitted providers.
- A refresh is complete only when every required source/session/instrument passes; partial data must remain explicitly partial.

### 3. Point-in-time instrument identity and provenance

**Observed state**
- The current identity gate reports zero verified canonical instrument IDs among 299 imported source symbols.
- The official EGX beta currently shows a 268-entry listed-instrument directory and daily historical observations for the EGX30-TR index. These are useful manual reference surfaces, but neither proves a complete per-equity OHLCV archive, repeatable capture rights, or original-byte retention. Automated collection and storage remain closed.
- Metadata-only ticker/ISIN matching is insufficient for historical replay.

**Acceptance**
- Capture the complete official directory through an approved method; retain original bytes and SHA-256.
- Build an effective-dated and knowledge-dated ledger for current, renamed, suspended, delisted and newly listed instruments.
- Verify the retained original bytes independently against every ledger record.
- Join prices, statements and events only by exact canonical identity valid for both the market session and the decision-time knowledge boundary.
- Missing or conflicting identity must abstain; never infer from company names.

### 4. Complete historical OHLCV and session coverage

**Observed state**
- The legacy archive quality snapshot covers 264 ticker histories: 96 pass, 145 review and 23 blocked. A quality pass alone does not establish source rights, correct corporate-action basis or point-in-time universe membership.
- Technical parity snapshot: 299 screener rows for 2026-12-28; 262 histories stale, 36 historical files missing, one blocked, and zero same-as-of price matches.
- The current platform's deployed data directory contains imported summary snapshots, not an admitted, full-universe OHLCV session store.

**Acceptance**
- Build a complete exchange-session calendar and bounded catch-up for every expected session after an outage.
- Preserve raw source payloads immutably; normalize into separate versioned records.
- Reconcile expected vs received instruments per session, including zero-trade and suspended states.
- Distinguish missing sessions from weekends/holidays.
- Require same-session source parity before technical calculations or historical research.
- Keep delisted and suspended instruments in the point-in-time universe where evidence permits.

### 5. Corporate actions and price-basis integrity

**Observed state**
- Seven corporate-action events are registered; zero are adjustment-ready.
- Automatic historical adjustment remains disabled.
- Several issuer-event cases have unresolved source evidence, overlapping windows or price-basis questions.

**Acceptance**
- Model announcement, approval, subscription, allocation, capital registration, ex-date/effective session and first tradable session as separate milestones.
- Verify terms and source bytes against EGX/FRA/MCDR/issuer primary evidence.
- Preserve raw and adjusted series separately with explicit vendor basis.
- Never apply a price adjustment from a headline, approximate date or unverified ratio.

## P1 — Research validity after P0 data gates

### 6. Historical session selector and point-in-time recalculation

**Current interface limitation**
- The technical-research page is an audit/status page; it does not yet run a per-stock historical analysis from an admitted OHLCV store.
- Adding a date picker before the data store exists would create a control that cannot truthfully recalculate the analysis.

**Acceptance**
- Once admitted session bars exist, add ticker, start/end session and analysis-horizon controls.
- Recompute every indicator using only observations available by the selected cutoff.
- Display selected session, last available bar, missing coverage, price basis, calculation version and lookback warm-up.
- Test prefix invariance and future-data leakage for every horizon.
- Keep unsupported intervals disabled rather than fabricating bars.

### 7. Statistical confirmation and strategy research

**Observed state**
- 66 primary technical feature/horizon tests produced zero Benjamini–Hochberg FDR passes.
- 24 current strategy configurations had negative gross price-only expectancy and profit factor below one.
- The 2024–2026 period has already been inspected; there is no independent untouched second holdout.

**Acceptance**
- Preserve the immutable trial registry, including abandoned variants.
- Freeze a genuinely future untouched holdout before new tuning.
- Use purged/embargoed validation and aligned trial-return matrices before CPCV/PBO/DSR claims.
- Add dependence-aware inference, block-bootstrap confidence intervals and placebo/falsification tests.
- Do not present current candidates as validated signals.

### 8. Fundamental coverage and comparability

**Observed state**
- Four FY2025 source-backed statement bundles (ETRS, TMGH, FWRY, BONY) are present, all with review status due to unresolved flags.
- No current issuer bundle passes the integrated market-wide quality gate.

**Acceptance**
- Expand source-backed coverage without filling missing values by estimation.
- Preserve reporting period, consolidation basis, currency, units, audit status and original document provenance.
- Reconcile balance sheet, income statement and cash flow before peer comparisons.
- Keep ratios unavailable when their denominators or source periods are not comparable.

## P2 — Decision assurance and interface polish

- Evidence lineage and source-vintage drill-down for every displayed metric.
- Unknowns/conflicts register and explicit abstention reasons.
- Liquidity, fees, spread, impact, concentration and tail-risk propagation.
- Compare any candidate with cash and no-change/current-portfolio alternatives.
- Alerts for stale sources, identity changes, corporate-action conflicts, corrections and coverage drops.
- Clear separation between research observations, eligible-for-human-review results and any future production approval.

## Delivery order

1. Complete and validate source-permission, data-contract and data-centre controls.
2. Complete point-in-time data admission and independent source refresh orchestration.
3. Secure at least one permitted free/open primary data route; add source adapters one by one.
4. Capture and verify the complete official instrument directory and historical membership.
5. Build session history and same-session OHLCV coverage; reconcile corporate actions and price basis.
6. Connect the historical analysis engine to admitted bars.
7. Add date/horizon controls and no-lookahead recalculation.
8. Resume statistical research only on the admitted point-in-time dataset.
9. Promote decision-assurance and interface layers after their upstream evidence gates pass.

## No-go conditions

Production use remains blocked while any required source permission is unknown, canonical identity is unverified, source bytes are not retained/verified, session coverage is incomplete, corporate-action basis is unresolved, statistical results fail the declared inference procedure, or a holdout has been inspected during tuning.

Passing a code test proves only that the tested contract behaves as specified. It does not prove that a source is licensed, an archive is complete, a factor predicts returns, or a stock should be bought.

## Source coverage recheck — 2027-01-01

### DataCedar: bounded research candidate, not a full-universe ingestion source

The current EGX landing page lists 261 symbol pages and states that daily history availability varies by symbol; the EGX-specific API instructions say one call per symbol. The general v3 API documentation separately describes a multi-symbol bars endpoint with Explorer capped at three symbols per request. Because the EGX page explicitly says one call per symbol, batch eligibility for EGX is unresolved and must not be assumed.

The general API response contract is technically useful for future adapter design: daily rows expose `ts_ms` (UTC epoch milliseconds), OHLC, volume, adjustment basis, and metadata including currency, timezone, symbol identity and request timestamp. Daily bars are fetched separately from minute bars and may differ in prices and volume; minute coverage can omit auctions and is not guaranteed to be delayed by a fixed interval.

The current Terms of Service (updated 2026-12-23) allow bounded internal research queries and reasonable retained query results/derived analytics, but prohibit systematically acquiring, mirroring, reconstructing or maintaining a substitute for a substantial portion of the archive. The terms explicitly say that normal pagination over a bounded research query is allowed, but automation whose practical effect is archive replication is not. Therefore the full EGX daily universe cannot be populated from this tier under the published terms without a separate written order. Keep the project permission registry closed for full-universe collection/storage/processing; do not treat the no-card API key as a data-ingestion licence.

Evidence:
- https://datacedar.com/markets/egx
- https://datacedar.com/docs
- https://datacedar.com/terms

### EOD Historical Data: EGX exists, but free whole-market quota is insufficient

EODHD's EGX exchange directory lists 277 active tickers and identifies the venue as EGX/NILX. The published free plan is limited to 20 API calls per day and one year of EOD history. Its documentation lists a whole-exchange Bulk EOD request at 100 calls per exchange per day, which exceeds the free daily quota; per-symbol requests for 277 tickers would also exceed the quota if one request is required per symbol. EODHD's individual EGX ticker pages advertise the EOD Historical package at USD 19.99/month. That paid route remains excluded.

EODHD's personal-use FAQ permits one person's private research, storage, automated calculations and owner-only display on their own devices, while prohibiting display/access to others and business/product use. This is not a licence for a shared/public EGX Intelligence platform. No account, API key, data request or purchase was made.

Evidence:
- https://eodhd.com/exchange/EGX
- https://eodhd.com/lp/historical-eod-api
- https://eodhd.com/pricing
- https://eodhd.com/help/personal-use
- https://eodhd.com/help/plans

### Universe-count reconciliation warning

The latest public EGX beta stock directory search result reports 269 companies; EODHD reports 277 active tickers; DataCedar lists 261 symbol pages. These are different provider-defined counts and may count securities, tickers, share classes or listing records differently. They are not a like-for-like completeness comparison. Reconcile by canonical ISIN and effective-dated listing identity, not by raw count. No provider's directory count proves complete OHLCV coverage.

### Decision

Neither provider is admitted for automated full-universe platform ingestion under the current no-paid-data policy and published terms. DataCedar remains a bounded internal-research candidate only; EODHD remains an owner-only personal-use option whose free quota is inadequate for the whole EGX universe. Continue prioritising official EGX/EGID routes, but keep their automated collection, storage, processing and display rights denied until verified.
