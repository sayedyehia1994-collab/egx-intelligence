# Technical swing zones v1

## Purpose
Identify confirmed local swing highs/lows and cluster nearby pivot prices into descriptive historical zones. This is not a forecast or trading signal.

## Pivot confirmation
- A swing high must exceed all configured left bars and be at least as high as all configured right bars; swing lows use the inverse.
- Default confirmation is 3 bars on each side. A pivot is not visible until its right-side confirmation bar has closed.
- Output includes both pivot date and confirmation date; no unconfirmed trailing pivot is admitted.

## Zone clustering
- Confirmed pivot prices are clustered using a configurable percentage tolerance (default 0.75%).
- Each zone reports mean level, observed min/max, number of pivot touches, first/last pivot dates, latest confirmation date, contributing pivot kinds and signed distance from latest close.
- Role is descriptive only: above close=resistance, below close=support. Nearest zones are returned first; no claim is made that price will respect a zone.

## Integrity and limits
- Reuses strict OHLCV validation and chronological date checks.
- Prefix behavior is tested so future bars do not rewrite already confirmed historical pivots.
- No BUY/SELL, stop, target, short-selling, leverage, position sizing or execution.
- No EGX-specific calibration; source rights, issuer identity, calendar and corporate-action-adjusted price basis remain upstream requirements.
- Not connected to the application or decision engine in this phase.
