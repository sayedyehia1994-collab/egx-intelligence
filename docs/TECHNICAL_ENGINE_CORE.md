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
`scripts/run-technical-parity-audit.mjs` compares independent SMA20/50/200, RSI14, ADX14 and relative-volume30 outputs with the legacy TradingView scanner snapshot only when the ticker history ends on the same session and its latest chart close matches the scanner price within the configured tolerance. Stale histories, invalid bars and price-basis/source mismatches are reported separately and excluded from indicator-error summaries. This is a diagnostic comparison, not formula certification; no formula is tuned to force agreement and no production values are replaced. The report is uploaded as `egx-technical-parity-audit`. In Run #678, 252 same-session histories matched scanner closes with zero price mismatches; 35 scanner rows had no chart file, 11 histories were stale and one was blocked for invalid OHLCV. Median absolute differences were 0.0015/0.0026/0.002575 EGP for SMA20/50/200, 0.1004 RSI points, 0.4838 ADX points and 0.2037 relative-volume30 units. The 90th-percentile absolute errors were 0.1871/0.1540/0.1327 EGP for SMA20/50/200, 2.7833 RSI points, 2.4208 ADX points and 0.7416 relative-volume30 units. Tail outliers remain material: maximum absolute errors were 5.853 EGP (SMA20, MIPH), 227.2232 EGP (SMA50, ORAS), 302.3535 EGP (SMA200, ORAS), 27.6831 RSI points (SAIB), 16.4990 ADX points (ORAS) and 18.3958 relative-volume30 units (DOMT). Run #680 also added a strict long-history sensitivity cohort: at least 200 bars, with the latest 200 spanning no more than 450 calendar days and no interbar gap above 20 days. Of the 252 price-matched histories, 225 qualified; 10 failed the minimum-history rule, 15 exceeded the calendar-span limit and two exceeded the interbar-gap limit. In this cohort, the 90th-percentile absolute errors narrowed to 0.1005/0.0844/0.0733 EGP for SMA20/50/200, 2.6769 RSI points and 2.0075 ADX points; relative-volume30 was slightly wider at 0.7665. The strict cohort removed the extreme SAIB RSI discrepancy associated with a 2,048-day 200-bar window, but ORAS remained a major SMA/RSI/ADX outlier and DOMT remained the relative-volume outlier. Sparse or short histories explain part, not all, of the parity residuals. These outliers require source-history, corporate-action, sparse-trading and vendor-methodology reconciliation; a matched close is not proof of indicator equivalence. No formula is tuned to force agreement.

## Capital-increase historical price-basis diagnostic
`scripts/run-capital-increase-price-basis-audit.mjs` tests a candidate historical OHLC back-adjustment for registered unclassified capital increases with before/after share counts and an official listing-effective date. It compares raw history with pre-effective-date OHLC multiplied by shares-after/shares-before against same-session scanner indicators. Volume is tested separately and is not automatically changed. Even a strong vendor-reference match remains research-only: the artifact never changes raw data, marks an event adjustment-ready or enables automatic adjustment. For ORAS, the 2026-11-30 capital increase (110,243,935 to 207,445,294 issued shares) yields a candidate factor of 1.88169348273. Applying it to pre-effective-date OHLC matches the 2026-12-27 scanner SMA50 within 0.000209 EGP, SMA200 within 0.0194 EGP and RSI14 within 0.000178 points. ADX and relative-volume residuals remain, so the register records a research-only price-basis match while keeping adjustmentReady=false and automaticAdjustmentEnabled=false. The price-discontinuity ledger now links the 2026-11-30 ORAS jump to this registered event, but continues to quarantine it from validated performance until volume and vendor methodology are reconciled.

## Multi-horizon technical factor research
`scripts/technical-factor-lab.mjs` evaluates the independent indicator features across 1, 5, 20, 60, 120 and 250 future ticker-traded bars. Development observations are 2019-2022, validation is 2023 and holdout is 2024-2026; every label must end inside its own partition. Quintile thresholds are learned only on development observations and frozen for later periods. Results include a non-overlapping holdout sensitivity, a separate event-quarantined sensitivity, a deterministic ticker-cluster bootstrap, and a two-way ticker-by-20-session-block bootstrap. Approximate centered bootstrap p-values are adjusted across available feature/horizon tests using Benjamini-Hochberg FDR. Registered final-delisting windows are hard exclusions; other event windows are retained in baseline and removed only in sensitivity. Outcomes are gross close-to-close descriptive returns, not executable trades. The full-universe report is uploaded as `egx-technical-factor-lab`.

