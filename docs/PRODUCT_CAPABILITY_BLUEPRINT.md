# EGX Intelligence — Advanced Product Capability Blueprint

**Date:** 2026-12-29  
**Product rule:** all planned work must operate without paid subscriptions, paid data/API purchases, paid trials, or paid market-data feeds.  
**Coverage ambition:** every EGX-listed equity, market index, issuer disclosure and relevant public market event, with actual coverage measured rather than assumed.

This document defines approved product scope. It is not an implementation-completion report. Existing components must be audited before new code is written, and each capability must be marked implemented only after tests and evidence satisfy its acceptance criteria.

## 1. Data foundation and market-wide coverage

Build a canonical instrument master and a session-aware data foundation for the full EGX universe.

- Canonical ticker, issuer, ISIN or other identifiers only when supported by authoritative public evidence.
- Aliases, name changes, symbol changes, listing, suspension, resumption, delisting and instrument lifecycle history.
- Daily OHLCV, turnover, trades, indices, sector data and investor-category summaries only when available from a free source whose terms permit the intended use.
- Immutable raw source snapshots; separate normalized and derived layers.
- Source URL, publisher, publication time, retrieval time, effective/session date, checksum, schema version and rights assessment on each record.
- Per-field/per-security/per-session coverage, freshness, conflict and confidence reporting.
- Corporate-action event ledger for cash dividends, stock dividends, splits, rights issues, capital increases/reductions, mergers and suspensions.
- Explicit adjustment basis; no automatic price adjustment until event terms and effective dates are independently verified.
- No guessed identifiers, prices, volumes, dates or missing-value substitutions.

**Acceptance:** deterministic identity and session contracts, auditable source lineage, full-universe coverage report, anomaly tests, stale-data gates, and preservation of all raw source material.

## 2. Financial statements and fundamental intelligence

- Ingest public issuer financial statements, notes, auditor reports, interim results and annual reports where permitted.
- Parse balance sheet, income statement, cash-flow statement and statement of changes in equity.
- Normalize currencies, units, accounting periods, consolidation basis and restatements without losing originals.
- Calculate revenue/profit growth, gross/operating/net margins, EPS, ROE, ROA, leverage, liquidity, cash conversion, book value and valuation multiples when all inputs are valid.
- Separate recurring operating performance from one-off gains, impairment, FX effects and discontinued operations.
- Compare peers within sectors and detect deterioration/improvement over multiple periods.
- Explain every ratio with formula, source fields, period and caveats.

**Acceptance:** statement reconciliation tests, period comparability, unit/currency checks, restatement handling, formula fixtures and source-linked company analysis.

## 3. Technical analysis and market behaviour

- Reproducible trend, momentum, volatility and volume indicators.
- Support/resistance and supply/demand zones with method and evidence.
- Relative strength versus EGX indices and sector peers.
- Volume/liquidity changes, gaps, breakouts, false breakouts and volatility regimes.
- Market breadth, advance/decline, concentration and sector leadership where source coverage supports them.
- Candidate accumulation/distribution patterns must remain hypotheses, not asserted investor intent.
- Regime-aware analysis for suspended, illiquid, auction-only or otherwise inactive securities.

**Acceptance:** formula-level unit tests, validated input bars, corporate-action awareness, regime tests, and reproducible chart annotations.

## 4. Multi-horizon forecasting and uncertainty

Build independent models for 1–5 sessions, 1–4 weeks, 1–3 months, 3–6 months and more than 6 months.

- Predict target-specific outcomes, not a vague directional score.
- Report positive-return probability, expected gross price return, target-hit probability, stop-first risk, uncertainty interval, sample size and data confidence separately.
- Calibrate probabilities and monitor calibration drift.
- Use point-in-time features and strictly chronological train/validation/holdout splits.
- Use walk-forward evaluation, leakage tests, benchmark comparisons, regime analysis and robustness checks.
- Forecasts remain unavailable until minimum sample, calibration and positive-expectancy gates pass.

**Acceptance:** independent untouched holdout, reproducible model registry, calibration report, leakage tests and documented invalidation conditions.

## 5. Portfolio and risk intelligence

