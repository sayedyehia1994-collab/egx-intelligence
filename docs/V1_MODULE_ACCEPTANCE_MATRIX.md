# EGX Intelligence V1 — Module Acceptance Matrix

**Baseline:** integrated daily-session-ledger candidate, 30 December 2026  
**Purpose:** record what the product currently contains, what the current code/tests establish, and what remains blocked before a truthful V1 publication.

Status meanings:
- **Implemented (engineering):** code and relevant contract/tests exist; this does not imply live data or validated research.
- **Partial / gated:** a page or engine exists, but required source rights, coverage, validation, or integration is incomplete.
- **Not implemented:** no complete user-facing capability or acceptance evidence was found in the current release baseline.

| Product area | Current implementation evidence | V1 publication decision | Remaining acceptance |
|---|---|---|---|
| Application shell and navigation | Static site shell; 17 navigable pages after adding Company Research, Events & Disclosures and Portfolio & Risk; browser application and responsive assets | Publish UI shell | Route smoke test, accessibility and mobile/desktop checks |
| Market overview | Replaced by a non-price V1 release dashboard showing publication, financial-rights, events, news and unavailable-capability status; no market snapshot is loaded | Publish status dashboard only | Keep every status evidence-backed; no market values until a separately accepted price-data workstream |
| Equity screener | Existing price/liquidity screener is explicitly unavailable in the V1 non-price candidate; legacy snapshot and ticker-master data are not loaded for it | Exclude from V1 non-price release | Re-scope only with authoritative identity, permitted current prices and full-universe parity |
| Company fundamentals and research profile | Non-price financial UI, reconciliation/metrics pipelines, gated explainable diagnostics, and a company dossier joining admitted statements, reconciliation, source documents and published issuer events; legacy market-snapshot ratios are excluded from this page | Publish methodology and gated engine UI only; withhold source-derived statements and computed scores until rights pass | Rights-cleared issuer documents, multi-period and full-universe coverage, basis/unit reconciliation, independent calibration and sector comparability |
| Earnings quality | Descriptive report pipeline and contract tests; sample currently four issuers for FY2025 | Withhold report until rights gate passes | Broader multi-period/sector sample and permitted issuer source use |
| Technical analysis | Existing OHLCV-dependent pages are routed to explicit unavailable states and their source datasets are not loaded by the V1 non-price candidate | Exclude outputs from V1 non-price release | Re-scope only with admitted OHLCV, corporate-action basis, point-in-time universe and full-history parity |
| Signals and patterns | Price-dependent pages explicitly unavailable; legacy signal/pattern datasets are not loaded | Exclude from V1 non-price release; no actionable signal publication | Validated price basis, point-in-time signal ledger, forward evaluation and explicit counter-evidence |
| Probability and forecasts | Price/return-dependent probability page explicitly unavailable; legacy model outputs are not loaded | Exclude from V1 non-price release | Independent chronological holdout, calibration, adequate samples and positive expected gross price return |
| Opportunity radar | Existing price-dependent radar explicitly unavailable; no opportunity or BUY output is shown | Exclude from V1 non-price release | Validated horizon models, liquidity/risk, portfolio context and independent decision validator |
| Historical backtesting | Historical performance page explicitly unavailable in the V1 non-price candidate; backtest dataset is not loaded | Exclude from V1 non-price release | Rights-cleared history, corporate actions, delisted universe, point-in-time signals and untouched holdout |
| Market-data quality | Price-series quality page explicitly unavailable in the V1 non-price candidate; source-derived quality datasets are not loaded | Exclude from V1 non-price release | Permitted archive and complete per-session/per-instrument evidence |
| Instrument identity | Temporal identity schema, byte-verification and admission gates exist; price-linked ticker master is not loaded by V1 non-price UI | Publish governance status only | Authoritative evidence, effective-time and knowledge-time mappings |
| Corporate actions and issuer events | Registers, chronology and evidence audits exist; a dedicated Events & Disclosures page now reads each register only through the exact publication allowlist; automatic adjustment remains disabled | Publish page/status only while datasets are withheld; no unverified event or adjustment claims | Rights-cleared publication, primary-source byte evidence, canonical identity, effective session and independently verified evidence chronology |
| Daily session scheduler and update ledger | Session calendar, scheduler, audit-only per-source update ledger and contract tests | Publish governance metadata and explicit not-yet-recorded state | Authorized provider adapter, confirmed session, real run, completeness and freshness checks |
| Data Center | Source permission registry, per-source update ledger, dataset publication basis, upstream provenance, import timestamp and complete source-file SHA-256 digest when recorded | Publish | Keep permission states, provenance gaps and last refresh explicit; never imply that a missing digest or source attempt is verified |
| News desk and daily exchange bulletin | EGX-native News Desk UI with a daily bulletin derived only from verified RAYL items; source-bound renderer and empty-state contract tests | Publish EGX-native empty/status UI only; withhold all RAYL-derived content until collect/store/process/display/redistribute rights are evidenced | Written RAYL permission or licence for each exact use; source-bound ingestion, deduplication, claim verification, ticker mapping, dated daily aggregation and attribution | RAYL Charts is the sole designated news source in the source registry and feed publication rule | Publish EGX-native empty/status UI only; withhold all RAYL-derived content until collect/store/process/display/redistribute rights are evidenced | Written RAYL permission or licence for each exact use; source-bound ingestion, deduplication, claim verification, ticker mapping and attribution |
| Platform performance | Performance page exists; no verified live decision-performance history | Publish methodology and unavailable state | Immutable decision ledger, realized outcomes and reproducible attribution |
| Portfolio and risk | Research/simulation components exist; a dedicated V1 Portfolio & Risk page now explicitly describes unavailable production capabilities | Publish status/methodology UI only; not production-enabled | Long-only position sizing, concentration, drawdown, liquidity, stress and execution assumptions, user portfolio persistence and end-to-end validation |
| Macro, ownership and investor flows | Included in target capability blueprint; no complete accepted feed/capability in this baseline | Not production-enabled | Permitted official sources, effective-dated records and tested causal limits |
| Alerts, watchlists and user accounts | Not established as a complete production workflow in this baseline | Not production-enabled | User-state persistence, delivery, privacy/security and end-to-end tests |
| Deployment and operations | GitHub Actions validation and Pages workflow; new allowlisted artifact builder and publication-rights gate | Publish only after CI, Pages deployment and live smoke test | Rollback evidence, deployment URL verification, artifact inspection and monitoring |

