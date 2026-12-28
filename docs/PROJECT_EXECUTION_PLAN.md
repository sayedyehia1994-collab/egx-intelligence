# EGX Intelligence — Project Execution Plan

**Baseline:** 2026-12-27  
**Purpose:** Move from isolated research increments to completing the core product, then integrate and release the remaining platform capabilities.  
**Execution rule:** Work in coherent, testable milestones. Preserve existing pages, data and useful behaviour. Do not open a new research branch unless it closes a named acceptance gate or unlocks a product capability.

## 1. Product destination

EGX Intelligence is intended to be one connected Egyptian-equities workspace where a user can:

1. Discover and filter listed securities using transparent market, financial and technical criteria.
2. Open a security profile and understand its financial condition, valuation, price behaviour, technical levels and data limitations.
3. Compare companies within appropriate sectors and reporting bases.
4. Review evidence-backed scenarios across independent time horizons without confusing a technical setup score with a return forecast.
5. Track a portfolio, exposure, risk, exits and alerts.
6. Follow verified market disclosures and the Egyptian exchange news bulletin.
7. Review platform performance using reproducible historical tests and clearly labelled live/paper monitoring.

The platform remains analytical. It does not place orders and does not promise profits.

## 2. Verified starting point — what exists today

### Product shell and current sections
- Arabic responsive single-page application with overview, screener, fundamentals, technical signals, patterns, probability, opportunity radar, historical data quality, performance, news desk and methodology sections.
- Existing screens and data are retained; completion work must be additive.
- The current deployment workflow rebuilds a market-data quality file from the legacy repository when Pages is deployed. It does not constitute a complete daily market-data ingestion pipeline.

### Technical analysis
- The interface currently consumes imported scanner/indicator/signal/level snapshots. The visible technical page presents signal components and support/resistance levels, and the opportunity radar computes an explainable setup score.
- Imported snapshots include SMA/RSI/ADX and other scanner fields, a signal file for 230 tickers, and a level file for 244 tickers (as represented in the current snapshot).
- These imported values are not yet a fully independent, reproducible technical-analysis engine in the active repository. Definitions, source-bar dependencies, warm-up rules, corporate-action basis, missing-history handling and formula parity still need to be closed.
- A high setup score is not a forecast and cannot authorize a BUY decision.

### Fundamental analysis
- The broad imported fundamentals snapshot contains scanner-derived ratios for 299 tickers, with substantial missing fields. It is a dated market snapshot, not a complete collection of issuer financial statements.
- A normalized statement contract, admission validator, financial metrics engine and arithmetic reconciliation layer exist.
- Source-grounded audited statement samples and reconciliation checks currently cover a small issuer set, including Egytrans, TMG Holding, Fawry and Bonyan. These samples demonstrate the workflow; they do not represent market-wide financial-statement coverage or an audit opinion.
- The financial page distinguishes scanner ratios from source-backed audited metrics. This distinction must remain visible.

### Data and research constraints
- Historical archives and imported snapshots have provenance, coverage and adjustment-basis limitations. Some legacy open values are previous-close proxies, not executable opens.
- Corporate-action adjustment is not certified globally; automatic adjustment remains disabled.
- Point-in-time universe membership and full historical rights for automated redistribution/use are not established. Production trade eligibility must remain closed while these gates are unresolved.
- No paid data, paid API, subscription or commercial feed may be introduced. Use only free sources whose access and intended use are lawful; otherwise keep the current data labelled with its actual date and limitations.

## 3. Delivery sequence

The first delivery objective is to finish the technical-analysis and fundamental-analysis modules as dependable product features, then connect them into one security-analysis workflow. The remaining platform plan follows after these foundations.

### Milestone 1 — Close technical analysis

**Goal:** Make every technical value shown by the platform reproducible from identified price/volume inputs and a documented formula.

Work packages:
1. Inventory every technical field currently displayed or used: moving averages, RSI, ADX, relative volume, trend state, Ichimoku, Supertrend, value-area fields, price patterns, support/resistance and setup score.
2. For each field, record formula, period, input fields, required warm-up, session/date basis, null behaviour, and source/provenance.
3. Implement or consolidate deterministic calculations in the active repository. Do not silently trust or overwrite legacy precomputed values.
4. Add unit tests with hand-calculated fixtures and edge cases: short history, gaps, duplicate dates, invalid OHLCV, zero volume, missing values and corporate-action boundaries.
5. Add parity reports comparing new calculations with imported values. Explain differences; never tune formulas just to force a match.
6. Rebuild technical signals, levels and chart-ready series from admitted data. Preserve the existing screen while switching only after parity and acceptance tests pass.
7. Keep pattern measurements and probability labels distinct from validated forecasts. Do not expose an uncalibrated probability as a recommendation.
8. Display as-of session, source, coverage and quality state on each technical output.

