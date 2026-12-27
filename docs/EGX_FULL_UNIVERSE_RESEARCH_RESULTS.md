# EGX full-universe historical research results

**Research snapshot:** 27 December 2026  
**Source workflow:** [CI run 52103856397](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52103856397)  
**Source commit:** `596e940a4895b1bd88ff17b782b8cce15f166365`  
**Universe snapshot:** 264 ticker files from the legacy `egx-screener-site` archive, 2019-01-02 through 2026-12-24.

## Decision

**Research only. No candidate is approved as a BUY signal, production forecast, or deployable strategy.** The workflow completed successfully, but CI success means the research code and its audit steps ran; it does not validate the market-data rights, corporate-action adjustment, point-in-time universe, execution assumptions, or economic robustness.

A key protocol issue must remain explicit: the 2023 period is used to rank/select the multi-factor candidates, and the portfolio simulation then uses the top-ranked candidate (`momentum_rsi_volume`) on that same 2023 period. Therefore the portfolio's 2023 result is **selection-contaminated**, not an untouched out-of-sample result. The 2024-2026 period had been viewed in earlier work and is diagnostic only, not an independent holdout.

## Data coverage and quality

- 264 expected ticker files loaded; 18 have short histories; 345,182 observations; zero invalid observations in the factor-run input audit.
- Lookback windows are bar-count based, but trading gaps are material: for the 20-bar window, the 95th percentile calendar span is 40 days and the maximum is 1,440 days; for the 200-bar window, the 95th percentile span is 439 days and the maximum is 2,489 days.
- The portfolio quality audit flags 2,731 observations/signals under its combined rules: 729 holding-period calendar gaps, 1,997 interbar gaps, 298 extreme close-to-close moves, 261 extreme intraday ranges, and 27 invalid legacy open-proxy signals. These component counts can overlap; they are not additive unique records.
- The primary portfolio baseline excludes paths with holding periods over 14 calendar days or interbar gaps over 5 calendar days, and quarantines reported post-delisting bars for ALEX, EITP, NCGC, SMPP and NBKE. The known delisting register is not complete; unknown delisted or suspended instruments may remain. The portfolio artifact's listing-status audit also contains a sixth event for MKIT (effective 2026-08-13), but MKIT is absent from that artifact's `excludedBarsByTicker` map. A separate check of the legacy repository's current `main` tree found no MKIT entry in `chart-data-index.json` and no MKIT chart-data file, so the available evidence is consistent with there being no MKIT series to filter in that source snapshot; recheck if the archive source changes. The five applied exclusions account for 1,693 removed bars.
- The historical archive's corporate-action adjustment basis and source provenance are not independently certified. The legacy open field is a previous-close proxy and is not used for execution.

## Single-factor discovery

Protocol: features use data through the signal close; entry is the next available ticker-traded-bar close; exit is after five subsequent ticker-traded bars. Development is 2019-2022 and cutoffs are learned there and frozen. 2023 is the validation/ranking period; 2024-2026 is previously viewed diagnostic data.

2023 top-quintile minus bottom-quintile gross average forward-return spreads:

| Factor | 2023 spread (percentage points) |
|---|---:|
| volatility20Pct | +1.5501 |
| atrPct | +1.1551 |
| momentum5 | +0.0370 |
| volumeAcceleration5v20 | -0.0810 |
| volumeRatio20 | -0.3219 |
| closeLocation | -0.7449 |
| rsi14 | -0.9469 |
| distanceSma20 | -1.7423 |
| momentum20 | -2.2281 |
| distanceSma50 | -2.2814 |
| distanceSma200 | -3.4441 |
| turnoverProxy | -0.3366 |

These are descriptive gross-return spreads, not standalone factor profitability. No multiple-testing correction, probability calibration, cost-adjusted factor expectancy, or independent holdout is supplied.

## Pre-registered two-factor interactions

The run tested five pre-registered pairs using frozen development cutoffs. The 2023 comparison is top-two bins on both factors versus bottom-two bins on both factors:

| Factor pair | 2023 high-high minus low-low gross average return |
|---|---:|
| atrPct + volatility20Pct | +1.4505 pp |
| volumeAcceleration5v20 + volatility20Pct | +0.7047 pp |
| momentum20 + volatility20Pct | +0.1646 pp |
| momentum20 + rsi14 | -0.7515 pp |
| momentum20 + volumeAcceleration5v20 | -1.1597 pp |

The 2024-2026 diagnostic directions are not consistently stable. For example, atrPct + volatility20Pct reverses to -0.3672 pp in that previously viewed period, while volumeAcceleration5v20 + volatility20Pct narrows to +0.0657 pp. Do not treat this diagnostic period as an independent holdout.

## Multi-factor candidate ranking

The five candidates were ranked on 2023 validation. The top-ranked candidate was `momentum_rsi_volume` (momentum20 + rsi14 + volumeAcceleration5v20): 8,684 overlapping validation signals, +1.6555% average gross forward return, and 1,447 every-sixth-signal non-overlapping observations at +1.8366% average gross return. This ranking is not independent confirmation: the same 2023 period was used to choose the portfolio model below. The report's status is exploratory and its explicit decision is that no candidate is approved for production.

