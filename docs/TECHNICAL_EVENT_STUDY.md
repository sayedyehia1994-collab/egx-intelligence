# Technical event study v1

## Purpose
Measure retrospective close-to-close outcomes after confirmed technical observations. This module is an event-study tool, not an execution backtest or signal generator.

## Event timing and returns
- Candidate events come from confirmed RSI divergence and price-pattern observations.
- Event time is the second pivot's confirmation date, never the earlier pivot date.
- Forward return for horizon N is close on confirmation date to close N subsequent supplied bars later.
- Events without enough future bars remain explicitly unavailable; they are not dropped or imputed.
- Summary groups by event type and horizon and reports sample count, arithmetic mean, median, positive share and negative share.

## Statistical cautions
- Overlapping events are retained and are not independent observations.
- Fees, slippage, liquidity, halts, benchmark returns and corporate actions are not modeled.
- No significance tests, multiple-testing correction, parameter search correction or out-of-sample claim is provided.
- Results require clean, point-in-time, corporate-action-consistent prices; the module cannot certify them.

## Safety
- Retrospective outcomes are not known at event time and must never be presented as live signals.
- No BUY/SELL, short selling, leverage, sizing, orders or execution.
- Not connected to production decisioning or the app.


## External causal event integration

The event-study API accepts optional `additionalEvents` for separately validated, timestamped observations such as breakout/retest events. Every event must include a type, eventDate and confirmedDate present in the supplied bar series, with eventDate no later than confirmation. Forward outcomes begin at the confirmation close and use only subsequent supplied bars. Results retain event source/type, direction, level and touch count where supplied. Summaries are grouped by event source and type. This is retrospective measurement only; it does not turn events into signals or an executable backtest.
