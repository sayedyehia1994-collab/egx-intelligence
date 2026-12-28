# Lookback and Coverage Sensitivity Research Protocol

## Purpose

Measure whether factor-study results are materially dependent on irregular ticker-bar spacing and sparse archive coverage. This is a research sensitivity study, not a new production eligibility rule.

## Observation timing

Each observation is evaluated using data available through its signal close only. Quality measurements use:
- The trailing 21 bars for a nominal 20-bar lookback (first and last close included).
- The trailing 200 ticker bars for the SMA200 context.
- The maximum calendar-day gap between consecutive ticker bars in each window.
- The calendar span of each window.
- The density of 200 ticker bars within the shared archive index slots between the first and last bar in that trailing window.

The shared index is a legacy archive date index. It is not an official EGX trading calendar. Density is therefore a diagnostic proxy, not a claim about missed exchange sessions or trade availability.

## Predeclared sensitivity variants

The lab compares the unfiltered cohort with:
- Core 20-bar maximum interbar gap of 5, 10 and 20 calendar days.
- Core 20-bar calendar span of 35, 45 and 60 calendar days.
- SMA200 maximum interbar gap of 10, 20 and 30 calendar days.
- Trailing-200-bar shared-index density of at least 50%, 75% and 90%.
- A combined core-gap-10 / SMA200-gap-20 view.

These are deliberately multiple thresholds. None is selected as a production cutoff in this study.

## Chronological evaluation

- Development: 2019–2022.
- Validation: 2023.
- Previously viewed diagnostics: 2024–2026.

For each candidate, factor thresholds remain frozen at the 60th percentile estimated from the **unfiltered** 2019–2022 development cohort. This isolates the effect of applying an observation-quality filter; it does not refit thresholds for each filtered sample.

Each candidate reports training, validation and diagnostic samples, ticker counts, observation retention, non-overlapping every-sixth-ticker-bar results, and 2023 validation rankings. The 2024–2026 period is explicitly not an untouched holdout.

## Interpretation and safeguards

- A filter that improves average return while sharply reducing observations or tickers may simply concentrate the sample; retention counts must be read alongside returns and downside metrics.
- Shared-index slots do not distinguish a no-trade session from a missing vendor observation.
- The legacy archive has no verified point-in-time universe, independently certified corporate-action basis, or licensed/verified executable liquidity.
- Returns are gross price-only and exclude fees, slippage and verified dividend/corporate-action total returns.
- No raw observations are edited, filled forward or deleted.
- No filter or factor candidate is approved as a BUY signal, portfolio rule or production forecast.
