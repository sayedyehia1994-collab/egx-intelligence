# Technical context engine v1

## Purpose
Translate the deterministic indicator row for one completed OHLCV bar into a compact, interpretable description of trend alignment, trend strength, directional pressure, momentum, participation and ATR as a percentage of close. This is a descriptive research layer, not a signal or recommendation engine.

## Rules
- Trend alignment requires close and SMA20/50/200. bullish_stack means close > SMA20 > SMA50 > SMA200; bearish_stack is the strict inverse; otherwise mixed. Missing warm-up values produce insufficient_history.
- ADX is categorized with configurable descriptive thresholds (defaults 20/25) as weak/developing/strong; +DI and -DI are compared separately.
- RSI uses configurable momentum bands (defaults 45/55) and separate extreme bands (30/70).
- Relative volume compares the current bar with the prior completed-bar baseline already computed by the indicator engine. Defaults 0.75/1.5 are labels, not calibrated market-wide cutoffs.
- ATR percentage is reported as a numeric volatility descriptor; no universal high/low volatility label is imposed.
- Conflict and context observations remain separate; no composite score or probability is manufactured.

## Admission and temporal integrity
- Reuses the indicator engine's OHLCV validation.
- Requires exactly one indicator row per bar and exact date alignment; otherwise the result is blocked.
- Evaluates only the final supplied row. Callers must supply a point-in-time prefix ending at the requested as-of date; it never selects a future row.
- Existing indicator prefix-invariance tests remain the primary no-lookahead contract. New tests cover invalid bars, row mismatch, date mismatch, thresholds and deterministic output.

## Non-goals and safety
- No BUY/SELL/short signal, leverage, position sizing, order execution or production eligibility.
- No score or probability. Labels are descriptive and not calibrated against EGX outcomes.
- No verification of source rights, issuer identity, exchange calendar, adjusted-price basis or corporate-action treatment. These remain upstream admission gates.
- Not wired into the application or decision engine; legacy displayed values remain unchanged.
