# EGX Intelligence — Evidence Review (2026-12-28)

## Scope and provenance

This is a research evidence review, not an investment recommendation. The quantitative artifacts below were generated from the legacy chart archive through 2026-12-27. The inspected full-universe run was GitHub Actions run #1254 (commit `b199806f771560ba5282d7a1a07782012db7df5e`); the full workflow completed successfully with 144 validation steps and 19 independent safety-gate steps. A subsequent full run #1257 also completed successfully with 144 validation steps and 19 safety-gate steps.

The 2024-2026 period has been inspected in earlier project research. It is a previously viewed retrospective diagnostic period, not an untouched holdout. The 2023 validation period was also used during model research and is not a prospective confirmatory test.

## Data and event admission

- Market-data quality audit: 264 tickers; 96 pass, 145 review, 23 blocked; one invalid bar. Global trade gate remains blocked because the historical universe is not point-in-time, corporate-action price basis is unverified, and redistribution/trading-decision rights are not certified. Even a per-ticker technical pass does not imply trade eligibility.
- OHLC/chart archive overlap: all 264 tickers overlap; 62,445 shared ticker-date rows have exact H/L/C/V parity, while 334,645 chart-only ticker-date rows exist. The separate 2026-12-28 scanner parity snapshot had zero same-session matches because the chart archive ended 2026-12-27; it therefore provides no current formula-parity sample.
- Price-event crosswalk: 2,584 transitions; 600 transitions overlap persistent final-delisting quarantine and two overlap special-trading-regime quarantine. There are 11 transient event-context transitions, 605 transitions with any registered disposition, and 1,979 with no registered disposition. Three corporate-action effective-date matches are contextual only, not adjustment authorization.
- Corporate-action register: eight events, zero unmapped, zero adjustment-ready; automatic adjustment remains disabled. ASPI is recorded as a demerger with the secondary EGX decision reproduction and mapping evidence preserved separately from missing primary price-basis evidence.
- Post-snapshot register update: the working register now contains 10 events after adding OIH and ODIN demerger/capital-reduction records. ODIN retains the same 104 million shares while nominal value falls from EGP 2.50 to EGP 0.98; the separate ODID entity has its own 104 million shares. Both records remain research context only, primary adjusted-data price-basis evidence is still missing, and neither is adjustment-ready. The run #1254 metrics below intentionally remain a historical snapshot.
- Issuer-event study: 39 events registered, 12 analyzable, 19 quarantined, eight with unresolved price basis. It intentionally produces no p-values, category rankings, causal claims, or predictive signals.

## Research results

### Technical factor study

The full-universe factor study covered 264 expected ticker files, 264 loaded files, 395,775 valid bars, 346,033 observations, and 12 hard-regime events. Hard-regime feature-lookback and forward-path controls masked 2,449 feature rows and excluded affected paths.

In the previously viewed 2024-2026 diagnostic period, three of 66 primary two-way ticker/date-block bootstrap tests had Benjamini-Hochberg q-values below 0.05:
- relative volume 30, one ticker-traded-bar horizon: observed top-minus-bottom spread +0.2872 percentage points, 95% interval [+0.1400, +0.4153], q=0.043912;
- ATR(10)/ATR(50), 60 bars: -10.3775 percentage points, 95% interval [-16.5307, -4.0616], q=0.043912;
- ATR(10)/ATR(50), 120 bars: -10.6370 percentage points, 95% interval [-17.2339, -3.7867], q=0.043912.

No feature/horizon passed FDR in the separate event-quarantined two-way bootstrap family. The shared calendar-block permutation is labelled method-comparison/retrospective only and is not accepted as confirmatory inference. The 2024-2026 sample is previously viewed, and all outcomes are gross price-only, before transaction costs and execution constraints. These associations do not establish a profitable strategy.

### Candidate strategies and execution path

All 24 combinations across trend-pullback, volume-breakout, and trend-reclaim candidates (2%/3% target, 2% stop, 2-5 bar horizons) had negative gross expectancy and profit factor below 1 in the previously viewed 2024-2026 diagnostic sample. They are not candidates for production promotion.

Excursion diagnostics also show material execution ambiguity. For trend-pullback, 2% target and 2-bar horizon, 26.08% of stop trades were same-bar target/stop ambiguous; 45.22% of stop trades closed through the nominal stop, with maximum observed overshoot 38.36%. Stop-first mean return was -0.6274%; the target-first figure is only an optimistic OHLC ordering bound, not an observed fill.

### Capital-constrained portfolio sensitivity

The portfolio simulation uses an illustrative 10-position, 10%-per-position, long-only portfolio and charges a combined illustrative cost on each side. These are sensitivity assumptions, not verified broker costs. It has no verified EGX total-return benchmark.

For the primary baseline:
- At 25 bps per side, 2023 validation returned +19.56%; the previously viewed 2024-2026 diagnostic returned +137.14% with -38.66% maximum drawdown.
- At 50 bps per side, 2023 validation returned -4.46%; the previously viewed diagnostic returned +18.87% with -42.47% maximum drawdown.
- After excluding both stale holding/interbar paths and extreme-move paths, 25 bps per side produced +0.33% in 2023 and +34.07% in the previously viewed diagnostic period; at 50 bps per side, returns were -19.87% and -32.80%, respectively, with diagnostic maximum drawdown -53.94%.

The strategy's apparent result is highly sensitive to extreme price moves and assumed costs. The archive's open field is a previous-close proxy, not an executable opening price; market impact, order queue, partial fills, corporate-action basis, dividends, point-in-time constituents, and benchmark-relative performance are not fully validated. No edge can be declared from these simulations.

## Decision

**No validated investment edge has been established.** The current candidate strategies are rejected as research candidates on their tested gross expectancy; factor associations remain exploratory; portfolio returns are cost- and data-quality-sensitive. No production BUY signal, short-selling, leverage, or automated live trading is enabled.

The next and only confirmatory evaluation is governed by `docs/research-closure-gate.md`: freeze the complete protocol by 2027-01-31 23:59 Africa/Cairo, run the fixed prospective paper window 2027-02-01 through 2028-01-31, and evaluate once after the data archive is frozen. No interim performance peeking, early stopping, or window extension is permitted. If a required gate or minimum threshold fails, the result is inconclusive / no validated edge established.

This evidence review does not authorize merging to `main`; PR #87 remains Draft pending explicit approval.
