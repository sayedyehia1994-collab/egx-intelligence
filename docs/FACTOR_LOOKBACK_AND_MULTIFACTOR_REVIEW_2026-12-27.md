# Factor Lookback and Multi-Factor Research Review — 2026-12-27

## Run provenance

- Completed full validation workflow: [52018542958](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52018542958), 105/105 steps successful.
- Deployment workflow: [52018542967](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52018542967), successful.
- Main commit: `7ea712c32399c01408f2107299666920d7fe74ad`.
- Source historical dataset: `sayedyehia1994-collab/egx-screener-site`; 264 ticker files, 343,695 observations, 2019-01-02 through 2026-12-24.
- Research artifacts: `egx-factor-discovery-report`, `egx-multifactor-robustness-report`, `egx-portfolio-simulation-report`, and `strategy-excursion-diagnostics`.

## Feature lookback calendar-time quality

The audit measures calendar span and maximum interbar gap inside the feature lookback windows. It is diagnostic only; no observations were excluded by this audit.

| Statistic | Core 20-bar window | SMA200 window |
|---|---:|---:|
| Calendar span p50 | 29 days | 302 days |
| Calendar span p90 | 36 days | 340 days |
| Calendar span p95 | 39 days | 422 days |
| Calendar span p99 | 77 days | 758 days |
| Maximum calendar span | 1,440 days | 2,489 days |
| Maximum interbar gap p50 | 4 days | 8 days |
| Maximum interbar gap p90 | 7 days | 10 days |
| Maximum interbar gap p95 | 10 days | 15 days |
| Maximum interbar gap p99 | 13 days | 70 days |
| Maximum observed interbar gap | 558 days | 558 days |

Within the core 20-bar window, 39,139 observations span more than 35 calendar days, 10,104 span more than 45 days, and 6,675 span more than 60 days. A maximum interbar gap over five calendar days occurs in 68,815 observations; over ten days in 5,879; and over twenty days in 1,628.

For SMA200, every observation naturally spans more than 60 calendar days because it contains 200 ticker-traded bars. The meaningful diagnostic is therefore the distribution of the maximum gap and calendar span, not a simplistic 60-day cutoff. A gap over ten days occurs in 32,095 SMA200 windows and a gap over twenty days in 12,784.

**Decision:** retain these measurements as quality metadata. Do not apply an automatic exclusion threshold until a separately pre-registered sensitivity study measures its effect on ticker coverage, factor rankings, portfolio outcomes and trading costs. A ticker-bar lookback must not be described as a fixed calendar lookback.

## Multi-factor validation — 2023

Rules were pre-registered for this run. Factor cutoffs were learned on 2019–2022 development data; each factor in a candidate had to be at or above its 60th-percentile cutoff. Signals use data through signal close, entry is at the next available ticker-traded-bar close, and exit is after five subsequent ticker-traded bars. Results are gross price returns before fees and slippage.

| Candidate | Validation n | Average return | Median return | Positive rate | 3% target hit |
|---|---:|---:|---:|---:|---:|
| Momentum20 + RSI14 + volume acceleration | 8,684 | +1.6555% | 0.0000% | 47.59% | 32.20% |
| Momentum20 + volume acceleration | 10,171 | +1.4494% | 0.0000% | 47.24% | 31.32% |
| Momentum20 + volatility20 + RSI14 | 8,134 | +1.4456% | 0.0000% | 45.44% | 31.53% |
| Volume acceleration + volatility20 + ATR | 4,211 | +1.3846% | 0.0000% | 46.47% | 32.25% |
| Momentum20 + volume acceleration + volatility20 | 5,339 | +1.3699% | 0.0000% | 47.12% | 32.82% |
| Baseline, all eligible observations | 50,335 | +1.3846% | 0.0000% | 43.13% | 27.23% |

For the top-ranked three-factor candidate, the 10th-percentile forward return is -6.9663% and the worst observed return is -46.6292%. On a non-overlapping sample of 1,447 observations, average return is +1.8366%, median remains zero, positive rate is 48.51%, and the 10th percentile is -6.8763%.

The validation ranking is exploratory, not proof of a tradable edge. The 2024–2026 period was inspected in prior work and is not an untouched holdout. The candidate rules were motivated by earlier exploratory analysis, creating selection bias. Tickers/observations are not fully independent; the surviving universe has survivorship bias; no multiple-testing correction, probability calibration, net expectancy validation or verified executable liquidity is applied.

## Portfolio simulation sensitivity and execution caveats

The capital-constrained simulation used EGP 1,000,000 initial capital, up to 10 positions, 10% target allocation per position, long-only and no leverage. Entries and exits are assumed at ticker close; costs are illustrative basis points per side, not measured broker fees or market impact.

| Cost per side | 2023 baseline return | Maximum drawdown | Profit factor | Median net trade |
|---:|---:|---:|---:|---:|
| 10 bps | +36.7714% | -20.6387% | 1.2239 | -0.1998% |
| 25 bps | +19.5576% | -22.2670% | 1.1218 | -0.4988% |
| 50 bps | -4.4640% | -24.8948% | 0.9712 | -0.9950% |

At 25 bps per side, excluding extreme paths changes the 2023 return to -2.6150%; excluding stale and extreme paths yields +0.3316%. At 50 bps, the baseline and all screened variants are negative. The previously viewed 2024–2026 results are diagnostic only, not a fresh holdout. No verified EGX total-return benchmark is present, so no outperformance claim is made.

The dataset audit reports 2,731 of 56,319 eligible signals with at least one data-quality flag: 729 long holding spans, 1,997 interbar gaps over five calendar days, 298 close-to-close moves of at least 20%, 261 intraday ranges of at least 30%, and 27 invalid previous-close proxies. These counts overlap. The historical `open` field is a previous-close proxy, not a true session open. Price-only results omit dividends and verified corporate-action cash flows. The current universe is not a complete point-in-time EGX constituent universe.

## Strategy excursion diagnostics

Excursion analysis measures subsequent maximum favorable excursion (MFE) and maximum adverse excursion (MAE) after the assumed entry close, through the exit bar. It is descriptive path analysis, gross of fees and slippage; it does not establish executable fills or validate a strategy. For example, the Trend Pullback 2% target / 2% horizon-2 diagnostic has 8,618 paths: 3,339 target exits, 4,231 stop exits and 1,048 time exits. The existence of favorable excursions does not override stop outcomes or establish positive net expectancy.

## Decision

**Research only. No candidate is approved as a BUY signal, production forecast, or live portfolio rule.** Keep lookback quality diagnostic-only. Before adoption, require a new pre-registered study with a genuinely untouched time period, point-in-time ticker universe, verified corporate-action-adjusted total-return data, realistic fills and liquidity/cost modeling, benchmark comparison, and multiple-testing controls.


## Corporate-action reconciliation gate

The latest corporate-action register contains five mapped EGX events as of 2026-11-30: two stock dividends, one rights issue, one stock split and one unclassified capital increase. All five have corresponding price series and 20 diagnostic anchor windows were generated. However, **zero events are adjustment-ready**. The vendor raw-versus-adjusted price basis remains unknown, automatic price adjustment remains disabled, and trading use remains blocked pending primary circulars, confirmed ex-dates/effective dates and ratios, vendor-basis evidence, and independent price-series reconciliation.

Close-to-close price ratios around the reported dates are diagnostic only. They cannot establish the event's true ex-date or prove whether a vendor series is raw or adjusted. The audit intentionally changes no historical prices. This is a material unresolved limitation for return calculations, factor research and portfolio backtests.
