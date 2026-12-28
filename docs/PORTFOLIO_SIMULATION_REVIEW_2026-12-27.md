# Portfolio Simulation Review — 2026-12-27

## Run provenance and scope

- Completed validation workflow: [52016977683](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52016977683)
- Commit: `de2a60742b42df88323a5508453c3d8c0efe3e36`
- Artifact: `egx-portfolio-simulation-report`
- Universe: 264 ticker files; 343,695 observations; 2019-01-02 through 2026-12-24.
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
| 10 bps | +252.62% | -36.09% | +100.92% | +99.38% |
| 25 bps | +133.40% | -38.47% | +33.95% | +31.95% |
| 50 bps | +17.27% | -42.24% | -31.85% | -33.70% |

These large compounded results are diagnostic only; corporate-action and price-basis uncertainties remain.

## Signal-path data-quality audit

The run audited 56,319 raw eligible signals:
- 2,731 signals had at least one data-quality flag.
- 729 paths exceeded 14 calendar days from entry to exit.
- 1,997 paths contained an interbar gap greater than 5 calendar days.
- 298 paths contained a close-to-close move of at least 20%.
- 261 paths contained an intraday range of at least 30%.
- 27 paths contained a missing, non-finite or non-positive previous-close proxy.

Flag counts overlap and must not be summed as unique signals. The primary baseline contains 53,939 eligible signals after stale-path and invalid-proxy screening. Extreme-only sensitivity contains 55,808; combined stale-and-extreme sensitivity contains 53,588.

Five ticker bars can span many calendar days in thinly traded or incomplete series. The baseline excludes paths longer than 14 calendar days or with an interbar gap greater than 5 days. No missing bars are forward-filled or synthesized.

## Feature-lookback freshness sensitivity

The signal-path audit is now complemented by a separate audit of the indicator lookback itself. In the full archive, the 20-bar core feature window has a median calendar span of 29 days, p90 36 days, p99 77 days and maximum 1,440 days; its maximum interbar gap has p50 4 days, p90 7 days, p99 13 days and maximum 558 days. A 20-bar indicator window is therefore not reliably equivalent to a 20-calendar-day window for every ticker.

The portfolio report now computes three sensitivity variants from the existing path-quality baseline:
- Strict: core-20 span <=35 calendar days and maximum interbar gap <=7 days.
- Moderate: <=45 days and <=10 days.
- Relaxed: <=60 days and <=20 days.

Each cost scenario reports eligible-signal retention and metrics for 2023 validation and the previously viewed 2024–2026 diagnostic period. These are summary-only variants; they do not replace the baseline, change feature calculations or establish a preferred threshold. The baseline still does not exclude stale feature lookbacks. The audit separately flags core-20 spans over 45 days and maximum gaps over 10 days, while preserving all raw bars.

## Listing status and event quarantines

The run removed 1,693 post-delisting bars for ALEX, EITP, NCGC, SMPP and NBKE before feature and signal generation. The delisting register is based on reproduced exchange notices and related evidence; original EGX notice files and vendor instrument-status histories are still required for formal certification. The known register is not a complete point-in-time universe.

Four manual event windows were present in the sensitivity register, including SUCE's special acceptance regime, WATP's extreme volatility window, an ALEX removed-transaction date, and ORAS's share-issuance price discontinuity. The artifact reports zero signal paths actually excluded by these manual windows in this run. Do not claim these quarantines improved the reported returns.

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