## 31 December 2026 company research and interaction increment

- Added a Company Research dossier page that groups each admitted issuer record with its reporting period, statement basis, units, reconciliation state, quality flags, source documents, gated diagnostics and linked published events.
- The page consumes only the existing publication allowlist and source-permission gates; financial records, metrics, reconciliation details and source links are masked unless issuer store/process/display permissions are approved, while diagnostics separately require collect/store/process. It does not infer missing statements, map unverified tickers, or introduce price data.
- Wired existing screener/fundamental search fields and screener sort controls to application state so the visible controls perform their advertised actions.
- Added regression assertions for the route, dataset dependencies and input/change handlers.

## 31 December 2026 non-price UI increment

- Added a standalone financial diagnostic engine and a scorecard UI that derives permission inputs from the issuer source registry; no metric is evaluated unless collect/store/process are explicitly approved and the financial dataset passed the publication allowlist.
- Added Events & Disclosures and Portfolio & Risk routes. Event registers load only when each exact dataset is published; the portfolio page is an honest unavailable-state page, not a simulated live portfolio.
- Added deterministic tests using synthetic fixtures only. These changes do not change any source permission, publish issuer data, or satisfy the outstanding release-wide deployment and data-rights gates.

## Release-wide hard gates

1. Pages must never clone or process the legacy market-data repository in the publication workflow.
2. The publication job must verify the central source-permission registry and retained evidence bytes.
3. The Pages artifact must be assembled from an explicit allowlist and must exclude unclassified data, research documents, scripts, tests, contracts and repository metadata.
4. With the current default-denied registry, the published application must show a clear unavailable/rights-gated state. It must not fetch source-derived market, financial, backtest, event or news datasets.
5. No forecast, BUY signal, full-EGX coverage, live feed or historical-performance claim may be displayed without its own accepted evidence.
6. All long-only and no-paid-data constraints remain in force.
7. V1 is not tagged or called stable until exact-commit CI, artifact inspection, Pages deployment and post-deployment smoke tests pass.

## Current release posture

