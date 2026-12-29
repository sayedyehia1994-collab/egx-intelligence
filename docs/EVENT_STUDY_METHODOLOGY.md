# Event-study engine

## Purpose and separation
This module evaluates the forward outcomes of already-detected events for one instrument at a time. It is a research-labeling layer, not a signal generator and never feeds future outcomes back into contemporaneous technical features.

## Timing and execution assumptions
- An event observed at bar *t* can enter no earlier than the next bar's open (*t+1*).
- Horizon *h* counts bars beginning with the entry bar; the exit is that horizon bar's close.
- Forward outcomes become available only on the exit bar and are explicitly timestamped as `outcomeAvailableDate`.
- Gross close return is measured from next-bar open to horizon close.
- A fixed round-trip cost in basis points is deducted from gross percentage return. This is a transparent sensitivity input, not a broker-specific commission/slippage model.
- MFE and MAE are measured from next-bar open using highs/lows over the same forward window.

## Statistical reporting
Per event type and horizon, report sample count, win rate after the stated cost, mean and median net return, mean MFE/MAE, overlapping-window count, and a separate non-overlapping count/mean. Overlap is flagged when an earlier event's same-horizon outcome window extends into a later event's entry window. The raw samples remain available for independent audit.

## Guardrails and limitations
- Run each symbol independently; do not pool different securities or price bases before explicit normalization and stratification.
- Events without sufficient future bars are marked `insufficient_forward_bars`; invalid OHLC windows are marked rather than silently dropped.
- Overlapping events are not independent observations. The non-overlap statistic is a simple diagnostic, not a substitute for clustered inference, bootstrap confidence intervals, or multiple-testing correction.
- No risk-free benchmark, corporate-action adjustment, dividend return, spread model, market impact, or fill simulation is inferred.
- A positive historical average is not evidence of predictive edge or future profitability. Require out-of-sample walk-forward evaluation, universe/survivorship controls, regime and liquidity stratification, and realistic costs before any strategy claim.
- This module has not been run on licensed/live EGX market data. Synthetic tests verify implementation only.
