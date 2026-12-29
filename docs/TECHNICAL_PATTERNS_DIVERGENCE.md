# Technical pattern and divergence observations v1

## Scope
A deterministic descriptive layer using confirmed swing pivots and aligned RSI values. It reports swing structure, potential double tops/bottoms and potential RSI divergences. It does not predict price direction.

## Market structure
Compares the latest two confirmed swing highs and lows independently. Higher highs + higher lows, lower highs + lower lows, expanding range and contracting range are descriptive labels. Missing pivot history remains insufficient.

## RSI divergence
- Uses RSI at the actual pivot bar, not at the later confirmation bar.
- Potential bullish divergence: a lower confirmed swing low in price with a higher RSI value.
- Potential bearish divergence: a higher confirmed swing high in price with a lower RSI value.
- Minimum price and RSI changes and minimum pivot separation are configurable; default thresholds are conservative descriptive filters, not EGX-calibrated.
- Confirmation date is retained. No divergence is reported before the second pivot is confirmed.

## Candidate double tops/bottoms
Two latest same-kind pivots within configurable percentage tolerance are reported as potential formations. They are explicitly marked unconfirmed without a neckline break. This version does not infer a neckline or assert a breakout.

## Integrity and limits
- Requires valid chronological OHLCV bars and exact date alignment for indicator rows.
- Reuses the confirmed swing-zone engine; future data cannot create an already-confirmed past pivot.
- Tests cover classification contract, confirmation dates, prefix stability, malformed bars and alignment failures.
- No BUY/SELL, short-selling, leverage, stops, targets, sizing or execution.
- No EGX calibration or validation against out-of-sample returns. Upstream source rights, identity, calendar and corporate-action-adjusted price basis remain unresolved admission gates.
- Not connected to application or decision engine.


Validation follow-up: pivot separation is configured through `minPivotSeparation`; test fixtures exercise both bullish and bearish divergence and preserve confirmed-pivot timing.
