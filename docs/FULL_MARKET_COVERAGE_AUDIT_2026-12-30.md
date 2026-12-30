# EGX Intelligence — Full Market Coverage Audit

**Reviewed:** 2026-12-30  
**Branch:** `integration/full-market-coverage-audit-2026-12-30`  
**Status:** Evidence-backed coverage inventory and UI integration; not a claim of complete data ingestion.

## Product boundary

EGX Intelligence should cover more than listed-share prices. Its research universe is separated into distinct instrument families because their identifiers, cash flows, pricing conventions, calendars and risks differ:

1. Main-market equities.
2. SME-market equities and OTC instruments (separately classified).
3. Government treasury bills, government bonds and sukuk.
4. Corporate bonds, securitization tranches and other listed debt.
5. Listed funds, ETFs and investment-fund units, including gold/silver products where EGX publishes reference values.
6. Market indices and sector indices.

Cross-cutting information domains:
- Official issuer disclosures, general assemblies, board decisions and material events.
- Cash dividends and stock dividends.
- Debt coupons, interest resets, principal redemptions and maturities.
- Rights issues, capital increases/reductions, splits, mergers and suspensions.
- Audited/interim financial statements, notes and auditor reports.
- Macro releases, policy rates, inflation and FX.
- Ownership/governance, news, liquidity, technical analysis, forecasts and portfolio risk.

## Official source evidence observed

- **EGX:** its public market page distinguishes Main Market, SME, OTC and T.Bonds/Bills/Sukuk; publishes market summary, index information, disclosures and company announcements. It also displays gold/silver fund price references. This is a public manual reference surface, not proof of a permitted automated feed: https://beta.egx.com.eg/en
- **EGX listed-stocks directory:** publishes listed-company/security reference fields such as Reuters code, ISIN, sector and index membership. Full reproducible capture and reuse permission remain unproven: https://beta.egx.com.eg/en/listed/stocks
- **CBE:** its EGP T-Bill auction page publishes auction announcements/results, ISIN, tenor, issue/maturity dates, bid statistics and accepted weighted-average yields. This is primary-auction evidence, not a secondary-market daily price/yield feed: https://www.cbe.org.eg/en/auctions/egp-t-bills
- **ECSD:** explains that government bonds and treasury bills are held/cleared through the government-debt depository framework, and describes coupon/interest and redemption corporate actions. This documents instrument lifecycle, not public live investor holdings or a market-price API: https://ecsd.org.eg/en/about/overview/ and https://ecsd.org.eg/en/faqs/
- **FRA:** publishes regulatory decisions relevant to government securities, offerings and qualified market participants: https://fra.gov.eg/
- **Issuer IR and MCDR:** are primary-document discovery routes for financial statements, issuer resolutions and corporate actions. Each issuer/domain and each intended automated use must be assessed separately.

The EGX page's displayed market turnover and instrument counts are a useful reminder that an equities-only scanner is not a complete map of the Egyptian exchange. Do not add debt instruments to the equity screener by coercing them into equity fields.

## Existing platform components inspected

- Arabic UI currently has overview, screener, financial analysis, earnings quality, technical research, signals, patterns, probabilities, opportunity radar, data quality, performance, data center, news and methodology.
- Technical engine modules and test suites are present, but the UI documentation says whole-market daily operation still depends on a permitted OHLCV store.
- Financial normalization/metrics/reconciliation code exists with a limited sample set; it is not an issuer-wide statement feed.
- Corporate-action and issuer-event registers contain curated examples; corporate-action price adjustment is explicitly research-only and blocked pending identity and event evidence.
- The news desk UI exists, but `data/news-feed.json` is `empty_unconnected`.
- Daily market-session ledger and price-readiness checks exist; the ledger is not itself a price feed.
- Source permission policy is fail-closed. The current source records do not authorize a new automated feed simply because the underlying page is public.

## Critical distinction: cash dividends vs debt coupons

The instrument-family and event-taxonomy definitions in `data/reference/market-coverage-map.json` are the canonical machine-readable starting contracts for these domains.

Do not model these as one event type:
- Equity cash dividend: per-share distribution, record/entitlement date, ex-date, payment date and withholding where applicable.
- Stock dividend/bonus: share-count change and reference-price adjustment governed by the official event terms.
- Treasury-bill maturity: principal redemption; bills are discount instruments and do not have equity dividends.
- Bond/sukuk coupon: interest/profit cash flow, fixed or floating terms, accrual/reset period, coupon dates, principal schedule and maturity.
- Securitization tranche: its own ISIN, seniority, payment waterfall, rate and amortization schedule.

## Current coverage classification

The machine-readable source of truth is `data/reference/market-coverage-map.json`. Each domain records:
- a conservative status;
- existing UI modules;
- concrete missing capabilities;
- relevant public primary-source references.

The new **التغطية الشاملة** page is a read-only view of this map. It links existing platform modules and official public references. It does not fetch source data or imply that any source has automated collection, storage, processing, display or redistribution permission.

## Recommended engineering sequence

1. **Canonical instrument master:** instrument type, ISIN, issuer, exchange code, market segment, currency, nominal value, lifecycle and effective-dated aliases. Never infer identity from name similarity.
2. **Disclosure/event intake:** event taxonomy and immutable document evidence; separate publication, announcement, record, ex, effective, listing, payment and maturity dates.
3. **Corporate actions and cash-flow ledger:** separate cash dividends, stock dividends, rights, coupons, interest resets and redemptions; only verified terms can affect adjusted prices or total-return series.
4. **Debt instrument analytics:** issue terms, day-count convention, coupon schedule, accrued interest, clean/dirty price, yield-to-maturity/current yield, duration and maturity ladder. Do not calculate these without the required terms and prices.
5. **Financial statement coverage:** issuer-by-issuer period coverage, audited/interim basis, currency/scale, restatements and notes; preserve original document evidence.
6. **Daily EOD equity feed:** obtain a source whose coverage, correction policy, historical depth and project display rights are documented. Do not substitute a small free-tier subset for the whole market.
7. **Macro/sector/news integration:** timestamp-aligned public primary sources and verified issuer mapping.
8. **Decision layer:** connect only admitted datasets to technical/fundamental models, valuation, liquidity, portfolio risk and long-only opportunity ranking. Block decisions when upstream data is stale, incomplete or rights-ineligible.

## Explicitly not done in this increment

- No prices, statements, coupons, auction results or disclosures were downloaded into the repository.
- No source API or scraping adapter was enabled.
- No market-data rights were granted.
- No paid service, key or subscription was used.
- No PR was merged to `main`; no production deployment occurred.

## Acceptance target for full closure

A domain is not "connected" until its adapter or curated intake, source-rights record, provenance schema, instrument mapping, freshness/coverage report, validation tests, UI state and failure behavior all agree. A link on the coverage page is a research reference, not a connection.