Acceptance gate:
- All displayed technical metrics have a documented and tested formula.
- No look-ahead: an output at session t uses only data available through t.
- Every symbol has explicit pass, review, blocked or unavailable coverage; insufficient history never becomes zero.
- Support/resistance and pattern calculations are deterministic and reproducible.
- Technical outputs are clearly labelled research/description until the relevant data and validation gates pass.
- Existing screener, charts, patterns and radar behaviour remain intact or improve.

### Milestone 2 — Close fundamental analysis

**Goal:** Turn the financial section from a mixture of broad scanner ratios and a few issuer samples into a traceable, comparable financial-analysis layer.

Work packages:
1. Build a market-wide issuer coverage register for the 299-name reference universe: available reporting periods, statement types, reporting basis, currency, source URL, publication date, audit/review status and extraction state.
2. Prioritize official EGX and issuer investor-relations publications. Record retrieval timestamp and exact page/line references. Keep the original document and normalized values linked.
3. Expand the normalized statements issuer by issuer, starting with the most useful and obtainable official annual and interim filings. Do not fabricate missing statements to achieve a coverage target.
4. Support annual, quarterly, half-year and nine-month periods without comparing YTD values to single quarters. Keep consolidated and standalone statements separate.
5. Complete core ratios with source-backed formulas: growth, margins, liquidity, leverage, returns, cash conversion, operating cash flow and free cash flow where capex cash paid is verified.
6. Add valuation measures only when price date, share count, corporate-action basis and reporting period match. P/E, P/B, EV-based ratios and per-share measures must show their inputs and dates.
7. Add quality and comparability flags for non-recurring gains, fair-value remeasurement, acquisitions, changing consolidation perimeter, non-controlling interests, restatements and missing capex.
8. Expand accounting reconciliation tests: balance-sheet equation, cash bridge, operating-cash bridges and issuer-specific statement checks.
9. Build sector peer groups only after sector mapping, reporting basis, currency, period and accounting definitions are comparable.
10. Add a financial coverage panel so users can distinguish verified filings, partial samples, scanner-only ratios and unavailable values.

Acceptance gate:
- Every published fundamental metric links to its source statement, period, basis, unit, formula and input line items.
- Missing or undisclosed values remain unavailable, not zero.
- Consolidated/standalone and annual/interim periods are never silently mixed.
- Arithmetic checks and issuer-specific tests pass for every admitted sample.
- Peer comparisons are blocked or qualified when the inputs are not comparable.
- The UI clearly distinguishes scanner snapshot ratios from source-backed statements.
- Market-wide coverage is reported honestly; sample coverage is never presented as complete coverage.

### Milestone 3 — Unified security profile and screener

**Goal:** Make the technical and fundamental work useful together instead of leaving it in separate tabs.

Work packages:
- Add a unified security profile with overview, financial statements/ratios, technical chart/indicators, price levels, disclosures, data quality and history.
- Add screener filters for fundamental strength, valuation, financial quality, technical trend, momentum, liquidity and data confidence.
- Keep raw metrics, technical setup score, fundamental assessment and forecast probabilities as separate dimensions.
- Provide a plain-language explanation for every score/filter and show why a field is unavailable.
- Add sector-aware comparison and sortable watchlists without silently excluding securities with incomplete data.

Acceptance gate:
- A user can move from screener result to the same ticker's full profile without losing context.
- Screener and profile use the same ticker identity and as-of data.
- Filter results can be reproduced from displayed field values and criteria.
- No single opaque blended score hides weak financials, poor data or technical risk.

### Milestone 4 — Free end-of-day data pipeline

**Goal:** Replace manual/stale snapshots with a controlled update process, without claiming real-time prices.

Work packages:
1. Verify at least one free, lawful, technically stable source for daily prices and its permitted use. A public webpage alone is not proof of API or redistribution rights.
2. If no source meets the gate, do not automate scraping or bypass controls; retain the latest available archive and display its actual as-of date.
3. Implement an append-only raw capture with source, retrieval timestamp, session date, checksum and schema version.
4. Normalize and validate ticker identity, OHLCV, duplicates, session dates, gaps, freshness and corporate actions.
5. Recompute dependent technical indicators and reports only after successful validation.
6. Publish a clear last-successful-session timestamp and a failure/stale warning. Never replace good data with a failed or partial update.
7. Add a scheduled post-close workflow only after the source adapter passes tests. Intraday data is optional and must be explicitly labelled delayed/live according to verified source terms.

Acceptance gate:
- Re-running a session is idempotent; raw history is immutable.
- Partial or stale batches are blocked from refreshing the user-facing current state.
- Failed updates preserve the last valid published snapshot and raise a visible status.
- No paid feed, secret credential or unapproved data source is required.

### Milestone 5 — Forecasting and historical validation

**Goal:** Build independent, evidence-based models for fast, short, medium, extended and long horizons.

Work packages:
- Construct point-in-time features and labels with no look-ahead or survivorship leakage.
- Separate development, validation and untouched holdout periods; use walk-forward evaluation, purging/embargo for overlapping outcomes and regime/liquidity slices.
- Include corporate actions, suspensions, delistings, price limits, missing sessions and realistic execution assumptions.
- Report probability of positive gross price return, target-hit rate, stop-first risk, gross expectancy, separately reported costs/net expectancy, calibration, confidence intervals and sample size.
- Compare against simple unconditional, momentum and liquidity baselines.
- Log forecasts before outcomes and monitor calibration drift.

