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
- The technical-engine audit's pass/review labels are a narrow calculation-input assessment only; they do not replace the broader market-data-quality gate. Neither report grants trade eligibility.
- Outputs are descriptive research metrics, not forecasts or trade recommendations.

## Historical-universe audit
`scripts/run-technical-engine-audit.mjs` reads the legacy compact chart archive (`chart-data-index.json` and per-ticker `chart-data/*.json`) without copying it into production data. It retains zero-volume bars, blocks malformed arrays/indices/OHLCV rather than silently truncating them, computes indicator coverage for every available ticker, and writes a research-only JSON report. The CI workflow uploads this report as `egx-technical-engine-audit`. Short histories and gaps over five indexed exchange sessions are review states; calendar gaps are disclosed as warnings, not automatically treated as missing sessions. The report never opens trade eligibility. Source rights, ticker identity and corporate-action basis remain explicitly unverified.

## Same-session scanner reference audit
`scripts/run-technical-parity-audit.mjs` compares independent SMA20/50/200, RSI14, ADX14 and relative-volume30 outputs with the legacy TradingView scanner snapshot only when the ticker history ends on the same session and its latest chart close matches the scanner price within the configured tolerance. Stale histories, invalid bars and price-basis/source mismatches are reported separately and excluded from indicator-error summaries. This is a diagnostic comparison, not formula certification; no formula is tuned to force agreement and no production values are replaced. The report is uploaded as `egx-technical-parity-audit`. The first full run matched current closes for 252 same-session tickers with zero price mismatches; 35 scanner rows had no chart file, 11 histories were stale and one was blocked for invalid OHLCV. Median absolute differences were 0.0015/0.0026/0.002575 EGP for SMA20/50/200, 0.1004 RSI points and 0.4838 ADX points. Tail errors are larger and include the ORAS capital-increase basis issue; relative-volume30 median absolute error was 0.2037. These distributions remain diagnostics, not proof of formula equivalence.

## Capital-increase historical price-basis diagnostic
`scripts/run-capital-increase-price-basis-audit.mjs` tests a candidate historical OHLC back-adjustment for registered unclassified capital increases with before/after share counts and an official listing-effective date. It compares raw history with pre-effective-date OHLC multiplied by shares-after/shares-before against same-session scanner indicators. Volume is tested separately and is not automatically changed. Even a strong vendor-reference match remains research-only: the artifact never changes raw data, marks an event adjustment-ready or enables automatic adjustment. For ORAS, the 2026-11-30 capital increase (110,243,935 to 207,445,294 issued shares) yields a candidate factor of 1.88169348273. Applying it to pre-effective-date OHLC matches the 2026-12-27 scanner SMA50 within 0.000209 EGP, SMA200 within 0.0194 EGP and RSI14 within 0.000178 points. ADX and relative-volume residuals remain, so the register records a research-only price-basis match while keeping adjustmentReady=false and automaticAdjustmentEnabled=false. The price-discontinuity ledger now links the 2026-11-30 ORAS jump to this registered event, but continues to quarantine it from validated performance until volume and vendor methodology are reconciled.

## Multi-horizon technical factor research
`scripts/technical-factor-lab.mjs` evaluates the independent indicator features across 1, 5, 20, 60, 120 and 250 future ticker-traded bars. Development observations are 2019-2022, validation is 2023 and holdout is 2024-2026; every label must end inside its own partition. Quintile thresholds are learned only on development observations and frozen for later periods. Results include a non-overlapping holdout sensitivity, a separate event-quarantined sensitivity, a deterministic ticker-cluster bootstrap, and a two-way ticker-by-20-session-block bootstrap. Approximate centered bootstrap p-values are adjusted across available feature/horizon tests using Benjamini-Hochberg FDR. Registered final-delisting windows are hard exclusions; other event windows are retained in baseline and removed only in sensitivity. Outcomes are gross close-to-close descriptive returns, not executable trades. The full-universe report is uploaded as `egx-technical-factor-lab`.

This study is exploratory: the current ticker universe is not point-in-time, corporate-action basis and data rights remain unverified, and costs and execution are not modelled. On the first 20-session two-way bootstrap run, none of the 66 available feature/horizon tests passed 5% Benjamini-Hochberg FDR; the closest q-value was 0.052694 for one-session CCI20 and relative volume 30. The five-session CCI20 and relative-volume spreads had two-way intervals crossing zero and q-values of 0.288172, despite positive ticker-only bootstrap intervals. The primary FDR family uses 20-session blocks. A 10/40-session block-length sensitivity is calculated across all 11 features and all six horizons; these sensitivity p-values are diagnostic and are not added to the primary 20-session FDR family. Broader block-length coverage and long-range regime dependence remain. Its centered-bootstrap p-values and FDR q-values are approximate, and the independent second holdout is still absent. A positive raw spread or ticker-only interval is not a validated trading edge. It cannot authorize BUY decisions.

## Next research acceptance gates
1. Add a pre-specified block-permutation null and compare its inference with the full-family 10/20/40-session bootstrap sensitivity; keep sensitivity p-values separate from the primary FDR family unless a new testing family is explicitly defined.
2. Check whether effects persist across sectors, liquidity bands, individual tickers and market regimes.
3. Re-test candidates as executable rules with next-session entry, realistic fees, spread/slippage and conservative same-bar stop/target handling.
4. Preserve a fresh untouched forward period before any candidate is promoted into the decision engine.
5. Compare against simple baselines and report drawdown, downside tails, turnover, capacity and stability—not only average return spread.


## Validation
Run `node --check assets/technical-engine.js`, `node scripts/test-technical-engine.mjs`, `node scripts/test-technical-engine-audit.mjs`, `node scripts/test-technical-factor-lab.mjs`, and `node scripts/test-technical-parity-audit.mjs`.

The regression suite covers rising/flat hand-checkable fixtures, warm-up, invalid dates/OHLCV, duplicate/out-of-order sessions, zero-volume behavior, calendar-gap warnings, prefix invariance, full-history audit admission and multi-horizon factor partitions/event sensitivity/ticker-cluster bootstrap.