- Long-only portfolio construction and position sizing.
- Exposure by issuer, sector, liquidity and risk factor.
- Concentration and correlation monitoring.
- Volatility, drawdown, downside risk and stress scenarios.
- Entry/exit research, stop logic, gap risk and conservative intrabar handling.
- Benchmark comparison and performance attribution.
- Distinguish gross price return from estimated net results; do not hide costs or execution assumptions.

**Acceptance:** independent portfolio fixtures, stress tests, drawdown validation, concentration limits and realistic execution assumptions. No short selling, leverage or autonomous broker execution.

## 6. Disclosure and news intelligence

- Ingest official EGX disclosures and issuer-origin announcements from publicly accessible, permitted sources.
- Classify earnings, dividends, capital actions, board decisions, ownership, litigation, contracts, suspensions/resumptions and material events.
- Extract issuer, ticker, dates, amounts and claims with confidence and source references.
- Link every claim to the original document and relevant passage/page where possible.
- Distinguish confirmed facts, third-party commentary, platform analysis and forward-looking scenarios.
- Detect duplicates, revisions, conflicting reports and missing original attachments.
- Study event impact only after event timing, price basis and confounders are assessed.

**Acceptance:** claim-level provenance, ticker mapping tests, conflict resolution, revision history and publication blocking for unverified material claims.

## 7. Opportunity radar and market monitoring

- Rank explainable candidates using independently validated evidence.
- Detect changes in trend, liquidity, relative strength, volatility and fundamentals.
- Monitor market breadth, sector leadership, concentration and market regimes.
- Show counter-evidence, risk, data freshness and why a candidate entered or left the radar.
- Separate watchlist/research status from any trading decision.
- No signal becomes BUY-ready from sentiment, a high technical score or one backtest alone.

**Acceptance:** ranking reproducibility, no look-ahead, point-in-time evidence, false-positive review and transparent blocked/unavailable states.

## 8. Macro, ownership and governance context

- Public-source macro calendar for policy rates, inflation, FX and other material releases.
- Preserve announcement time, effective date, revisions and original source.
- Map macro events to sectors using explicit, reviewable relationships.
- Track public disclosures about major ownership, board and executive changes, related-party transactions and governance events.
- Do not infer undisclosed beneficial ownership or private investor positions.

**Acceptance:** effective-dated source records, revision handling, sector mapping documentation and no unsupported causal claims.

## 9. Delisted, suspended and inactive securities

- Retain historical listed-universe membership and security lifecycle dates.
- Include delisted and suspended instruments in historical research when reliable data exists.
- Preserve inactive/auction-only/exceptional regimes as distinct labels.
- Prevent survivorship bias and avoid treating inactive securities as ordinary continuous trading.

**Acceptance:** point-in-time universe reconstruction, lifecycle tests, regime-specific evaluation and documented exclusions.

## 10. Platform reliability, security and operations

- Scheduled daily post-close ingestion based on the official trading calendar and confirmed session completion.
- Idempotent jobs, retries, partial-failure handling and run manifests.
- Freshness, completeness, source availability and pipeline-health monitoring.
- Alert on missing sessions, broken source formats, unexpected coverage drops and stale data.
- Backups and tested restore procedures for raw and normalized records.
- Secrets hygiene, least privilege, dependency review, reproducible builds and rollback.
- Keep the UI operational when a source is unavailable, but show the actual last-updated time and coverage status.

**Acceptance:** workflow integration tests, failure simulations, restore drill, alert tests, idempotency and reproducible deployment.

## 11. Research UX, reporting and explanation

- Market overview and daily/weekly/monthly reports.
- Company profile with fundamentals, technical research, disclosures, corporate actions and data quality.
- Screener, peer comparison, interactive charts and watchlists.
- Forecast/risk pages with assumptions and uncertainty.
- News desk and source-linked disclosure timeline.
- Alert center and research/performance ledger.
- Every score or signal explains its evidence, counter-evidence, data status, model version, assumptions and invalidation conditions.

**Acceptance:** UI/API contract tests, accessible blocked/unavailable states, source links and consistency between displayed outputs and underlying records.