Run #678 audited 264 expected and loaded ticker files, with 246 usable tickers, 17 short-history tickers, one blocked ticker, one invalid bar and 346,033 observations. Across the 66 available feature/horizon tests, none passed the primary 5% Benjamini-Hochberg FDR gate; the minimum q-value was 0.102461. The lowest q-values included one-bar ADX14 (spread +0.1926 percentage points; 95% two-way interval +0.0479 to +0.3385; p=0.007984; q=0.102461), CCI20 (+0.2646; +0.0673 to +0.4429; p=0.005988; q=0.102461) and relative volume 30 (+0.3111; +0.1569 to +0.4728; p=0.001996; q=0.102461). At five bars, CCI20's +0.8600-point spread had an interval from -0.0522 to +1.6172 (p=0.053892; q=0.237125), while relative volume 30's +0.6401-point spread had an interval from -0.0345 to +1.2826 (p=0.061876; q=0.255238). The 10/40-session block-length sensitivity p-values are diagnostics only and have no FDR q-values; they cannot override the primary family. The 2024-2026 period was previously inspected in earlier work, so it is not an untouched independent holdout. This study remains exploratory: the current ticker universe is not point-in-time, corporate-action basis and data rights remain unverified, and outcomes are gross descriptive returns rather than executable trades. No factor is approved for production or BUY decisions.


## Capital-constrained portfolio simulation — Run #678
`scripts/portfolio-simulation-lab.mjs` replayed the three-factor research model (momentum20, RSI14 and volumeAcceleration5v20), whose candidate had already been ranked/selected using the same 2023 validation partition in the multi-factor robustness lab. Therefore, the 2023 portfolio results below are selection-period diagnostics, not an independent validation estimate, and are subject to model-selection bias. The 2024-2026 period is also previously viewed, not a fresh holdout. The model thresholds were learned from 2019-2022 development data. It audited 56,329 eligible model signals; the primary baseline retained 53,976 after excluding paths with more than 14 calendar days of holding span or an interbar gap over five calendar days. The 2023 validation simulation executed 453 trades, held positions for 97.93% of sessions and produced net total returns of +36.77%, +19.56% and -4.46% under illustrative per-side costs of 10, 25 and 50 basis points, respectively. Maximum drawdowns were -20.64%, -22.27% and -24.89%; profit factors were 1.224, 1.122 and 0.971.

The extreme-move sensitivity is decisive: excluding paths containing a close-to-close move of at least 20% or intraday range of at least 30% reduced the 2023 result at 25 bps per side to -2.615% (profit factor 0.982). Excluding both stale paths and extreme-move paths produced only +0.332% (profit factor 1.002). The extreme screen changed the executed trade count by only four (453 to 449), yet materially changed compounded performance. This indicates fragile dependence on extreme price paths, not a validated edge. The raw signal set contained 2,704 flagged paths: 729 with holding spans over 14 calendar days, 1,997 with interbar gaps over five days, 298 with extreme close moves and 261 with extreme intraday ranges; these categories overlap. The primary baseline excludes stale paths, while extreme-move removal is reported as a separate sensitivity.

The 2024-2026 results are previously viewed diagnostics, not fresh holdout evidence. Cost assumptions are illustrative rather than actual broker tariffs; the simulation has no verified EGX total-return benchmark, no taxes or market-impact model, no liquidity-capacity or partial-fill model, no dividend/corporate-action cash flows, and no point-in-time universe. Historical close-based entries/exits are not guaranteed executable. The model remains research-only and is not approved for production or BUY signals.

The strategy excursion report now separates the nominal 2% stop from observed close-through-stop overshoot. Under the next-available-close simulation, a stop trade exits at the lower of the nominal stop and the observed close; the legacy open field is not trusted. Therefore, any excess loss below -2% is a close-through-stop diagnostic, not a verified overnight gap-fill or executable slippage estimate. Report the stop-trade count, fraction closing through the stop, and overshoot distribution separately for development and retrospective holdout periods. Also count stop trades whose exit bar touched both the target and stop; these are intrabar-order ambiguous under OHLC data and are classified stop-first by the current engine. The excursion report also emits a paired same-bar ordering sensitivity: the primary stop-first result versus an explicitly optimistic target-first upper-bound scenario that hypothetically fills each ambiguous stop at its target price. It reports average return, positive-return rate, profit factor and the difference between scenarios for the same trade sample. This is not evidence that the target was reached first or that a limit fill was executable; daily OHLC cannot establish intrabar order. The engine remains stop-first, and the optimistic scenario must never be substituted for the primary result. The report also breaks this paired sensitivity down by entry year, preserving the same definitions and same-sample comparison so aggregate results cannot hide calendar-year concentration or instability.

