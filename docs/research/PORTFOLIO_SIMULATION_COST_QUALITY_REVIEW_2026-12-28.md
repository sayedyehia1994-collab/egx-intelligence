# Portfolio simulation and excursion review — 2026-12-28

## Evidence reviewed

- GitHub Actions run: [52304636786](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52304636786)
- Portfolio artifact: `egx-portfolio-simulation-report` (artifact 18053892272)
- Excursion artifact: `strategy-excursion-diagnostics` (artifact 18053573891)
- Historical dataset: 264 ticker files, 343,931 observations, 2019-01-02 through 2026-12-27.
- Portfolio model: momentum20 + RSI14 + volumeAcceleration5v20; 2019–2022 development cutoffs; 2023 validation; 2024–2026 previously viewed diagnostic period.
- Portfolio assumptions: long-only, no leverage, 10 equal target slots, entry at next available ticker close, exit after five subsequent ticker-traded bars, close-to-close execution, no dividends/corporate-action cash flows.

## Decision

**Do not promote this model to production signals or live BUY recommendations.** The run validates the scripts and contracts, not the economic robustness or executable performance of the strategy.

## Cost and data-quality sensitivity

Portfolio return results (%), initial capital 1,000,000, for the 2023 validation year:

| Illustrative cost per side | Primary baseline | Exclude stale + extreme paths |
|---:|---:|---:|
| 10 bps | +36.7714% | +14.8249% |
| 25 bps | +19.5576% | +0.3316% |
| 50 bps | -4.4640% | -19.8726% |

Maximum drawdown for the filtered variant was -20.6387%, -22.2670%, and -32.8305%, respectively. The model is therefore highly sensitive to both assumed transaction costs and data-quality exclusions.

The primary baseline is exposed for 97.93% of the 2023 session calendar. At 50 bps per side, its profit factor falls below 1 (0.9712); the filtered variant falls to 0.8630. These are illustrative cost scenarios, not measured broker tariffs, spread, market impact, or actual fills.

The 2024–2026 period is explicitly labelled previously viewed diagnostic data, not an untouched holdout. It must not be used as independent validation. Even where diagnostic returns are positive at lower assumed costs, they do not overcome survivorship bias, prior model-selection exposure, missing benchmark, or unverified corporate-action treatment.

## Data and execution limitations

- 264 ticker files loaded; 343,931 observations in the full-universe audit. The BIDI series has one invalid OHLCV bar on 2021-08-05 where high and low are null. An initial follow-up counted 64 rows with high below `o` and 92 rows with low above `o`; those comparisons are **not valid OHLC integrity tests**. The source contract in `egx-screener-site` documents that Mubasher's `open` is a carry-forward of the previous close for 96.3% of 2019+ sessions, the legacy store used the same proxy for 88.1%, and the exchange bulletin has no open field (658 bars); missing opens are filled with the previous retained close. The live `o` series is therefore a previous-close proxy or an unverified source open, not a verified session-open price. High/low must not be compared against it, and the 64/92 counts must not be labelled invalid bars. The re-audit should validate the `o` array's presence, length, and positive finite values when non-null, while retaining the missing-high/low BIDI bar as invalid. This does not certify completeness or corporate-action-adjusted price basis.
- 3,249 signals were flagged by at least one data-quality rule.
- The primary baseline excludes holding paths longer than 14 calendar days or with interbar gaps over 5 days, but its core-20 feature lookback freshness is not fully screened. The strict 35-day/7-day gate retains 87.01% of signals; the moderate 45-day/10-day gate retains 98.03%; the relaxed 60-day/20-day gate retains 98.76%.
- The 2024–2026 diagnostic period is based on a surviving ticker universe; there is no point-in-time historical universe.
- The corrected independent full-universe market-data audit (264 tickers) reports 96 pass, 145 review, 23 blocked, 1 invalid bar, and 0 array-length mismatches. BIDI remains blocked for its single missing-high/low bar on 2021-08-05, plus staleness and historical gaps. The `o` array is included in series-shape checks, but no high/open or low/open range checks are applied because `o` is not a verified session-open field. A pass is a technical screen only, not trade authorization.
- The discontinuity ledger flags 2,584 transitions across 167 tickers: 1,605 large session gaps, 635 extreme close moves, and 584 extreme intraday ranges. Every flag is a review candidate, not proof of a corporate action, bad print, or manipulation. For example, ALEX on 2022-12-14 and several EITP transitions contain extreme price/volume combinations and remain quarantined pending primary-source reconciliation.
- The corporate-action audit contains six events (two stock dividends, one rights issue, one stock split, one unclassified capital increase, and one cash dividend). It reports zero unmapped events and zero adjustment-ready events; automatic adjustment remains disabled. Mapping completeness does not mean adjustment terms or price basis are verified.
- Five reported final-delisting paths are quarantined, but the register is not a complete point-in-time listing history.
- No verified EGX total-return benchmark was available.
- Entries and exits at ticker close are not proven executable; no order-book, partial-fill, queue, market-impact, tax, price-limit, or actual liquidity-capacity model is present.
- No dividends or corporate-action cash flows are included, and current chart-data adjustment basis is not independently certified.