## 12. Investor activity and liquidity context

Use public investor-category or transaction summaries only when they are available without payment and permitted for the intended use.

- Preserve aggregation level and reporting delay.
- Compare investor categories and turnover only on like-for-like periods.
- Do not claim that category flows prove accumulation, distribution or future direction.
- Suppress analysis where disclosure granularity or sample coverage is inadequate.

**Acceptance:** source and delay labels, aggregation checks, missingness reporting and tests against over-interpretation.

## Earnings quality and accounting-risk observations

- Generate descriptive issuer-level observations from source-grounded audited financial metrics.
- Surface non-recurring gains, fair-value revaluation gains, non-controlling-interest basis, acquisitions, consolidation-perimeter changes, comparability limits and unverified cash capex.
- Preserve the reporting period, consolidation basis, currency, audit status and original source links.
- Show operating-cash-to-net-profit as a period-specific observation; do not infer fraud, manipulation or sustainable earnings from a single ratio.
- Mark free cash flow unavailable when cash capex is unverified; never estimate or backfill the missing amount.
- Do not create an opaque earnings-quality score or issuer ranking without a separately validated methodology and adequate multi-period/sector coverage.

**Acceptance:** reproducible report from the audited metrics index, descriptive-only contract tests, explicit sample-coverage warning, source provenance and Control Center fail-closed integration.

## 13. Free-source policy and prohibited approaches

Allowed:
- Public official exchange and issuer pages/documents where terms permit collection and use.
- Public government/statistical releases.
- Public datasets with clear compatible reuse terms.
- User-provided data where the user has the right to provide it.

Not allowed:
- Paid data subscriptions, paid APIs, paid feeds, paid trials or purchasing data packages.
- Circumventing authentication, paywalls, rate limits, robots/access restrictions or technical controls.
- Treating a publicly reachable endpoint as proof of permission to automate, store or redistribute its contents.
- Republishing copyrighted data or documents beyond permitted use.
- Filling gaps with fabricated, inferred or untraceable values.

When free sources cannot supply complete prices, report the gap explicitly and continue with legally available disclosures, fundamentals, macro context and research infrastructure. A free-data limitation must never be hidden behind a synthetic or stale value.

## 14. Delivery order and dependency graph

1. Instrument identity, source rights, raw storage, coverage and freshness.
2. Corporate actions, lifecycle history and normalized market/fundamental contracts.
3. Financial statements and fundamental analysis.
4. Technical/market behaviour and regime classification.
5. Disclosure/news claim extraction and event ledger.
6. Historical datasets, point-in-time universe and backtest integrity.
7. Forecasting and probability calibration.
8. Portfolio/risk and opportunity radar.
9. Macro/ownership/investor context.
10. Reliability, reporting and UI completion.

Parallel work is allowed only where contracts are stable. Do not implement duplicate engines before auditing existing code.

## 15. Global quality and safety gates

- Long-only research only; no short selling, leverage or autonomous trade execution.
- No paid subscriptions or data procurement.
- No production claims without verified evidence.
- No forecast without chronological holdout and calibration.
- No raw data mutation.
- No use of stale, conflicting or unlicensed data in dependent calculations.
- No strategy promotion from synthetic fixtures or one favorable metric.
- Every feature has tests, provenance, limitations and observable status.
- No merge to `main` without explicit user approval.


## 16. Liquidity and tradability intelligence

- Measure turnover, traded-value consistency, zero/low-activity sessions, spread proxies only when valid inputs exist, and liquidity droughts.
- Estimate position liquidation horizons using transparent participation assumptions and historical activity.
- Model market impact as a scenario range, never as a guaranteed execution price.
- Flag apparent activity spikes that are not supported by sustained traded value.
- Distinguish executable liquidity from indicative or delayed public summaries.

**Acceptance:** unit-tested liquidity metrics, stale/zero-volume handling, explicit assumptions, and no false precision when order-book/trade data are unavailable.

## 17. Market microstructure and auction regimes

