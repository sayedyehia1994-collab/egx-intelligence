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
