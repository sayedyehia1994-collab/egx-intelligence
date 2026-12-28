# EGX Intelligence — Research Closure Gate

Status: draft research protocol; not evidence of strategy performance.

## Purpose

Close the current research phase with one reproducible decision: either a long-only EGX strategy demonstrates a robust, economically viable edge under a frozen protocol, or the report records that no edge has been established. Engineering completion and passing CI are not investment evidence.

## Scope and hard constraints

- EGX listed equities only.
- Long-only. No short selling, leverage, or automated live trading.
- No BUY/SELL production signal is enabled by research output.
- No adjusted-price admission until the relevant corporate action, share-count basis, and source evidence are reconciled.
- Historical performance is not admitted when the instrument was in a post-delisting OTC, inactive-market, or special-trading regime.
- Hard-regime exclusions apply to the full feature lookback through the forward outcome exit, not merely the signal date.
- Other issuer-event windows remain contextual/sensitivity information unless a pre-registered rule explicitly excludes them.

## Data admission gates

Every instrument-observation must retain:
- stable ticker/issuer identity and the applicable listing/trading regime;
- source and retrieval provenance for prices and event dates;
- raw OHLCV validity and ticker-specific calendar gaps;
- corporate-action and dividend basis status;
- suspension, inactive-market, special-mechanism, and final-delisting intervals;
- explicit missingness and coverage diagnostics.

A surviving-ticker-only universe is not a point-in-time universe. Until historical constituents and delisted instruments are reconciled, results must carry survivorship-bias status and cannot be called a market-wide historical proof.

## Research protocol

1. Freeze the hypothesis, features, thresholds, horizons, entry/exit rules, universe, costs, and risk limits before the confirmatory test.
2. Keep a complete trial ledger: every feature, parameter combination, strategy variant, and failed experiment counts as a research trial.
3. Use chronological development and validation only for model design and selection.
4. The 2024–2026 sample has already been inspected in project research. It is diagnostic only, not an untouched holdout.
5. A confirmatory result must use data collected after the protocol is frozen (prospective paper test), or another genuinely unseen dataset that has not influenced feature or strategy selection.
6. No overlapping forward labels in the confirmatory inference; report ticker and calendar-block dependence explicitly.
7. Apply family-wise research controls: Benjamini–Hochberg FDR where appropriate, a selection-bias diagnostic such as CSCV/PBO across the recorded trial family, and a Deflated Sharpe Ratio or equivalent adjustment where a Sharpe-based claim is made.
8. Use ticker-cluster and calendar-block resampling; ordinary IID standard errors are not sufficient for overlapping cross-sectional time-series observations.

### Confirmatory evaluation window and stopping rule

This protocol uses a prospective paper-evaluation window; the previously viewed 2024–2026 sample is not reused as confirmatory evidence.

- **Protocol freeze deadline:** 2027-01-31 23:59 Africa/Cairo. Before this deadline, freeze and version the exact candidate strategy, universe, feature definitions, thresholds, horizons, entry/exit logic, costs, execution assumptions, risk limits, data gates, minimum evidence thresholds, and trial ledger.
- **Fixed evaluation window:** 2027-02-01 through 2028-01-31 inclusive, using every eligible EGX trading session in that calendar interval.
- **Single evaluation:** evaluate performance once, after the final session and the complete source archive for the window are frozen. No interim Sharpe, expectancy, win-rate, drawdown, equity-curve, or strategy-ranking review is permitted during the window.
- **Permitted monitoring:** data integrity, source availability, corporate actions, listing/trading status, operational safety, and system health may be monitored without exposing or using interim performance outcomes to change the strategy.
- **No early stopping or extension:** do not stop early because results look favorable or unfavorable, and do not extend the window to improve sample size or rescue a weak result. If a required data/safety gate fails, or a pre-registered minimum evidence threshold is not met at the fixed end date, report **inconclusive / no validated edge established**.
- **Protocol changes:** any post-freeze change to the strategy, features, universe, thresholds, costs, execution assumptions, or risk controls invalidates this confirmatory test. A changed strategy requires a new protocol version and a later fixed evaluation window registered before that window begins.
- **Missed freeze deadline:** if the complete protocol is not frozen by 2027-01-31, the 2027-02-01 window cannot be called confirmatory; define a new prospective window before collecting its first session.

### Bounded price-event context review

For this closure pass, manually review no more than the first **15** entries in the final frozen `unmatchedPriority` snapshot, in its published rank order. Each reviewed item must end in one of two states: source-backed event context/hard-regime quarantine, or explicitly unresolved and still excluded from performance claims. Do not recursively expand the list or repeatedly re-rank it after each discovery. All remaining unlinked transitions stay quarantined. Any broader event-research pass requires a new dated scope and a separately versioned protocol.

## Portfolio and execution admission

The final candidate must be tested as a capital-constrained, long-only portfolio with:
- realistic brokerage, exchange, stamp/tax, spread, slippage, and market-impact assumptions;
- ticker-specific liquidity and capacity limits;
- price-limit, suspension, stale-price, partial-fill, and order-queue constraints where data permits;
- position, sector/concentration, turnover, and cash controls;
- daily mark-to-market and drawdown computed from the portfolio equity curve;
- a verified EGX total-return benchmark, or an explicit statement that benchmark-relative performance cannot be assessed.

Illustrative cost scenarios are sensitivity tests, not verified actual execution costs.

## Decision rule

A candidate is **not validated** unless all data, temporal, statistical, and execution gates pass on the frozen confirmatory sample. The decision report must show:
- net expectancy and confidence intervals after costs;
- sample size, number of trials, PBO/selection-bias diagnostics, FDR-adjusted results, and dependence-aware intervals;
- annual and regime stability, worst periods, drawdown, concentration, turnover, and capacity;
- benchmark comparison where a verified benchmark exists;
- all failed tests, unavailable evidence, and unresolved limitations.

A positive backtest, a successful CI run, or a nominal p-value alone is never sufficient. If any required gate is unavailable or fails, the conclusion remains **no validated edge established**.

## Current known limitations

- The historical universe is not yet proven point-in-time.
- Some corporate-action price bases remain unverified.
- Several market-data quality cases require review or quarantine.
- The 2024–2026 period is previously viewed, not untouched.
- The legacy open field is a previous-close proxy, not a verified executable opening price.
- Actual market impact, order queue, partial fills, and a verified EGX total-return benchmark are not fully available in the current research inputs.

This gate is intended to stop endless exploratory iteration. New exploratory ideas must not change the frozen confirmatory protocol or contaminate its future unseen test.
