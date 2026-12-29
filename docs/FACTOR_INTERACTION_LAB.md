# Factor Interaction Lab

## Purpose and status

This lab is an exploratory study of pre-registered factor pairs. It is not a trading strategy, forecast, BUY signal, portfolio simulation, or production validation. The output remains `exploratory_factor_interaction_diagnostics_not_validated`.

## Period policy

- Development: 2019–2022. Factor quintile cutoffs are learned only on this partition and then frozen.
- Validation: 2023. Eligible pairs are ranked on validation data only.
- 2024–2026: previously viewed diagnostic data only. It is not an untouched holdout, must not be described as independent out-of-sample evidence, and must never select pairs.
- No untouched holdout is currently available.

Both signal date and exit date must fall inside the same partition; cross-boundary observations are excluded.

## Protocol

- Signals use information through the signal close.
- Entry is the next available ticker-traded-bar close.
- Exit is the close after five subsequent ticker-traded bars.
- Five factor pairs are compared using the top two quintile bins on both factors versus the bottom two bins on both factors.
- Minimum validation sample size is required in both comparison cells before a pair is eligible for research ranking.
- Calendar freshness gates are sensitivity analyses only; they do not replace the primary unfiltered sample.

## Interpretation limits

- Pair choices were motivated by prior exploratory research; pre-registration for this run does not erase selection bias.
- Forward observations overlap across dates and are clustered by ticker, so raw row counts overstate independent information.
- The surviving-ticker universe creates survivorship bias; point-in-time constituent history is incomplete.
- Returns are gross price-only; fees, slippage, corporate actions and executable liquidity are not independently validated.
- No multiple-testing correction or portfolio-level simulation is applied.
- Results remain research-only. No BUY signals, short selling, leverage, automatic execution or production approval are authorized.
