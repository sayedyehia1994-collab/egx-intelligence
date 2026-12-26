# Multi-horizon profit-first decision model

## Product objective
Find EGX opportunities with the strongest evidence of a positive, realizable gross price return. Report transaction costs separately; do not subtract brokerage, platform fees or service charges from the gross stock-return metric. Do not optimize for a fixed holding period or a small fixed target. A slower opportunity with a stronger risk-adjusted expected gain may rank above a fast, low-upside move.

## Independent horizons
Maintain separate models and evaluations for:
- Fast: 1–5 trading sessions.
- Short: 1–4 weeks.
- Medium: 1–3 months.
- Extended: 3–6 months.
- Long: more than 6 months.

These are product research buckets, not promises that every instrument has a forecast at every horizon. A model is unavailable until it passes its own data, sample-size, calibration and robustness gates. Never transfer probabilities between horizons.

## Required data
- Point-in-time daily OHLCV and, where available, intraday bars with source, session, fetched_at, currency and verified instrument identity.
- Explicit corporate-action adjustments, delisting/suspension handling and historical universe membership.
- Exchange calendar, price limits, auctions and realistic execution assumptions.
- Spread, fees, slippage, liquidity/market-impact estimates.
- Point-in-time fundamentals with publication timestamps for medium/long horizons.

## Labels and outcomes
For every signal generated using information available at decision time, simulate entry at the next realistically executable price. Evaluate multiple upside outcomes and a risk-defined exit for each horizon. Record positive-return outcome, gross price return, net return after separately reported costs, maximum adverse/favourable excursion, time to target, stop-first outcome, timeout, gap-through and unfilled-entry outcomes. If target and stop are both touched in one daily bar and intraday ordering is unknown, use the conservative stop-first assumption.

## Evaluation and approval
- Chronological walk-forward validation, purging/embargo for overlapping labels, no random split.
- No look-ahead in indicators, support/resistance, fundamentals or universe membership.
- Include survivorship, corporate actions, suspensions, price limits, fees, spread, slippage and market impact.
- Report base rates, probability of positive gross price return, target-hit probability, stop-first probability, gross expectancy, and separately reported net expectancy after costs, Brier score, log loss, calibration, confidence intervals, coverage, drawdown and turnover.
- Compare with unconditional, momentum and liquidity baselines.
- Require adequate sample sizes by horizon, market regime and liquidity bucket.
- Keep setup strength, forecast probability, expected gross price return, separately reported net return after costs, and data confidence as separate fields.
- Freeze model versions, log forecasts and monitor live calibration/drift.

## Decision policy
A technical score alone can never authorize BUY. A trade may pass the gate only when data is fresh, instrument identity is verified, evidence coverage is adequate, the horizon-specific model is validated, expected gross price return is positive, with transaction costs reported separately, stop-first risk is within a separately approved limit, liquidity is sufficient and portfolio risk capacity is available. Otherwise return WAIT or NO TRADE with explicit reasons.

## Current status
NOT PRODUCTION READY. The repository does not yet contain a complete, validated, point-in-time historical panel across the above horizons. The imported probability model (egx-prob-2.0) targets +2% within one session only and must not be repurposed for other horizons. The interface therefore shows an explainable technical ranking and arithmetic reference levels only; all horizon forecasts remain unavailable and the execution gate stays closed.
