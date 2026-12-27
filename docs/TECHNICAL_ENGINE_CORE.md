# Technical engine core v1

## Scope
This is the first independent calculation layer for technical analysis. It is isolated from the UI and imported scanner snapshots. It does not change displayed production values, imported data, trade gates or deployment behaviour.

## Implemented
- Strict OHLCV chronology and basic OHLC validation.
- Simple moving averages for configured periods.
- Wilder RSI.
- Wilder ATR using high-low for the first true range.
- Wilder directional movement, +DI/-DI and ADX.
- Explicit warm-up nulls.
- Calendar-gap warnings without inserting synthetic sessions.
- Deterministic prefix-invariance regression tests.

## Formula conventions
- SMA(n): arithmetic mean of the latest n closes.
- RSI(n): initial mean gains/losses over n close-to-close changes, then Wilder recursive smoothing.
- True range: max(high-low, abs(high-previous close), abs(low-previous close)); first bar uses high-low.
- ATR(n): arithmetic mean of the first n true ranges, then Wilder smoothing.
- +DM/-DM: standard directional-movement comparison of consecutive highs/lows; ties produce zero for both.
- DI: smoothed directional movement divided by smoothed true range, multiplied by 100.
- DX: absolute DI difference divided by DI sum, multiplied by 100; zero when both DI values are zero.
- ADX(n): mean of the first n DX values, then Wilder smoothing.

## Safety and limitations
- Inputs must already be admitted OHLCV bars. The engine does not verify source rights, ticker identity, official session calendars, raw/adjusted price basis or corporate-action correctness.
- Calendar gaps are warnings only because the repository does not yet provide an authoritative EGX session calendar.
- Volume may be absent; this version does not calculate relative volume, OBV or CMF.
- This is not yet wired into the application. Imported technical values remain unchanged.
- No scanner parity is claimed. A separate parity study must explain differences rather than tune formulas to force agreement.
- No output is a forecast or trade recommendation.

## Validation
Run `node --check assets/technical-engine.js` and `node scripts/test-technical-engine.mjs`.

The regression suite covers hand-checkable rising and flat series, warm-up behaviour, invalid OHLC, duplicate/out-of-order dates, volume validation, calendar-gap warnings and prefix invariance.
