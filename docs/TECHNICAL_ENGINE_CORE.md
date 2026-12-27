# Technical engine core v1

## Scope
Research-only calculation layer isolated from the UI and imported scanner snapshots. It does not change displayed production values, imported data, trade gates or deployment behaviour.

## Implemented formulas

| Metric | Default | Definition | First available value |
|---|---:|---|---|
| SMA | 20 / 50 / 200 | Arithmetic mean of the latest n closes | n bars |
| RSI | 14 | Initial average gains/losses over n close-to-close changes, then Wilder smoothing | n+1 closes |
| ATR | 14 | True range; first bar uses high-low, then Wilder smoothing | n bars |
| +DI / -DI | 14 | Wilder-smoothed directional movement divided by Wilder-smoothed true range | after n transitions |
| ADX | 14 | Wilder-smoothed DX; zero when both DI values are zero | 2n bars under this implementation's indexing |
| CCI | 20 | Typical price (H+L+C)/3 relative to its n-bar mean, divided by 0.015 times mean absolute deviation | n bars |
| Relative volume | 20 | Current volume divided by mean volume of the preceding n completed bars; current bar excluded from denominator | n+1 bars |

## Missing values and edge cases
- Warm-up values are null, never zero-filled.
- CCI is null when its rolling mean absolute deviation is zero.
- Relative volume is null when current/prior volume is missing or the prior-volume average is zero.
- Zero current volume with a positive prior average yields zero.
- Calendar gaps are warnings only; no exchange sessions are synthesized.
- SMA periods must be positive integers. Indicator periods are validated by their respective functions.

## Causality and data admission
- Each output at index t uses only bars through t.
- Relative-volume denominator ends at t-1, so current volume is compared with completed prior bars.
- Regression tests enforce prefix invariance: extending the future must not rewrite earlier outputs.
- Inputs must already be admitted OHLCV bars. The engine does not verify source rights, ticker identity, official EGX session calendars, raw/adjusted price basis or corporate-action correctness.

## Limitations
- The legacy chart archive is not automatically ingested by this engine and its licensing/adjustment basis is not certified here.
- No scanner parity is claimed. Imported values are references only; differences must be explained, not tuned away.
- This version does not calculate volume profile/VA breakout, divergence, Supertrend, Chandelier, PSAR, Ichimoku, support/resistance, patterns or probability outputs.
- It is not wired into the application. Imported technical values remain unchanged.
- Outputs are descriptive research metrics, not forecasts or trade recommendations.

## Historical-universe audit
`scripts/run-technical-engine-audit.mjs` reads the legacy compact chart archive (`chart-data-index.json` and per-ticker `chart-data/*.json`) without copying it into production data. It retains zero-volume bars, blocks malformed arrays/indices/OHLCV rather than silently truncating them, computes indicator coverage for every available ticker, and writes a research-only JSON report. The CI workflow uploads this report as `egx-technical-engine-audit`. Short histories and large indexed-session gaps are review states; the report never opens trade eligibility. Source rights, ticker identity and corporate-action basis remain explicitly unverified.

## Validation
Run `node --check assets/technical-engine.js`, `node scripts/test-technical-engine.mjs`, and `node scripts/test-technical-engine-audit.mjs`.

The regression suite covers rising/flat hand-checkable fixtures, warm-up, invalid dates/OHLCV, duplicate/out-of-order sessions, zero-volume behavior, calendar-gap warnings and prefix invariance.
