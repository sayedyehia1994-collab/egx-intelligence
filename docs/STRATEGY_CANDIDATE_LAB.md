# Strategy Candidate Lab

The candidate lab is an exploratory event-level comparison, not a production strategy, portfolio backtest, or recommendation. Signals are close-confirmed and evaluated using the next available traded-bar close, a one-position-per-ticker constraint, and a stop-first same-bar policy. Reported returns are gross price-only and exclude transaction costs.

## Period policy

- Development: 2019–2023.
- 2024–2026: previously viewed diagnostic data only. It is not an untouched holdout and must not be described as independent out-of-sample validation.
- No untouched holdout is currently available. Prospective trials must be registered before execution; the registry and return-matrix/CPCV gates govern later bias-aware research.

## Interpretation

The lab compares candidate families and parameter variants on historical data that have already been viewed. Negative gross expectancy or profit factor below 1 is evidence against promotion, not a reason to keep tuning on the same period. The surviving-ticker universe, proxy-open execution, unverified corporate-action basis, and absent transaction costs remain limitations. No candidate is promoted to BUY signals, short selling, leverage, automation, or production use.