Acceptance gate:
- Each horizon passes its own data, sample-size, calibration and robustness thresholds.
- No model borrows another horizon's probability.
- No model is promoted based on a single in-sample result or previously inspected diagnostic window.
- Until validated, forecasts remain unavailable and the decision gate remains closed.

### Milestone 6 — Portfolio, risk, exits and alerts

**Goal:** Turn validated research into a portfolio-monitoring workflow, not an order-execution system.

Work packages:
- Portfolio holdings, cost basis, realized/unrealized price return and cash allocation.
- Position sizing and concentration limits; sector, liquidity and drawdown exposure.
- Entry thesis, invalidation level, stop/target scenarios and exit reasons.
- Watchlists and configurable alerts for price, volume, financial releases, technical events and risk changes.
- Paper tracking and audit logs before any claim of operational effectiveness.

Acceptance gate:
- Portfolio calculations reconcile to transactions and holdings.
- Risk limits and exit logic have deterministic tests.
- Alerts are timestamped, deduplicated and explain their triggering conditions.
- No broker order placement is added.

### Milestone 7 — News desk and EGX video studio

**Goal:** Deliver the Egyptian market bulletin and original branded explainers.

Work packages:
- Ingest official disclosures and permitted news sources with publication/retrieval timestamps.
- Extract and verify tickers, material facts and numerical claims.
- Link news to issuer profiles and market events.
- Generate original Arabic scripts, narration and visuals under EGX Intelligence identity.
- Respect source access, quotation and media rights; do not rebrand or reproduce third-party videos.

Acceptance gate:
- Every factual claim is source-linked and timestamped.
- Unverified/conflicting items are held or labelled.
- Original video production, source attribution and ticker linking work end to end.
- Publication is blocked when factual or media-rights checks fail.

### Milestone 8 — Product hardening and release

- Unify navigation, terminology, Arabic presentation, responsive layouts and empty/error/loading states.
- Add accessibility, performance, security and dependency checks.
- Add end-to-end smoke tests for the principal user journeys.
- Add deployment health checks, rollback instructions and a visible data-status panel.
- Publish methodology, data limitations, release notes and a known-issues register.

Acceptance gate:
- A clean build and all required CI jobs pass on the exact release commit.
- Main pages load from the deployed site and all internal navigation/data links work.
- A failed data update cannot silently publish stale values as current.
- The platform explains what is measured, what is estimated, and what is unavailable.

## 4. Priority order and work discipline

1. **Now:** technical-analysis inventory and formula closure, in parallel with fundamental-data coverage and statement expansion.
2. **Next:** unified ticker profile and screener filters that consume the completed modules.
3. **Then:** free lawful end-of-day ingestion and freshness automation, only after source rights and stability are verified.
4. **After the data foundation:** multi-horizon forecasts and robust historical validation.
5. **Then:** portfolio, risk, alerts, news desk/video studio, and final product hardening.

A work item should be opened only when it has a named acceptance gate, owner/workstream, test plan and expected product outcome. Prefer one coherent PR per deliverable over repeated tiny documentation-only PRs. Research-only work must not block unrelated product completion unless it exposes a direct correctness or safety issue.

## 5. Definition of done for every feature

A feature is complete only when:
- its input/output contract and source provenance are documented;
- calculations and missing-value semantics are tested;
- its data freshness and quality state are visible;
- it is connected to the relevant user workflow;
- regression tests prove existing features were preserved;
- the exact PR head has successful required CI;
- limitations are disclosed and no unsupported production claim is made.

## 6. Current project status

| Workstream | Status at baseline | Next concrete outcome |
|---|---|---|
| Product shell and navigation | Implemented baseline | Preserve and integrate; do not rebuild |
| Technical analysis | Partial / imported outputs | Formula inventory, independent calculations, parity and UI integration |
| Fundamental analysis | Partial / scanner ratios plus limited audited samples | 299-name coverage register and prioritized source-backed statement expansion |
| Unified ticker profile | Not complete | One coherent view joining fundamentals, technicals and data quality |
| End-of-day data update | Not implemented as a complete adapter | Verify free lawful source, then build append-only scheduled pipeline |
| Multi-horizon forecasting | Research only / not production-ready | Point-in-time datasets and independent walk-forward models |
| Portfolio and alerts | Partial research foundations | Holdings, risk, exits and deterministic alerts |
| News desk / video studio | Initial section only | Verified ingestion and original production workflow |
| Release hardening | Ongoing | End-to-end checks and release gate |

**Immediate next engineering task:** produce a single technical-analysis inventory and a single fundamental-coverage register from the current repository state. Use those two artifacts to turn the remaining work into prioritized implementation batches; do not start another broad strategy experiment before the two core analysis modules are closed.
