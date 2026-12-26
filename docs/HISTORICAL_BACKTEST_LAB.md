# Historical backtest lab — first real-data pass

## What was found

The legacy repository contains a daily chart store with a shared date index and per-ticker arrays:
- 1,938 EGX session dates from 2019-01-02 through 2026-12-24.
- 264 ticker symbols in the index.
- Per-ticker fields: date-index positions plus open, high, low, close and volume arrays.
- A separate 54-ticker backfill layer exists, but it is close-only and includes mixed licence status; it is not used by this OHLC range-based prototype.

The legacy source scripts explain an important execution detail: the historical `open` is a previous-close carry-forward proxy, not a reliable auction open. The prototype therefore does not use it. It enters at the next available traded-bar close and evaluates later traded bars. This is an explicitly labelled close-fill approximation, not an actual next-open execution simulation.

## Exploratory sample run

A first exploratory run was performed on ten tickers (AALR, ABUK, ACAMD, ACAP, ACGC, COMI, EFIH, ETEL, FWRY and HRHO), covering 17,328 raw daily bars. All 17,328 passed the sample's basic close-within-high/low and positive-volume checks; no zero-volume bars or invalid ranges were found in this ten-name sample.

Baseline rules, computed only from information available through each signal-session close:
- Close above SMA50, and SMA50 above SMA200.
- RSI(14) between 45 and 70.
- Close at least 90% of the rolling 252 ticker-traded-bar high.
- Entry at the next available traded-bar close.
- One position per ticker at a time.
- Target 2% or 3%; stop 2%; horizon 2–5 subsequent ticker-traded bars.
- Same-bar target/stop ambiguity resolves to stop-first. For close-fill mode, a stop exit is the lower of the stop level and that bar's close.
- Gross price return only; no brokerage/platform fees or slippage.

| Target | Horizon | Trades | Positive returns | Average price return |
|---:|---:|---:|---:|---:|
| 2% | 2 bars | 946 | 49.0% | -0.36% |
| 2% | 3 bars | 912 | 50.0% | -0.35% |
| 2% | 5 bars | 897 | 50.1% | -0.36% |
| 3% | 2 bars | 918 | 44.2% | -0.24% |
| 3% | 5 bars | 847 | 44.2% | -0.21% |

This baseline did **not** show positive average price return in the tested configurations. It must not be promoted as a trade signal.

## Important limits before any production claim

1. This was a ten-ticker exploratory sample, not the complete 264-name universe.
2. It reconstructs one fixed technical rule set; it is not the platform's historical point-in-time recommendation log.
3. The current ticker list is not a point-in-time universe and omits delisted names, so survivorship bias remains.
4. Horizons count ticker-traded bars, not every EGX session. Illiquid shares can take longer in calendar time.
5. The source open is a previous-close proxy; opening-gap execution cannot be reconstructed from it.
6. Corporate-action adjustment basis and the legacy archive's historical provenance still require independent verification. Do not apply the legacy action-register factors again without confirming the adjustment basis.
7. The legacy `fetch_history.py` documents Mubasher data as personal-use with attribution and says commercial use requires written permission. Confirm usage rights before public or commercial use. The runner writes aggregate metrics only and does not copy raw price bars into its output.

## Reproducible runner

After checking out both repositories side by side, run from the EGX Intelligence repository:

```bash
node scripts/run-historical-backtest.mjs --input-dir ../egx-screener-site --out data/historical-backtest-lab.json
node scripts/test-historical-backtest.mjs
```

The generated lab report is deliberately separate from `data/backtest-results.json`. The production performance panel remains `not_measured` until the full-universe dataset, adjustment policy, point-in-time strategy reconstruction, and out-of-sample robustness gates are passed.