- Represent price limits, halts, resumptions, auctions and special trading states when publicly documented.
- Analyze gaps, price-limit touches, auction outcomes and intraday structure only when permitted intraday data exists.
- Separate continuous trading, auction, suspended, illiquid and exceptional sessions.
- Detect unusual market-structure patterns without alleging manipulation absent evidence.

**Acceptance:** regime-aware session labels, event provenance, correct handling of missing intraday data and regression tests for exceptional sessions.

## 18. Total-return and corporate-action accounting

- Calculate price return and total return separately.
- Incorporate verified cash dividends, stock dividends, splits, rights issues, capital changes and reinvestment assumptions.
- Preserve raw unadjusted prices and store derived adjusted series separately with a fully auditable adjustment ledger.
- Mark return series incomplete when corporate-action terms or dates are unverified.

**Acceptance:** hand-calculated fixtures, ex-date/record-date/payment-date semantics, rights valuation assumptions and reconciliation tests.

## 19. Earnings quality and accounting red-flag research

- Compare earnings with operating cash flow and working-capital movements.
- Monitor receivables, inventory, payables, capitalized costs, one-off gains and FX effects.
- Track auditor opinions, emphasis-of-matter paragraphs, restatements and changes in accounting policy.
- Treat red flags as explainable screening indicators requiring human review, not accusations of fraud.

**Acceptance:** period-consistent ratios, audited statement mappings, false-positive review, and source-linked explanations.

## 20. Valuation and scenario-based fair-value research

- Support DCF only when cash-flow, discount-rate and terminal assumptions are available and defensible.
- Add sector-relative multiples and asset-based methods where appropriate.
- Produce bear/base/bull ranges and sensitivity to growth, margins, rates, FX and terminal assumptions.
- Show valuation date, input periods, source lineage, assumptions and uncertainty.
- Never label a model estimate as an objective or guaranteed fair price.

**Acceptance:** independent formula fixtures, sensitivity tests, peer comparability checks and explicit insufficient-data states.

## 21. Event studies and causal research

- Study issuer events, macro announcements, dividends, earnings, capital actions and sector shocks.
- Define event windows and benchmarks before analysis.
- Test confounders, overlapping events, leakage, selection bias and multiple testing.
- Distinguish descriptive event association from causal claims.

**Acceptance:** reproducible event definitions, robust standard errors where appropriate, multiple-testing controls and point-in-time event data.

## 22. Cross-company and sector transmission map

- Map only publicly documented issuer relationships, sector exposures, supply/customer links and cost/revenue sensitivities.
- Model direct and indirect transmission scenarios with explicit assumptions.
- Preserve evidence for each graph edge and distinguish confirmed relationships from analyst hypotheses.
- Avoid inferring confidential supply contracts or undisclosed dependencies.

**Acceptance:** edge-level citations, confidence labels, update history and tests preventing unsupported relationships from being presented as facts.

## 23. Anomaly and integrity surveillance

- Detect outliers in prices, volumes, statements, disclosures, identifiers and source revisions.
- Compare independent public sources when available and legally usable.
- Track suspicious-looking patterns as alerts for review, not proof of misconduct or manipulation.
- Quarantine conflicting inputs from dependent signals until reconciled.

**Acceptance:** explainable anomaly features, benchmark fixtures, alert audit trail and safe handling of false positives.

## 24. Scenario simulator and stress laboratory

- Simulate market, sector, issuer and portfolio scenarios for rates, FX, inflation, index drawdowns, liquidity shocks and earnings revisions.
- Support correlated and idiosyncratic shocks with transparent assumptions.
- Report sensitivity ranges and limitations rather than single deterministic outcomes.
- Keep simulated results separate from observed market history and never present synthetic scenarios as historical evidence.

**Acceptance:** deterministic scenario fixtures, parameter validation, reproducibility and clear observed-vs-simulated labeling.

## 25. Research decision ledger

- Timestamp every hypothesis, watchlist event, forecast and research signal with the information available at that moment.
- Store model/version, inputs, evidence, counter-evidence, confidence, invalidation conditions and data quality.
- Evaluate outcomes at predeclared horizons (e.g. 5/20/60 sessions) with survivorship-safe price/total-return series.
- Record misses and false positives; do not rewrite historical decisions after outcomes are known.

