# EGX Market Behavior Intelligence — Coverage & Test Blueprint

**As of:** 2026-12-28. **Status:** research specification, not production authority.

## Objective
Create an evidence-backed model of the Egyptian Exchange itself. Every market mechanism, issuer event, corporate action, listing regime and macro driver needs a source contract, explicit date semantics, admission/quarantine rule, reproducible test and full-universe report. Missing data is unavailable, never zero or guessed.

## Verified repository baseline at parent commit b1bf2e4
- OHLCV integrity, ticker master/identity reconciliation, history overlap and full-universe technical engine audits: implemented foundation; historical coverage and source reconciliation remain incomplete.
- Technical factors, chronological discovery, interaction/robustness labs, candidate strategies, excursion diagnostics and capital-constrained portfolio simulation: implemented as research; no candidate promoted without holdout evidence.
- Corporate-action register: 6 curated events (stock dividends, rights issue, split, unclassified capital increase, cash dividend); audit and price-window/discontinuity diagnostics exist, but sample and primary circular/date/price-basis reconciliation are incomplete.
- Issuer-event register: 31 curated records across IPOs, capital raises, ESOP, acquisitions, mergers, tender offers, earnings, dividends, governance, financing, partnership, market transition and delisting notice; not a complete event census.
- Issuer event study, confounder quarantine and 46 research exclusions: implemented foundation; needs more event families and historical breadth.
- Market breadth and sector rotation: daily cross-sectional foundation; point-in-time index/sector constituent history is incomplete.

## Market-behavior taxonomy and status

| Family | Required data and tests | Status |
|---|---|---|
| IPO/listings | bookbuild/fixed price, tranches, demand/coverage, allocation, free float, lock-up, debut, 1/5/20/60/250-session liquidity/returns; never fabricate pre-IPO baseline | Partial |
| Rights issues/cash capital increases | announcement, approvals, eligibility, ex-right date, separate right ISIN/ticker, right trading window, subscription/reopening/close, coverage, unallocated shares, new-share listing; parent/right parity | Partial |
| Bonus shares/stock dividends | ratio, entitlement/ex-date/distribution/listing; share-count, volume and market-cap invariance | Partial |
| Cash dividends | coupon, record/eligibility/ex/payment dates; price vs total return and ex-date response | Partial |
| Splits/reverse splits/nominal value | ratio, par value, effective date; unit/volume/market-cap invariance and vendor basis | Partial |
| M&A/mergers/share swaps | announcement/approval/closing, consideration, exchange ratio, conditions, dilution and new shares; failed-deal cohorts | Partial |
| Tender offers/control | mandatory/voluntary offer, price, threshold, timetable, acceptance, revisions, withdrawal, final ownership/free float | Partial |
| Insider/major-holder activity | FRA quarterly shareholding disclosure and 20%/insider register obligations are mapped; historical holder ledger and transaction series unavailable | Partial |
| Earnings/financial disclosure | period/vintage, audited vs reviewed, standalone vs consolidated, restatements, budgets; timestamp-aware event study | Partial |
| Governance/board/EGM | appointments/resignations, auditor change, quorum, resolutions; proposal vs approval vs implementation | Partial |
| Market regimes | main/Tamayuz/inactive/OTC/OPR, suspension/resumption/delisting, special order acceptance, price bands; point-in-time regime segmentation | Partial |
| Intraday microstructure | DirectFN delayed best bid/ask prices and quantities plus EGX aggregate market totals documented; full Level 2 depth, historical snapshots, auction imbalance, queue and slippage history not verified free | Partial source coverage only; no historical depth or executable-liquidity evidence |
| Short selling/securities lending | official 17-Dec-2026 launch and initial 80-security eligible names/limits recorded; borrow availability, fees, recalls and actual short activity remain unavailable | pre/post regime study; eligible vs matched ineligible cohort; separate short activity from ordinary turnover | Partial |
| Margin/T+0/settlement | FRA Decision 76/2014 amended through 2023-11-08; MCDR T+0 through T+4 settlement descriptions; current combined EGX T+0/T+1/margin category snapshot of 102 companies | Partial regulatory/current-snapshot coverage; dated per-security eligibility, broker/client positions, margin calls, forced sales and settlement-failure history unavailable |
| Indices/passive flows | EGX30, EGX70 EWI, EGX100 EWI, EGX33 Shariah, EGX35-LV, EGX30 CAP/TR, sectors and Tamayuz; point-in-time constituents/weights/rebalances | Partial |
| Breadth/sectors | advancers/decliners, turnover breadth, concentration, sector-relative strength, large-vs-small divergence | Partial |
| Debt/funds/GDR/carbon | fund register and selected NAV snapshots; CBE sovereign T-bill primary auction results and secondary tenor aggregates; preserve instrument/price separation | Partial source coverage; historical exports and individual debt/GDR/carbon price history unverified |
| Capital reductions/buybacks/treasury shares | 12 EGX treasury-share notice pages across 6 issuers; quantities unverified and no capital-reduction execution event verified | Partial metadata coverage; lifecycle, share-count and free-float reconciliation remain unavailable | Partial |
| Investor flows | 3 source-backed EGX monthly reports (Sep–Nov 2026) split institutions/retail and Egyptians/Arabs/Foreigners; including-deals and excluding-deals scopes, with 57 accounting/source checks | Partial monthly market-level sample; extend historical reports and test category consistency; daily/weekly and per-security flows remain unavailable | Partial |
| Derivatives/structured products | contract specs, underlying, expiry, margin, open interest, settlement and launch dates | contract lifecycle and price discovery; isolate derivatives from cash-equity OHLCV | Gap |
| Macro/FX/rates/inflation | four official CBE MPC decisions are registered; historical CPI/FX release vintages, T-bill yields and commodities remain incomplete | lagged-publication-only joins; rate/FX/inflation regime splits; sector sensitivity | Partial |
| News/disclosures | EGX/FRA/issuer primary sources, Arabic/English, timestamps, amendments, duplicate syndication, entity/ISIN mapping, claim-level evidence | Partial |
| Vendor/survivorship | raw vs adjusted, cross-vendor, delisted symbols, ticker/ISIN history, stale bars; point-in-time universe | Partial |
| Execution realism | dated fees/taxes, spread/impact, partial fills, price limits, auctions, no-trade sessions and settlement; gross and net separately | Gap |
| Falsification | same-ticker date-shift placebo controls implemented in PR #70 (11/12 eligible events had >=2 controls; 30 controls retained); shuffled events, future-data injection, pre-event leakage, duplicate disclosures, remapping, stale-price and survivorship perturbations remain | Partial |