The candidate is a **rights-safe application and governance release candidate**, not yet a full live-market research release. It can make the complete product shell and its honest capability/status boundaries available publicly while source-derived datasets remain withheld. New data capabilities can be enabled in later 1.x releases only when source-specific rights and acceptance evidence are recorded.

## 31 December 2026 non-price scope enforcement

- The V1 non-price candidate replaces the old market overview with a non-price release-status dashboard, and routes equity screener, technical research, signals, patterns, probability, opportunity radar, price-series quality and historical performance to explicit out-of-scope states.
- The application no longer loads legacy market-snapshot, OHLCV-derived technical, price-quality or backtest datasets. Their old implementations may remain in source for a later separately accepted workstream, but are not reachable as V1 non-price product outputs.
- The 17-route navigation shell is preserved. The non-price overview, financial statements, Company Research, Earnings Quality, Events & Disclosures, News Desk status, Portfolio & Risk status, Data Center and methodology remain in scope subject to exact publication allowlists and source permissions.
- Regression tests assert both the unavailable route wiring and the absence of legacy price datasets from the V1 loader. No source permissions or publication allowlists are changed by this UI scope decision.

## Publication artifact boundary for the non-price release

- The publication builder explicitly excludes `data/legacy-snapshot`, `data/backtest-results.json`, `data/reference/ticker-master.json`, `data/reference/market-data-quality.json`, `data/reference/research-exclusion-events.json` and `data/reference/technical-research-status.json` from the V1 non-price Pages artifact.
- This scope exclusion takes precedence over any earlier owner display decision for the legacy price archive. The source files remain in the repository for a later separately accepted workstream; the Pages build removes them from its working artifact and records the scope reason.
- Data Center shows provenance metadata from the publication record and full SHA-256 digests only for published dataset files that the browser loaded through the exact allowlist. Withheld files do not expose content or invented digests.


## 31 December 2026 RAYL-only News Desk source decision

- RAYL Charts (`https://raylcharts.com/news`) is the sole user-designated source for the V1 News Desk. No other news portal or aggregator is an allowed fallback for `data/news-feed.json`.
- The application keeps its own EGX Intelligence visual identity and editorial layout; it does not embed or reproduce the RAYL site design.
- The publication rule now binds the news dataset exclusively to `raylcharts_news`, and regression tests assert that no other source can satisfy that dataset rule.
- RAYL is registered with every use (`collect`, `store`, `process`, `display`, `redistribute`) denied. Public accessibility is not a reuse licence; no written permission covering these uses was found in the reviewed evidence. Therefore the feed remains withheld and the native News Desk shows an honest empty/rights-gated state.
- No RAYL article text, images or videos are copied, scraped, stored, embedded or republished. Once written rights are evidenced, the feed can be connected under the exact approved uses; until then only a source link may be offered as a manual outbound reference, not a copied feed.


## 31 December 2026 — Ticker-level News Desk integration

- Verified RAYL news items can now render inside the matching company dossier, scoped by the exact ticker supplied in the verified feed metadata.
- The dossier's news coverage remains independently gated by the RAYL source's `collect`, `store`, `process`, and `display` approvals and by the exact published-dataset allowlist. The current registry denies these uses, so no RAYL-derived item or media is displayed today.
- When a company has no admitted financial statement record but a valid ticker is selected, the dossier can still show a clearly labelled ticker-only coverage state; it does not invent an issuer name or financial data.
- Unverified records, non-RAYL sources, and stories tagged for other tickers are excluded. Existing media policy remains: only `egx_original` media can be embedded.


## 31 December 2026 — V1 browser payload isolation

- The V1 non-price HTML entrypoint now loads only the four required browser modules: News Desk, fundamental diagnostics, V1 non-price modules and the application shell.
- Removed automatic loading of legacy decision, market-intelligence, backtest and technical-analysis engines from the V1 page. Those capabilities remain outside the non-price release and are not downloaded or initialized merely by opening the application.
- Updated the page title and description to describe financial research and issuer disclosures rather than implying an active market-analysis feed.
- Regression tests assert the 17-route navigation shell remains intact, the non-price modules load in dependency order, the title matches the V1 scope, and none of the excluded legacy engine scripts are referenced by the page.
- This is a static entrypoint and contract-test check, not a substitute for the outstanding real-browser, mobile/desktop, accessibility and deployed Pages smoke tests.