## Capital-constrained portfolio simulation

The simulation uses starting capital 1,000,000 (model units), at most 10 concurrent positions, 10% of marked equity per new position, no leverage or short selling, and close-based entries/exits over a five-ticker-bar horizon. The primary baseline had 53,939 eligible signals and 453 closed trades in 2023. Fees/slippage below are illustrative combined assumptions charged per side, not a broker tariff.

| Illustrative cost per side | 2023 total return | Max drawdown | Win rate | Profit factor | Average net trade |
|---:|---:|---:|---:|---:|---:|
| 10 bps | +36.7714% | -20.6387% | 46.80% | 1.2239 | +0.7991% |
| 25 bps | +19.5576% | -22.2670% | 45.47% | 1.1218 | +0.4972% |
| 50 bps | -4.4640% | -24.8948% | 43.05% | 0.9712 | -0.0040% |

**Extreme-move sensitivity is material.** At 25 bps per side, excluding extreme-move paths changes the result to -2.6150% with a 0.9824 profit factor; excluding stale and extreme paths together leaves +0.3316% with a 1.0022 profit factor. At 50 bps per side, the primary baseline is negative. This means the positive headline at lower assumed costs is not robust to the more conservative event/data sensitivity and cost assumptions.

The 10 bps baseline recorded 29 trades with absolute net returns above 20% (20 positive and 9 negative). The largest winner was +108.8502%; such extreme single-trade moves require corporate-action and source-data verification before any compounded result is trusted. Top-five winners contributed 15.86% of gross profit, so the result is not solely explained by five winners, but the event/data uncertainty remains material.

No verified EGX total-return benchmark series was present in the supplied historical input, so the simulation makes no claim of index outperformance. Cash is the only reference in the simulation report.


## Separate stop/target strategy-candidate lab

A separate exploratory lab evaluated three rule families across eight stop/target/horizon combinations each (24 variants total), using 264 ticker files and 396,837 usable chart bars. Signals were close-confirmed; entry was the next available traded-bar close; exits used subsequent ticker-traded bars, a 2% stop, and a stop-first same-bar policy. Returns are gross price-only and exclude fees, slippage and independently verified executable liquidity.

Signal counts were 9,558 for trend-pullback, 5,470 for volume-breakout and 4,445 for trend-reclaim. **All 24 tested variants had negative average trade return and profit factor below 1.** The best variant within each family was still negative:

| Candidate family | Best tested target / stop / horizon | Trades | Average gross return | Profit factor |
|---|---:|---:|---:|---:|
| Trend pullback | 3% / 2% / 3 bars | 8,468 | -0.6028% | 0.636 |
| Volume breakout | 3% / 2% / 3 bars | 4,175 | -0.9003% | 0.543 |
| Trend reclaim | 3% / 2% / 5 bars | 3,000 | -0.6614% | 0.642 |

This is a useful negative result: the three intuitive rule families do not show positive gross expectancy under the tested stop-first exit assumptions. These variants are not BUY signals and should not be promoted. The lab itself is marked exploratory and warns against selecting a winner on the same sample. Its 2024–2026 observations were previously viewed in related research, so they cannot be treated as a fresh independent holdout. This dataset and protocol differ from the factor-combination and capital-constrained portfolio runs above; do not combine their trade counts or returns as if they were one experiment.

## Required work before any stronger conclusion

1. Obtain a rights-cleared, source-attributed historical price series and document corporate-action/dividend adjustment treatment.
2. Reconstruct a point-in-time listing/universe history, including delistings, suspensions, IPO dates and symbol changes; the current surviving ticker set has survivorship risk.
3. Resolve flagged discontinuities against primary EGX/issuer records and vendor corrections; do not silently delete or rewrite raw observations.
4. Freeze the strategy before testing on a genuinely untouched later period. Do not reuse 2023 for candidate selection and portfolio validation.
5. Re-run with realistic instrument-specific fees, slippage, liquidity/participation constraints, executable price assumptions and a verified total-return benchmark.
6. Report confidence intervals or dependence-aware statistical tests, multiple-testing controls, net expectancy, turnover, exposure, drawdown and sensitivity by year/regime.

## Workflow outcome

CI run 52103856397 completed successfully (105/105 steps). Artifacts included the factor-discovery, factor-interaction, multi-factor robustness, portfolio-simulation, strategy-excursion, market-data-quality, price-discontinuity and source-grounded accounting reports. The successful workflow does not change the research-only decision above.


## Market-data quality baseline reconciliation (27 December 2026)

The full-universe quality gate was corrected in PR #29. Its successful workflow [52028399704](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52028399704) classifies the 264 archived ticker series as **96 pass / 144 review / 24 blocked**, with 1 invalid OHLCV bar and **0 trade-eligible tickers**. The earlier research-branch artifact that reported 0 pass / 240 review / 24 blocked used the pre-fix classifier; the 96 clean rows were incorrectly labeled review despite having no review reasons. Treat the PR #29 output as the current classification baseline, not the earlier count. A `pass` is only a technical data-quality classification and never overrides the global blocked trade gate, corporate-action uncertainty, data-rights restrictions, or point-in-time-universe limitations.
