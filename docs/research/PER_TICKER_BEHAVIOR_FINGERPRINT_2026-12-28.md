# Per-Ticker Historical Behavior Fingerprint — 2026-12-28

## Purpose

This research module measures recurring historical behavior separately for each EGX ticker. It is intended to investigate whether an individual security has repeatedly shown low-price-zone rebounds, sharp rises followed by pullbacks, or failed breakouts. It does not rank stocks, create trading signals, or authorize a BUY/SELL decision.

## Data and admission

- Source: legacy daily chart archive indexed by `chart-data-index.json` and per-ticker `chart-data/*.json`.
- Reuse the historical runner's normalizer and its explicit handling of malformed indices, OHLCV shape, and zero-volume bars.
- The archive's open field is a previous-close proxy and is never used.
- The source close adjustment basis and corporate-action total-return basis remain unverified. No automatic adjustment is applied.
- The current surviving ticker universe is not a point-in-time universe and has survivorship bias.

## Predefined behavior labels

All labels are calculated using information available through the signal close. The current close is excluded from the trailing threshold where specified.

1. **Low-price zone:** signal close within +/-5% of the minimum close across the preceding 252 ticker-traded bars.
2. **Surge then pullback:** preceding 20-bar close-to-close momentum is at least +8%, while the signal close is at least 5% below the preceding 20-bar closing high.
3. **Failed 20-bar high breakout:** signal high is at least 1% above the preceding 20-bar high, but the signal close finishes below that prior high.

These are research labels, not assertions that a price level is fundamental support or resistance.

## Outcomes and sampling

- Event labels are detected through the available history without imposing a future-bar requirement; each horizon includes only observations with a fully available entry and exit path.
- Entry reference: next available ticker-traded-bar close after the label.
- Exit reference: close after 5, 20, or 60 subsequent ticker-traded bars.
- History eligibility is horizon-specific: a ticker without 60-bar outcome history may still contribute valid 5- or 20-bar observations to the corresponding cross-ticker summaries.
- Event paths are non-overlapping within each ticker, label, and horizon, with a minimum signal separation of horizon + 2 ticker bars.
- Each ticker's event returns are compared with a within-ticker baseline sampled every horizon + 2 bars. This comparison is descriptive and not causal.
- Results are split into development (2019–2022), validation (2023), and retrospective (2024–2026). The last period has already been inspected in prior work and is not an untouched holdout.
- Reported-final-delisting and inactive-market mandatory-delisting regime windows are hard-excluded.
- Hard-exclusion windows are applied consistently to event outcomes, ticker baselines, and the descriptive consecutive-close return distribution. Other registered issuer/corporate-action windows remain in the baseline and are separately removed in a soft-quarantine sensitivity.
- Outputs report sample sizes, mean/median returns, positive-return frequency, p10/p90, per-ticker event-count distributions, minimum sample thresholds, and event-minus-own-baseline differences; they do not emit inferential p-values.

## Safety and interpretation

The output status is `exploratory_per_ticker_behavior_fingerprint_not_validated`; `productionEligibility` is always false. Small samples remain visible as sample-size limitations rather than being promoted as a reliable pattern. A positive event-minus-baseline difference is not a forecast or a profitable strategy.

The report is gross close-to-close price return, not executable return or total return. It excludes commissions, slippage, market impact, dividends, and verified corporate-action cash flows. Ticker-traded-bar horizons can span materially different calendar durations for illiquid shares. Serial dependence can remain even after non-overlapping sampling.

This module is deliberately separate from the strategy engine and does not generate BUY, SELL, or short-selling signals. It may be used only to formulate hypotheses for a future pre-registered study with a genuinely untouched period, verified corporate-action-adjusted total-return data, point-in-time constituents, and realistic execution evidence.

## Exact horizon-history boundaries

The eligibility contract includes the 252-bar lookback, the next-bar entry reference, and the complete requested exit path. Therefore the minimum usable ticker-bar counts are:

| Horizon | Minimum usable bars | First eligible signal index (zero-based) |
|---|---:|---:|
| 5 ticker bars | 259 | 252 |
| 20 ticker bars | 274 | 252 |
| 60 ticker bars | 314 | 252 |

A ticker with 258 bars is ineligible for every outcome horizon; 259–273 bars permit only the 5-bar horizon; 274–313 bars permit 5- and 20-bar horizons; 314 or more bars permit all three. This is independent of the legacy 314-bar full-history audit count: partial-history tickers remain eligible only for horizons whose complete path exists.

The regression suite checks the exact boundary values 258, 259, 273, 274, 313, and 314, and separately checks both ticker inclusion and the number of non-overlapping observations. These are contract expectations; they are not a claim that the test suite has passed on a hosted runner.