## Falsification evidence added after the baseline snapshot

PR [#70](https://github.com/sayedyehia1994-collab/egx-intelligence/pull/70) adds same-ticker date-shift negative controls. The exact PR head `0ac9fcc5ad9fd9951611dade7f6509278dee2c88` passed workflow run `52309687112` (both validation and independent safety jobs successful). Its `issuer-event-date-shift-placebo-audit` artifact reports 37 registered events, 12 eligible descriptive events, 11 events with at least two controls, 30 retained controls and 18 skipped controls. At +20 sessions only 8 events remain in the aggregate. The audit is explicitly descriptive: deterministic controls are not randomized, upper-tail fractions are not p-values, and no causal inference or signal authority is produced. Shuffled-event, future-data, pre-event leakage, duplicate-disclosure, remapping and survivorship perturbation tests remain open; therefore this family is **Partial**, not complete. PR #70 remains a separate Draft branch and is not merged into `main`.

## Investor-flow evidence added after the baseline snapshot

PR [#71](https://github.com/sayedyehia1994-collab/egx-intelligence/pull/71) transcribes three official EGX monthly reports (September–November 2026), preserving both listed-stock scopes (including deals and excluding deals), split by institutions/retail and Egyptians/Arabs/Foreigners. Exact PR head `85c0e667fc8583115377a4bd6ec9ec0603399ae3` passed workflow run `52311060863`; the source audit artifact reports 57 successful source/accounting checks. Coverage remains **Partial**: only three monthly market-level snapshots are present; no daily/weekly or per-security flows are inferred. PR #71 remains a separate Draft branch and is not merged into `main`.

## Microstructure source evidence added after the baseline snapshot

PR [#75](https://github.com/sayedyehia1994-collab/egx-intelligence/pull/75) passed complete validation and independent safety jobs on head `ce3b8548e51b9843fcd9aafa80906a76f3bdd692`, workflow run `52314479963`. Its `egx-microstructure-source-audit` artifact confirms four source contracts: public delayed top-of-book fields, EGX aggregate market totals, EGID's distinction between Level 1 and Level 2, and commercial-only Level 2/MBO catalog evidence. Full free Level 2 access, historical depth snapshots and redistribution rights are not verified. Coverage is **Partial**: do not infer historical spread, depth imbalance, queue priority, cancellation rates, auction imbalance or market impact from daily OHLCV. PR #75 remains Draft and is not merged into `main`.

## Margin and settlement evidence added after the baseline snapshot

PR [#74](https://github.com/sayedyehia1994-collab/egx-intelligence/pull/74) passed its complete validation and independent safety jobs on head `7f8573db83b4c163168d1f53d87af614f96ac4c4`, workflow run `52314132813`. The `egx-margin-settlement-rules-audit` artifact confirms four source contracts, the current combined EGX T+0/T+1/margin category snapshot (102 companies), the FRA equity margin thresholds, and MCDR settlement descriptions T+0 through T+4. The source audit distinguishes FRA Decision 76/2014 (amended through 2023-11-08) from the misleading “67” in the PDF filename. Coverage is **Partial**: there is no historical per-security eligibility ledger, client/broker margin-position history, actual margin-call/forced-sale outcomes, or settlement-failure time series. CCP member settlement capacity is not retail-client leverage. PR #74 remains Draft and is not merged into `main`.

## Ownership and treasury-share evidence added after the baseline snapshot

PR [#73](https://github.com/sayedyehia1994-collab/egx-intelligence/pull/73) passed workflow run `52312742755` at head `1973c6de24e58a1e4de07d1d611d550fca0d385c`. Its artifact records three official source contracts (two issuer-level disclosure sources and one market-aggregate statistics source), five contract checks, and four unavailable data classes. No source in the audit provides a verified complete historical machine-readable named-holder series. The quarterly issuer disclosure requirements and the registers for insiders/holders at or above 20% justify **Partial**, not complete coverage. EGX aggregate investor-flow statistics must not be used as issuer ownership evidence.

PR [#72](https://github.com/sayedyehia1994-collab/egx-intelligence/pull/72) passed workflow run `52311570995` at head `934ee679c1a6139bc9c8a10181df1550ee7b149c`. Its artifact records 12 treasury-share notice pages across six issuers. All 12 notices have unverified quantities; linked PDFs were not accessible for quantity/value extraction, no opening/accumulated balances or disposal events were verified, and no capital-reduction execution event was verified in the sample. This supports **Partial metadata coverage** only, not a complete lifecycle or a capital-reduction census.

The matrix test now checks both evidence artifacts, their exact workflow/head references, counts and explicit limitations. Neither PR #72 nor #73 is merged into `main`.

## Immediate implementation backlog
1. **Point-in-time instrument master:** ticker, ISIN, issuer, security type, segment, status, listing/delisting dates, price-band regime and dated eligibility for margin/T+0/short selling.
2. **Corporate-action lifecycle ledger:** distinct announcement, approval, eligibility, ex-date, right trading start/end, subscription open/close/reopen, payment/distribution, new-share listing and final share count. Never collapse into one reported date.
3. **IPO lifecycle ledger:** offer stages, tranches, demand, allocation, price, first trade, free float/lock-up and mapping; unresolved ticker events remain visible but unpriced.
4. **Short-selling regime dataset:** preserve 17-Dec-2026 as a structural break; version the initial 80-security eligible universe and revisions. Do not proxy unpublished borrow/short-interest data with ordinary volume.
5. **Historical index membership:** constituent, weight, free-float/cap factor, review announcement and effective dates for each EGX index and sector.
6. **Intraday data contracts:** auctions, book depth, prints, tick sizes, price limits, halt reasons/resumption. Daily OHLCV cannot substitute for these.
7. **Macro calendar/vintages:** CBE/CAPMAS official releases with publication time and revisions; only join data publicly available by the tested session.
8. **Disclosure intelligence:** archive source docs, parse Arabic/English, deduplicate republications, map identifiers with evidence, track event state and corrections.
9. **Delisted/suspended/OTC history:** retain historical universe membership and regime transitions; never silently drop delisted names or mix OTC prints into EGX continuous trading.
10. **Execution and cost model:** sourced dated fees/taxes, spread, impact, partial fills, price limits, auction execution, settlement and unavailable-cost flags.
11. **Sector drivers:** banks (rates/NIM/FX/credit), real estate (sales/collections/land/debt), fertilizers/petrochemicals (gas/feedstock/export prices), shipping (freight/Canal), telecom (ARPU/capex), consumer/pharma (inflation/input costs). Public source only.
12. **Falsification suite:** shuffled event dates, placebo events, pre-event leakage, future-data injection, survivorship perturbation, stale prices, duplicate events and ticker remapping.

## Sources and hierarchy
1. EGX disclosures, market reports, index methodology, trading circulars and listing committee decisions.
2. FRA regulations, decisions and official notices.
3. MCDR public operational notices for settlement, depository and securities lending.
4. Issuer IR releases, audited statements and official filings.
5. CBE and CAPMAS official macro series.
6. Secondary providers for discovery/cross-check only; never promote republication to primary evidence.

Reviewed references:
- EGX disclosure center: https://beta.egx.com.eg/ar/media-center?tab=disclosures
- EGX index methodology/constituents: https://beta.egx.com.eg/ar/market/indices/overview
- EGX market totals (listed/SME/OTC/equities/debt): https://beta.egx.com.eg/en/market/market-watch/totals
- FRA capital-market regulations: https://fra.gov.eg/en/تشريعات-في-مجال-سوق-المال/
- FRA 2026 listing-rule update: https://fra.gov.eg/fra_news/
- FRA short-selling launch (17-Dec-2026): https://fra.gov.eg/en/fra_news/%D8%A8%D8%AD%D8%B6%D9%88%D8%B1-%D9%86%D8%A7%D8%A6%D8%A8-%D8%B1%D8%A6%D9%8A%D8%B3-%D8%A7%D9%84%D9%88%D8%B2%D8%B1%D8%A7%D8%A1-%D9%88%D9%88%D8%B2%D9%8A%D8%B1%D9%8A-%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D8%AB/\n- FRA initial 80-security eligibility list and lending limits (13-Dec-2026): https://fra.gov.eg/en/fra_news/%D8%AA%D8%AD%D8%AF%D9%8A%D8%AF-80-%D9%88%D8%B1%D9%82%D8%A9-%D9%85%D8%A7%D9%84%D9%8A%D8%A9-%D9%85%D9%86-%D9%85%D8%A4%D8%B4%D8%B1-egx100-%D9%85%D8%B3%D9%85%D9%88%D8%AD-%D8%A8%D8%A5%D9%82%D8%B1%D8%A7/
- CBE MPC decisions and release archive: https://www.cbe.org.eg/en/monetary-policy/mpc-meetings-schedule\n- CBE historical exchange rates: https://www.cbe.org.eg/en/economic-research/statistics/exchange-rates/historical-data\n- CBE sovereign T-bill primary auctions: https://www.cbe.org.eg/en/auctions/egp-t-bills?lang=en\n- CBE sovereign T-bill secondary-market aggregates: https://www.cbe.org.eg/en/EconomicResearch/Statistics/Pages/EGPTBills.aspx\n- CBE T-bill/T-bond historical query pages: https://www.cbe.org.eg/en/auctions/egp-t-bills/historical-data ; https://www.cbe.org.eg/en/auctions/egp-t-bonds-fixed-coupon/historical-data\n- CBE CPI press releases (CAPMAS source): https://www.cbe.org.eg/en/news-publications/news/2026/03/10/14/37/cpi-press-release-february-2026\n- EGX monthly reports: https://beta.egx.com.eg/api/periodicals/reports/

## Debt/fund evidence update (PR #77, 28-Dec-2026)\nOfficial FRA fund register and selected NAV snapshots remain partial; CBE now provides observed sovereign T-bill primary auction results and secondary-market tenor aggregates. The 24-Dec-2026 secondary table totals EGP 124,041.750m, with a separate on-the-run subset of EGP 12,402.650m. Four primary auction observations from 24/27-Dec total EGP 422,839.725m accepted. CBE date-range pages are discovered but automated retrieval/export is not verified; no individual-ISIN secondary trade/quote history, corporate debt history, GDR or carbon series is established. Keep funds, primary auctions, secondary aggregates, individual securities and cash equities in separate instrument contracts.\n\n## Guardrails and completion rule
Free/legal sources only. Preserve raw data; quarantine rather than overwrite. Use exchange sessions, not calendar-day offsets. Separate price return from total return. Use point-in-time universes and chronological holdouts. Report sample size, ticker clusters, date blocks, confidence intervals, multiple-testing correction and missing coverage. A family is complete only with source contract, historical event census, point-in-time state, dedicated tests, full-universe report and independent review. Research results cannot enable production signals or automatic price adjustments.
