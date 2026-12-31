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
| Market overview | Overview UI consumes imported legacy market snapshot | Withhold source-derived market values until permissions are approved | Permitted source, freshness, session and full coverage |
| Equity screener | Screener UI and imported ticker snapshot; initial 299-row ticker master has unverified identity | Publish UI only; withhold ticker-derived market dataset | Authoritative instrument identity, permitted current prices and full-universe parity |
| Company fundamentals and research profile | Non-price financial UI, reconciliation/metrics pipelines, gated explainable diagnostics, and a company dossier joining admitted statements, reconciliation, source documents and published issuer events; legacy market-snapshot ratios are excluded from this page | Publish methodology and gated engine UI only; withhold source-derived statements and computed scores until rights pass | Rights-cleared issuer documents, multi-period and full-universe coverage, basis/unit reconciliation, independent calibration and sector comparability |
| Earnings quality | Descriptive report pipeline and contract tests; sample currently four issuers for FY2025 | Withhold report until rights gate passes | Broader multi-period/sector sample and permitted issuer source use |
| Technical analysis | Indicator, context, swing-zone, pattern, breakout and unified-analysis engines with formula/prefix tests | Publish engine documentation and unavailable state; withhold source-derived outputs | Admitted OHLCV, corporate-action basis, point-in-time universe and full-history parity |
| Signals and patterns | UI modules and technical logic exist | No actionable signal publication | Validated price basis, point-in-time signal ledger, forward evaluation and explicit counter-evidence |
| Probability and forecasts | Forecast/probability UI exists; research plan defines multi-horizon gates | Forecasts unavailable in V1 until validated | Independent chronological holdout, calibration, adequate samples and positive expected gross price return |
| Opportunity radar | Decision/radar UI and long-only policy constraints exist | Research/watch states only; no BUY claim without validated forecast and data gates | Validated horizon models, liquidity/risk, portfolio context and independent decision validator |
| Historical backtesting | Backtest engine and runner tests; conservative stop-first and proxy-open handling | Publish methodology and test status only; withhold legacy-derived metrics | Rights-cleared history, corporate actions, delisted universe, point-in-time signals and untouched holdout |
| Market-data quality | Quality audit builders and tests exist | Withhold source-derived archive quality report where source use is not approved | Permitted archive and complete per-session/per-instrument evidence |
| Instrument identity | Temporal identity schema, byte-verification and admission gates; 299 imported tickers remain unverified | Publish template/governance status only | Authoritative evidence, effective-time and knowledge-time mappings |
| Corporate actions and issuer events | Registers, chronology and evidence audits exist; a dedicated Events & Disclosures page now reads each register only through the exact publication allowlist; automatic adjustment remains disabled | Publish page/status only while datasets are withheld; no unverified event or adjustment claims | Rights-cleared publication, primary-source byte evidence, canonical identity, effective session and independently verified evidence chronology |
| Daily session scheduler and update ledger | Session calendar, scheduler, audit-only per-source update ledger and contract tests | Publish governance metadata and explicit not-yet-recorded state | Authorized provider adapter, confirmed session, real run, completeness and freshness checks |
| Data Center | Source permission registry, per-source update ledger, dataset publication basis, upstream provenance, import timestamp and complete source-file SHA-256 digest when recorded | Publish | Keep permission states, provenance gaps and last refresh explicit; never imply that a missing digest or source attempt is verified |
| News desk | News UI/desk module exists; empty feed remains explicit and does not invent headlines | Publish empty/status UI only; withhold source-derived news feed until collect/store/process/display/redistribute rights are evidenced | Rights-cleared source, deduplication, claim verification, ticker mapping and attribution |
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
