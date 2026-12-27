# Technical-analysis inventory

**Repository:** `sayedyehia1994-collab/egx-intelligence`  
**Baseline inspected:** 2026-12-27  
**Imported snapshot as-of:** 2026-12-24

## Executive status

Technical analysis is **partially implemented, with imported outputs and a separate explainable setup-ranking layer**. It is not yet a complete independent indicator engine. The active application reads scanner-derived values plus imported signal, pattern, probability and support/resistance snapshots. The new repository does not currently contain a consolidated technical-indicator calculation module that independently rebuilds all displayed values from admitted OHLCV history.

The legacy snapshot is explicitly retained as an immutable reference input. Do not overwrite it or silently describe it as a live feed.

## Current technical inputs and measured coverage

| Input | Current coverage | What it contains | Current limitation |
|---|---:|---|---|
| `screener.json` | 299 tickers | Price/returns, turnover, relative volume, SMA20/50/200, RSI, ADX, scanner technical ratings, 52-week range, sector and descriptive fields | Imported scanner snapshot; field coverage varies; not a locally recomputed indicator series |
| `signals.json` | 230 tickers | 14 signal fields: VA breakout inputs, 20-session high, divergence flags/age, CCI, Supertrend, Chandelier, PSAR, swing and Ichimoku state | Imported output; field definitions are recorded in the source rule text but calculation parity is not implemented in this repository |
| `levels.json` | 244 tickers | Close, bar count, SMA50/200 duration fields, support and resistance clusters | Imported level output; no active independent rebuild in this repository |
| `patterns.json` | 91 pattern rows | Pattern labels, side, event count, excess returns, t-statistics, hit rates and verdicts | 54 rows measured; 24 graded; measurement metadata says the measurement panel covered 54 rows |
| `probability.json` | 235 scored tickers; 29 unscored | Logistic model using volatility/activity and support/resistance features | Target is +2% within one session; 36,896 fit rows and 24,598 holdout rows; this is not a five-horizon forecast engine |
| `backtest-results.json` | Existing report snapshot | Historical price-only test output | Separate from a complete point-in-time production forecast pipeline |

The source snapshot metadata identifies 2026-12-24 as the as-of session. Its source is the legacy repository snapshot recorded in `data/legacy-snapshot/manifest.json`.

## Active application logic

- `assets/decision-engine.js` calculates an explainable technical setup score from scanner fields, imported signals, support/resistance, liquidity and data-quality/identity gates. The code explicitly describes the score as a setup ranking, not a return forecast.
- The decision engine defines five horizon labels, but a horizon is only treated as calibrated when a forecast registry record explicitly passes its validation conditions. The labels alone are not evidence of a validated model.
- `assets/backtest-engine.js` is a deterministic OHLC evaluator for supplied bars and signals. It handles duplicate signals, entry modes, same-bar stop/target ambiguity and reports gross price-only returns. It does not itself calculate the indicator registry.
- `assets/market-intelligence.js` calculates descriptive market breadth and sector-rotation summaries from already supplied scanner fields. It is not a per-ticker indicator engine.

## Formula inventory still required

The next implementation batch must register every technical value shown or consumed by the UI, including:

1. SMA20, SMA50, SMA200 and price-vs-average states.
2. RSI, ADX, relative volume and scanner technical ratings.
3. VA breakout, 20-session high, value-area high and point of control.
4. Divergence: pivot confirmation, participating oscillators/volume measures, event age and confirmation window.
5. CCI and CCI crossing.
6. Supertrend direction/value and reversal events.
7. Chandelier direction/exit, PSAR crossing and swing state.
8. Ichimoku cloud, Tenkan/Kijun relationship and cross state.
9. Support/resistance pivots, clustering, touch counts and ranking.
10. Pattern event definitions and the statistical measurement contract.
11. Probability-model features, fit/holdout chronology, target labels, calibration and applicability limits.
12. Opportunity-radar score components, missing-evidence treatment and hard eligibility gates.

For every item, record formula, parameters, exact input columns, warm-up, session/date convention, missing-value semantics, gap handling, corporate-action basis, look-ahead test, source provenance and current UI consumers.

## Blocking correctness gates

- The current ticker master contains 299 records, all marked `source_symbol_unverified`; zero are currently verified. Do not treat the market-wide instrument map as authoritative.
- Corporate-action and raw-versus-adjusted price-basis limitations remain unresolved. Do not back-adjust or recompute on an assumed basis.
- Historical OHLCV must be admitted with explicit ticker identity, date ordering, duplicate handling, valid OHLC relationships, gap diagnostics and source provenance.
- Insufficient history must remain unavailable; it must not become zero or a false neutral signal.
- Each output at session t must use only information available through t. Add prefix-invariance tests for every registered calculation.
- Imported values may be used as parity references, not as targets to tune formulas until they match.
- No setup score or uncalibrated probability may authorize a production BUY decision.

## Acceptance sequence

1. Create a typed/structured registry of all displayed technical metrics and their definitions.
2. Implement deterministic calculations in the active repository with hand-calculated fixtures and edge cases.
3. Add prefix-invariance, gap, short-history, duplicate-date, zero-volume and corporate-action-boundary tests.
4. Produce per-field parity reports against the imported snapshot; explain discrepancies.
5. Rebuild chart, signals, levels and radar outputs only after the relevant calculations pass.
6. Display per-ticker as-of date, source, coverage and quality status.

**Definition of done:** every technical value displayed by the platform is reproducible from admitted inputs, has a documented formula and passing tests, and exposes its data limitations. Until then, technical analysis remains partial/import-backed.