## Next research acceptance gates
1. Follow [TECHNICAL_PERMUTATION_NULL_DESIGN.md](TECHNICAL_PERMUTATION_NULL_DESIGN.md). The archive preflight supports 1/5/20-bar permutation diagnostics only; 60/120/250-bar horizons fail the eight-block annual gate. The first 2024–2026 retrospective permutation run produced 12 centered BH q-values below 0.05, but only two uncentered-sensitivity q-values below 0.05 and zero two-way-bootstrap q-values below 0.05. This method disagreement and nonzero placebo medians prevent factor approval; do not present centered q-values without the uncentered sensitivity and placebo medians. A separate equal-tail permutation sensitivity is now emitted to reduce dependence on a symmetry assumption; it must be reviewed alongside both existing p-value views and the two-way bootstrap, not treated as independent confirmation.
2. Check whether effects persist across sectors, liquidity bands, individual tickers and market regimes.
3. Re-test candidates as executable rules with next-session entry, realistic fees, spread/slippage and conservative same-bar stop/target handling.
4. Preserve a fresh untouched forward period before any candidate is promoted into the decision engine.
5. Compare against simple baselines and report drawdown, downside tails, turnover, capacity and stability—not only average return spread.


## Validation
Run `node --check assets/technical-engine.js`, `node scripts/test-technical-engine.mjs`, `node scripts/test-technical-engine-audit.mjs`, `node scripts/test-technical-factor-lab.mjs`, and `node scripts/test-technical-parity-audit.mjs`.

The regression suite covers rising/flat hand-checkable fixtures, warm-up, invalid dates/OHLCV, duplicate/out-of-order sessions, zero-volume behavior, calendar-gap warnings, prefix invariance, full-history audit admission and multi-horizon factor partitions/event sensitivity/ticker-cluster bootstrap.


## Market-data quality audit: invalid-bar evidence

The full-universe market-data quality report records the first 20 invalid OHLCV observations per ticker in `invalidBarSamples`. Each sample includes the source-array row, exchange-session index/date, observed OHLCV values, and explicit validation reason codes (for example, non-finite high/low/close/volume, non-positive prices, negative volume, or inconsistent OHLC ordering). The ticker-level `invalidBars` count remains the complete count; `invalidBarSamplesTruncated` is true when more than 20 invalid observations exist. This is diagnostic evidence only: malformed observations remain excluded from the valid-bar series, and the audit does not interpolate, forward-fill, or rewrite source prices. The global corporate-action, data-rights, point-in-time-universe and automated-trade gates remain closed.


## Issuer-event-aware factor sensitivity

The technical factor study now receives a curated issuer-event and corporate-action sensitivity register through `data/reference/research-exclusion-events.json`. It includes exact +/-20-exchange-session windows around source-verified 2025–2026 events for WKOL, CANA, MLIC, ORAS, RAYA, EFIH, DGTZ, BONY (including its 2025 cash capital increase) and BQDC, plus a separate DGTZ inactive-market regime window. The source event metadata is retained in `data/reference/issuer-events-register.json`.

These event windows are soft quarantines: they do not remove observations from the primary holdout or change the production engine. They only define the `holdoutEventQuarantined` robustness sensitivity, which asks whether technical-factor results persist after event-affected ticker paths are excluded. Only reported final delistings remain hard exclusions. Events with unresolved price basis, missing ticker history, missing pre-event baselines or unverified date semantics remain review/unavailable states; no missing dates or prices are inferred.

This event sensitivity is not an event-driven alpha model. It does not assign positive/negative event scores, does not assume that an acquisition or IPO is bullish, and does not authorize BUY logic. The separate issuer event study reports exact-date market-adjusted descriptive windows and explicitly quarantines unresolved corporate-action price bases.


The event-aware sensitivity now also runs the existing two-way ticker/date-block bootstrap on the event-quarantined holdout sample. Its p-values receive a separate Benjamini-Hochberg family, separate from the primary holdout family. If event removal leaves fewer than the predeclared ticker/date-block minimums, the result is explicitly unavailable; the gate is not relaxed. This additional family is robustness-only and cannot replace primary inference.
