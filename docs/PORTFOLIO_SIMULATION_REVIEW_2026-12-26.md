# Portfolio Simulation Review — 2026-12-26

## Scope and reproducibility

Reviewed the full-universe portfolio simulation artifact from validation run `51995668665` (artifact `egx-portfolio-simulation-report`, generated from the historical `legacy-data` archive). The artifact is the source of every metric below.

- Universe: 264 tickers; all 264 files loaded; 19 tickers have fewer than 206 bars.
- Data range: 2019-01-02 through 2026-12-24.
- Valid observations: 343,695; invalid observations: 0.
- Model factors: momentum20, RSI14, volumeAcceleration5v20.
- Development period: 2019–2022; 2023 validation; 2024–2026 is previously inspected diagnostic data, not a fresh holdout.
- Portfolio: EGP 1,000,000 starting capital, up to 10 positions, 10% target slot, five subsequent ticker bars, close-based entry/exit, illustrative per-side costs.

## Main results

Net portfolio return and maximum drawdown by cost scenario:

| Cost per side | Variant | 2023 validation return | 2023 max drawdown | 2024–2026 diagnostic return | 2024–2026 max drawdown |
|---:|---|---:|---:|---:|---:|
| 10 bps | Baseline | +36.77% | -20.64% | +260.37% | -36.24% |
| 25 bps | Baseline | +19.56% | -22.27% | +138.39% | -38.66% |
| 50 bps | Baseline | -4.46% | -24.89% | +19.66% | -42.47% |
| 10 bps | Exclude extreme windows | +11.28% | -24.51% | +103.84% | -36.23% |
| 25 bps | Exclude extreme windows | -2.62% | -26.01% | +35.75% | -38.11% |
| 50 bps | Exclude extreme windows | -22.01% | -28.61% | -31.03% | -51.75% |
| 10 bps | Exclude stale + extreme | +14.82% | -20.64% | +103.76% | -34.65% |
| 25 bps | Exclude stale + extreme | +0.33% | -22.27% | +34.77% | -37.01% |
| 50 bps | Exclude stale + extreme | -19.87% | -32.83% | -32.35% | -53.94% |

The 2024–2026 figures are diagnostics only; they must not be represented as untouched out-of-sample evidence.

## Data-quality findings

The run identified 2,704 signals with at least one data-quality flag, across 56,319 raw eligible signals:

- 729 holding periods exceeded 14 calendar days.
- 1,997 inter-bar gaps exceeded 5 calendar days.
- 298 close-to-close moves exceeded 20%.
- 261 intraday ranges exceeded 30%.

The five-ticker-bar horizon can stretch over long calendar periods for thinly traded or stale series. Those paths are excluded from the baseline when they exceed the stated calendar-gap limits. Extreme-move sensitivity materially weakens the 2023 result: at 25 bps per side, baseline +19.56% becomes -2.62%; at 50 bps, baseline -4.46% becomes -22.01%.

The portfolio run removes 1,693 post-delisting bars for ALEX, EITP, NCGC, SMPP and NBKE before feature generation. This is a research safeguard, not full point-in-time universe certification.

## ORAS quarantine interpretation

The ORAS 2026-11-30 event is present in the research-exclusion register and the test suite. The simulation artifact reports four non-delisting event windows and **zero actual signal paths excluded** by those event windows in this run. Therefore the ORAS quarantine did not change the reported portfolio returns in this particular run. It remains a necessary future safeguard; it must not be described as having improved this backtest.

## Decision

**No production BUY approval.** The strategy is cost-sensitive and fragile under the extreme-price sensitivity variant. At 25 bps per side the 2023 baseline is positive, but becomes slightly negative when extreme windows are excluded; at 50 bps it is negative even before that sensitivity. Drawdowns are substantial. The 2024–2026 period is not a clean holdout.

## Required next work

1. Investigate the 2,704 flagged signal paths, prioritizing the longest inter-bar gaps and extreme price moves.
2. Validate execution assumptions, ticker-specific calendars, and stale-bar handling; do not allow a five-bar horizon to silently become months long.
3. Run factor ablations and walk-forward validation with all choices frozen before the next untouched period.
4. Reconcile corporate actions and vendor raw/adjusted price basis before any price mutation.
5. Keep automatic price adjustment and BUY eligibility disabled until independent validation is complete.