**Acceptance:** immutable decision snapshots, point-in-time reconstruction and outcome evaluation tests.

## 26. Model health and drift monitoring

- Monitor calibration, discrimination, forecast error, feature drift, regime drift and coverage drift.
- Define minimum evidence thresholds and automatic suppression rules for deteriorating models.
- Require documented retraining and revalidation; never silently replace a production model.
- Maintain a model registry with versioned artifacts, evaluation windows and rollback metadata.

**Acceptance:** synthetic drift fixtures for code testing only, model suppression tests, reproducible evaluation and rollback drills.

## 27. Personal research workspace

- Multiple watchlists, notes, tags, thesis tracking and user-defined alerts.
- Compare companies and save research snapshots.
- Keep user notes separate from official facts and model-generated analysis.
- Export reports only within source licensing and copyright limits.

**Acceptance:** persistence/privacy tests, alert condition tests, clear provenance and separation of user annotations from verified source records.

## 28. Liquidity, accounting, valuation and event-study cross-checks

The control plane must reconcile outputs across engines. Examples:
- A technical breakout with poor liquidity is flagged as difficult to trade.
- Strong reported earnings with weak cash conversion triggers an earnings-quality review.
- A valuation output with stale statements is suppressed.
- A total-return series with unresolved corporate actions is marked incomplete.
- An event study with overlapping material events is qualified or blocked.
- A model forecast during severe feature/coverage drift is suppressed.

**Acceptance:** cross-engine conflict fixtures, explicit block reasons and no silent override of a failed upstream gate.

## 29. EGX Intelligence Control Center

A supervisory layer across the whole platform, not another independent signal generator.

- Live status of each scheduled pipeline and research engine.
- Last successful run, actual source/session timestamps, coverage and freshness.
- Failed jobs, partial publishes, source changes, schema drift and unresolved anomalies.
- Dependency graph showing which calculations are blocked by which upstream issue.
- Conflicts between fundamental, technical, liquidity, event and risk engines.
- Model-health status, active suppressions and rollback readiness.
- Evidence-backed release gates and an auditable history of overrides.
- Daily post-close, weekly and monthly operational/research summaries.

**Acceptance:** deterministic health aggregation, failure simulations, no green status when critical dependencies are stale/missing, and end-to-end observability tests.

## 30. Updated delivery sequence

1. Source rights, security master, lifecycle history, raw snapshots, coverage and freshness.
2. Corporate actions, session regimes, total-return ledger and liquidity-safe market contracts.
3. Financial statements, fundamental ratios, earnings quality and accounting red flags.
4. Technical/market behaviour, microstructure and sector breadth.
5. Disclosure/news extraction, event ledger, event studies and transmission graph.
6. Valuation and scenario research with source-linked assumptions.
7. Point-in-time historical universe, decision ledger and robust backtesting.
8. Calibrated multi-horizon forecasts and model drift monitoring.
9. Long-only portfolio risk, liquidity-aware sizing and stress laboratory.
10. Opportunity radar, personal research workspace and explainable alerts.
11. EGX Intelligence Control Center, reliability, backups and reporting.
12. UI integration only after contracts, quality gates and evidence are stable.


## Initial Control Center implementation boundary

The first implementation is a deterministic, read-only CI artifact built by `scripts/build-control-center.mjs`. It aggregates existing evidence rather than duplicating research engines. Missing inputs remain unknown; unresolved corporate actions and price discontinuities block dependent use; an empty unconnected news feed is explicitly unavailable; and forecasts/portfolio execution remain non-production. A CI run timestamp is operational metadata only and must never be substituted for source or market-session freshness. This initial slice does not yet provide a live dashboard, alert delivery, full per-security dependency propagation, model drift monitoring, or override workflows.


The first Control Center slice also emits a capability dependency graph. It explicitly marks source-rights, source-freshness, liquidity/tradability, microstructure, model-health, valuation-input and macro/ownership evidence as unknown until supplied by validated reports. Personal workspace remains not started. Downstream capability status is derived from upstream gates; unknown, unavailable, review-required and blocked states propagate rather than being treated as success.
