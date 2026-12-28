# Portfolio Simulation Review — 2026-12-27

## Run provenance and scope

- Completed validation workflow: [run #896](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52299414911)
- Commit: `d741c0f4fc40d0998dfb3ff7807afcd6c1af9efa`
- Artifact: `egx-portfolio-simulation-report`
- Universe: 264 ticker files; 343,931 observations; 2019-01-02 through 2026-12-27; 19 short-history tickers; zero invalid observations.
- Model: momentum20, RSI14, volumeAcceleration5v20; thresholds learned on 2019–2022 development data.
- Portfolio: EGP 1,000,000 initial capital; maximum 10 positions; 10% target slot; long-only; no leverage; one position per ticker.
- Entry/exit: next available ticker-traded-bar close after signal; exit after five subsequent ticker-traded bars.
- Costs: illustrative 10, 25 and 50 basis points per side, not an actual broker tariff or measured market impact.

## 2023 validation results

| Cost per side | Baseline return | Baseline max drawdown | Trades | Exclude extreme paths | Exclude stale + extreme paths |
|---:|---:|---:|---:|---:|---:|
| 10 bps | +36.77% | -20.64% | 453 | +11.28% | +14.82% |
| 25 bps | +19.56% | -22.27% | 453 | -2.62% | +0.33% |
| 50 bps | -4.46% | -24.89% | 453 | -22.01% | -19.87% |

Baseline profit factor falls from 1.2239 at 10 bps to 1.1218 at 25 bps and 0.9712 at 50 bps. Win rate falls from 46.80% to 45.47% and 43.05%. Median net trade return is negative in all three cases (-0.1998%, -0.4988%, -0.9950%).

The headline positive result is not robust to higher illustrative costs or extreme-path screening. At 25 bps per side, excluding extreme paths turns the 2023 result negative. No BUY approval follows.

## 2024–2026 diagnostic period — not a fresh holdout

This period was inspected in prior research and must not be presented as untouched out-of-sample evidence.

| Cost per side | Baseline return | Baseline max drawdown | Exclude extreme paths | Exclude stale + extreme paths |
|---:|---:|---:|---:|---:|
| 10 bps | +261.98% | -36.24% | +107.23% | +104.67% |
| 25 bps | +139.25% | -38.66% | +37.89% | +35.25% |
| 50 bps | +19.91% | -42.47% | -30.05% | -32.21% |

These large compounded results are diagnostic only; corporate-action and price-basis uncertainties remain.

## Signal-path data-quality audit

The run audited 56,329 raw eligible signals:
- 2,704 signals had at least one data-quality flag.
- 729 paths exceeded 14 calendar days from entry to exit.
- 1,997 paths contained an interbar gap greater than 5 calendar days.
- 298 paths contained a close-to-close move of at least 20%.
- 261 paths contained an intraday range of at least 30%.
- 0 paths contained a missing, non-finite or non-positive previous-close proxy.

Flag counts overlap and must not be summed as unique signals. The primary baseline contains 53,976 eligible signals after stale-path screening. Extreme-only sensitivity contains 55,845; combined stale-and-extreme sensitivity contains 53,625.

Five ticker bars can span many calendar days in thinly traded or incomplete series. The baseline excludes paths longer than 14 calendar days or with an interbar gap greater than 5 days. No missing bars are forward-filled or synthesized.

## Feature-lookback freshness sensitivity

The signal-path audit is now complemented by a separate audit of the indicator lookback itself. In the full archive, the 20-bar core feature window has a median calendar span of 29 days, p90 36 days, p99 77 days and maximum 1,440 days; its maximum interbar gap has p50 4 days, p90 7 days, p99 13 days and maximum 558 days. A 20-bar indicator window is therefore not reliably equivalent to a 20-calendar-day window for every ticker.

The run #896 artifact includes the three freshness variants and passed the complete validation workflow. The CIRA dividend event was added after this run; the next artifact will refresh event-window counts, while the freshness metrics below use the same core-20 feature history.
- Strict: core-20 span <=35 calendar days and maximum interbar gap <=7 days.
- Moderate: <=45 days and <=10 days.
- Relaxed: <=60 days and <=20 days.

Each cost scenario reports eligible-signal retention and metrics for 2023 validation and the previously viewed 2024–2026 diagnostic period. These are summary-only variants; they do not replace the baseline, change feature calculations or establish a preferred threshold. The baseline still does not exclude stale feature lookbacks. The audit separately flags core-20 spans over 45 days and maximum gaps over 10 days, while preserving all raw bars. Freshness variants emit metrics-only summaries rather than duplicate full trade/equity-curve arrays.

Run #896 audit retention across all 56,329 raw eligible signals was 87.01% strict, 98.03% moderate and 98.76% relaxed; 998 signals had a core-20 span over 45 days and 598 had a maximum interbar gap over 10 days (overlap is possible). Within the 53,976-signal path-quality baseline, strict retained 47,327 (87.68%), moderate 53,422 (98.97%) and relaxed 53,802 (99.68%).

The strict gate raised gross modelled returns in both 2023 validation and the previously viewed 2024–2026 diagnostic period, but worsened diagnostic maximum drawdown. Moderate/relaxed gates slightly reduced diagnostic returns relative to the unfiltered baseline. This is a meaningful sample-selection effect, not proof that strict is a better threshold:

| Cost per side | Variant | 2023 validation return | 2024–2026 diagnostic return | Diagnostic max drawdown |
|---:|---|---:|---:|---:|
| 10 bps | Baseline | +36.77% | +261.98% | -36.24% |
| 10 bps | Strict | +57.01% | +291.62% | -37.40% |
| 10 bps | Moderate | +38.22% | +249.26% | -36.95% |
| 10 bps | Relaxed | +37.71% | +250.96% | -38.50% |
| 25 bps | Baseline | +19.56% | +139.25% | -38.66% |
| 25 bps | Strict | +39.60% | +163.67% | -39.78% |
| 25 bps | Moderate | +20.67% | +130.86% | -39.35% |
| 25 bps | Relaxed | +20.36% | +131.96% | -40.84% |
| 50 bps | Baseline | -4.46% | +19.91% | -42.47% |
| 50 bps | Strict | +14.73% | +36.42% | -46.13% |
| 50 bps | Moderate | -3.81% | +15.72% | -43.44% |
| 50 bps | Relaxed | -3.85% | +16.26% | -44.53% |

The strict filter excludes 6,649 baseline signals and improves returns while worsening drawdown; no threshold is selected. The 2024–2026 period remains previously viewed and is not independent validation.

## Listing status and event quarantines

The run removed 1,698 post-delisting bars for ALEX, EITP, NCGC, SMPP and NBKE before feature and signal generation. The delisting register is based on reproduced exchange notices and related evidence; original EGX notice files and vendor instrument-status histories are still required for formal certification. The known register is not a complete point-in-time universe.

The sensitivity register contained 33 research event windows, including issuer events, corporate actions, SUCE's special acceptance regime, WATP's extreme volatility window, ALEX's removed-transaction date and ORAS price-basis events. These windows excluded 111 of 53,976 baseline signals (about 0.21%). In the previously viewed diagnostic period, the event-window variant changed return from +261.98% to +276.69% at 10 bps, +139.25% to +148.96% at 25 bps and +19.91% to +24.76% at 50 bps; 2023 validation was unchanged. This is a sample-exclusion sensitivity, not evidence that events caused or improved returns.

## Execution and benchmark limitations

- Historical `open` is a previous-close proxy, not the true session open; it is not used for execution.
- Entries and exits are assumed at ticker close; this does not prove real orders could execute at those prices.
- Costs are illustrative; actual brokerage tariffs, taxes, market impact, partial fills, queue priority and liquidity capacity are not modeled.
- No verified EGX total-return benchmark was available; no outperformance claim is made.
- Simulation is price-only: dividends and corporate-action cash flows are excluded, and the current chart-price adjustment basis is not independently certified.
- The surviving ticker universe creates survivorship bias; a complete point-in-time listed universe is unavailable.
- Daily portfolio marking carries each ticker's last traded-bar close across sessions when it does not trade.
- Strategy and factor selection are exploratory and inherit prior model-selection bias.

## Decision

**Research only — no production BUY signal, forecast, or strategy approval.**

The strategy is cost-sensitive, median trade returns are negative, drawdowns are material, and extreme-path screening substantially weakens the 2023 validation result. The 2024–2026 period is not an untouched holdout. Keep automated BUY eligibility disabled.

## Required next work

1. Trace flagged paths to original EGX/vendor records, prioritizing long interbar gaps, extreme moves and missing previous-close proxies.
2. Validate corporate-action adjustment and delisted/suspended instrument histories before changing any price.
3. Add an untouched, pre-registered chronological holdout after freezing factor choices and thresholds.
4. Re-run the capital-constrained simulation with independently verified execution costs, liquidity constraints and a reliable EGX total-return benchmark.
5. Preserve raw source values and research quarantines until source evidence supports a correction.