## Factor discovery and robustness diagnostics

The same completed validation run produced factor-discovery, interaction, and multi-factor robustness artifacts. All three remain explicitly exploratory; the multi-factor artifact's decision is: no candidate is approved as a BUY signal or production forecast.

- The factor-discovery ranking is not stable across chronological slices. `volatility20Pct` had a top-minus-bottom spread of +1.4249% in development and +1.5501% in validation, but -0.0234% in the previously viewed diagnostic period. `momentum20` moved from +0.9088% in development to -2.2281% in validation, then +0.3784% in the diagnostic period. These reversals argue against selecting a factor from one window.
- The best pre-registered interaction in 2023 validation was `atrPct` + `volatility20Pct`, with a +1.4505% high-high versus low-low spread. Under the strict 35-day / 7-day lookback freshness gate, the spread remained +0.8933%; this is still a diagnostic result, not independent confirmation or a strategy.
- The top multi-factor validation candidate (`momentum20` + `rsi14` + `volumeAcceleration5v20`) had 8,684 selected observations, +1.6555% average return and +1.8366% on the non-overlapping subset. Its 10th-percentile return was -6.9663%, and its worst observed return was -46.6292%. A positive average does not remove tail risk or selection bias.
- Lookback freshness is material. The strict 35-day / 7-day gap filter retained 78.83% of validation observations in the factor diagnostics; the moderate 45-day / 10-day filter retained 95.67%. The full-universe 20-bar lookback had a 95th-percentile calendar span of 40 days and a maximum of 1,440 days; 70,102 observations had an interbar gap over five days. SMA200 windows are even longer by construction and require explicit freshness/regime qualification.
- The 2024–2026 diagnostic period was previously viewed in earlier research and is not an untouched holdout. No factor, interaction, or candidate should be promoted based on it.

## Excursion diagnostics (gross price-only)

The excursion artifact measures subsequent highs/lows after entry, not executable fills and not net returns. For the 2% target / 2-bar horizon variant in the previously viewed 2024–2026 period:

| Candidate family | Sample | Median MFE | Median MAE | Average MFE | Average MAE |
|---|---:|---:|---:|---:|---:|
| Trend pullback | 4,974 | +2.0450% | -1.7758% | +2.9961% | -2.2512% |
| Volume breakout | 2,413 | +2.7944% | -2.3006% | +4.3694% | -2.8057% |
| Trend reclaim | 1,864 | +2.1411% | -1.6622% | +2.8953% | -2.2856% |

These path statistics are descriptive gross excursions. They do not establish that a 2% target or stop can be filled, and the 2024–2026 sample is not an untouched holdout. Stop-through overshoot, intraday sequencing, corporate actions, and costs require separate verification.

Across the tested variants, the primary stop-first profit factor remained below 1 (approximately 0.42–0.64). Same-bar target/stop ambiguity reached 42.61% for the volume-breakout 2% target / 2-bar variant. The target-first sensitivity can lift some volume-breakout variants above 1, but it assumes the favorable ordering on ambiguous bars and is only an optimistic OHLC upper bound, not an observed path. Mean stop overshoot was about 0.91–1.28 percentage points in representative variants, with extreme maxima up to 60.5 points; this is another reason not to treat a nominal stop as a guaranteed loss cap. The legacy `open` field is a previous-close proxy and is not used to infer overnight gap fills.

## Required next research gates

1. Obtain a defensible point-in-time instrument/listing-status universe and independently verify delisting dates against original EGX notices.
2. Reconcile corporate actions and dividend cash flows before using historical returns; do not auto-adjust raw prices without verified terms and dates.
3. Replace illustrative costs with empirically supportable per-security spread/impact estimates, or keep cost assumptions as sensitivity-only.
4. Add liquidity participation and capacity limits, price-limit/queue and partial-fill assumptions, and conservative gap/stop execution.
5. Run a truly untouched chronological holdout after freezing features, thresholds, and candidate-selection rules.
6. Compare against a verified EGX total-return benchmark and simple long-only baselines.
7. Re-run negative controls, regime splits, and stability tests before any signal authority is considered.

## Safety boundary

This research remains long-only. No short-selling signals or positions are permitted. The report is diagnostic only and does not authorize production signals, portfolio deployment, or automated trading.
