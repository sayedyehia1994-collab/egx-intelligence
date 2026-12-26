# Short-horizon decision model specification

## Product objective
Rank EGX instruments for possible +2% and +3% moves over 2, 3, 4 and 5 trading sessions. The product must estimate separate calibrated probabilities for each target/horizon and separately estimate stop-first risk. It must never describe a target as certain.

## Current status
NOT PRODUCTION READY. The imported probability model (egx-prob-2.0) targets +2% within one session only. It must not be stretched or relabelled as a 2–5 session forecast. The current independent repository does not yet contain the complete, validated OHLCV panel needed to train and evaluate the requested horizons. The UI therefore exposes an explainable technical setup ranking only, not a forecast or BUY recommendation.

## Required data
- Daily OHLCV bars with source, exchange session, fetched_at, currency and instrument identity.
- Explicit corporate-action adjustments and delisting/suspension handling.
- Trading calendar and price-limit/auction rules where available.
- Transaction costs, spread and slippage assumptions.
- Point-in-time fundamentals/news only if their publication timestamps are preserved.

## Label definitions
For each signal formed after session t close, define entry at the next realistically executable price (not the same close by default). For each horizon h in {2,3,4,5} sessions and target g in {2%,3%}, label whether executable high reaches entry*(1+g) within h sessions. Separately label whether the stop level is reached first. If target and stop are both crossed in the same bar and intraday ordering is unavailable, apply the conservative stop-first assumption. Include timeout, gap-through and unfilled-entry outcomes.

## Evaluation
- Chronological walk-forward folds; no random train/test split.
- Purged/embargoed boundaries where labels overlap.
- No look-ahead in indicators, pivots, resistance/support or universe membership.
- Include survivorship, delisted/suspended instruments, corporate actions, price limits, spread, fees and slippage.
- Report base rate, precision/recall, Brier score, log loss, calibration curves, confidence intervals, coverage, expectancy, max drawdown and turnover.
- Compare against unconditional base rate and simple momentum/liquidity baselines.
- Require adequate sample sizes by horizon, target, regime and liquidity bucket.
- Refit only on past data; freeze model/version and log every forecast.

## Decision policy
A candidate is not a BUY solely because its technical score is high. BUY requires fresh validated data, verified instrument identity, positive calibrated net expectancy, acceptable probability of stop-first loss, minimum liquidity, and portfolio risk capacity. Otherwise return WAIT or NO TRADE with reason codes. Forecast confidence is separate from setup score.

## Current interface semantics
The current radar score is a transparent confluence score, not a probability. The +2%/+3% price levels are arithmetic reference levels only. The 2–5 session probability fields remain unavailable until the model passes the above acceptance gates.
