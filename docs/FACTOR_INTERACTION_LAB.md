# Factor Interaction Lab

## Purpose and status

This lab is an exploratory study of pre-registered factor pairs. It is not a trading strategy, forecast, BUY signal, portfolio simulation, or production validation. The output status remains `exploratory_factor_interaction_diagnostics_not_validated`.

## Period policy

- Development: 2019–2022. Factor quintile cutoffs are learned only on this partition and then frozen.
- Validation: 2023. Eligible pairs are ranked on validation data only.
- 2024–2026: previously viewed diagnostic data only. It is not an untouched holdout, must not be described as independent out-of-sample evidence, and must never select pairs.
- No untouched holdout is currently available. The report explicitly sets `untouchedHoldoutAvailable: false`.

Every observation is assigned to a partition only when both its signal date and exit date fall inside that same partition. Cross-boundary observations are excluded.

## Protocol

- Signals use information through the signal close.
- Entry is the next available ticker-traded-bar close.
- Exit is the close after five subsequent ticker-traded bars.
- Five pre-registered pairs are compared using the top two quintile bins on both factors versus the bottom two bins on both factors.
- Minimum validation sample size is required in both comparison cells before a pair is eligible for research ranking.
- Calendar freshness gates are sensitivity analyses only; they do not replace the primary unfiltered sample.

## Interpretation limits

- Pair choices were motivated by prior exploratory research; pre-registration for this run does not erase selection bias.
- Forward observations overlap across dates and are clustered by ticker, so raw row counts overstate independent information.
- The current surviving-ticker universe introduces survivorship bias; a point-in-time constituent universe is not available.
- Returns are gross price-only. Fees, slippage, corporate actions, and executable liquidity are not independently validated.
- No multiple-testing correction or portfolio-level simulation is applied.
- Ticker-bar lookbacks can span long calendar gaps; freshness sensitivity should be interpreted as a diagnostic, not a certification.

No pair or factor combination is promoted to a trading signal, production use, short selling, leverage, or automatic execution.
