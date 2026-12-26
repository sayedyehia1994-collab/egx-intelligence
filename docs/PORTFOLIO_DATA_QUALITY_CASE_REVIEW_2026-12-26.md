# Portfolio Data-Quality Case Review — 2026-12-26

## Scope

This review traces the most severe portfolio-simulation data-quality flags to the source OHLCV series in the legacy history repository. It is an audit of source observations, not a price correction. Raw data remains unchanged.

Source series:
- `sayedyehia1994-collab/egx-screener-site/chart-data-index.json`
- `chart-data/WATP.json`
- `chart-data/IRON.json`
- `chart-data/SAIB.json`
- `chart-data/SUCE.json`

## Cases inspected

### SUCE — trading-regime discontinuity

- Last observed bar before the long gap: 2026-06-03, close 19.00.
- Next bar: 2026-09-09, open 19.00, high/close 134.55, low 19.00.
- Calendar gap: 98 days; close-to-close change: +608.16%.
- The EGX notice dated 2026-09-08 states that the temporary suspension was lifted and trading resumed from that session through the automated order-acceptance system for unlisted securities, for three months. This is a material market-regime change, not evidence that a conventional listed-market daily return can be treated as an ordinary investable return.
- SUCE is already covered by research exclusion `SUCE-special-acceptance-regime-2026-09-08` for 2026-09-08 through 2026-12-24. Keep that quarantine. Do not retroactively adjust prices from this notice.

Reference: https://www.mubasher.info/markets/EGX/stocks/SUCE/announcements
Secondary contemporaneous coverage: https://www.youm7.com/story/2026/9/8/7539585

### WATP — long absence and suspicious OHLC observations

- The series jumps from 2020-12-02 to 2022-06-13: 558 calendar days.
- The 2022-06-13 bar is open 1.00, high 3.91, low 1.00, close 3.91, volume 26,884. This produces an unusually wide intraday envelope compared with the immediately preceding close of 3.80.
- A later gap from 2022-12-19 to 2023-10-04 is 289 days, with repeated 3.91 closes.
- On 2026-11-30, the bar carries previous-close proxy 24.15, high 250.00, low 24.16, close 180.00, volume 9,853. The `o` value is not the actual session open and must not be compared with the day's low/high. The close is +645.34% versus the preceding observed close (2026-11-23: 24.15); the following observed close on 2026-12-02 is 71.11. The discontinuity remains quarantined for source reconciliation, but this bar is not evidence of an OHLC-envelope violation.
- The 2026-11-30 window is already quarantined in the research-exclusion register from 2026-11-30 through 2026-12-14. Retain it. The earlier 2022 bar and long historical gaps require source-vendor reconciliation before any further exclusion or correction is approved.

### IRON — long data interruption

- The series jumps from 2021-12-12 (close 3.88) to 2022-08-21 (close 4.07): 252 calendar days.
- Subsequent observations resume at 2022-08-24 and are spaced much more regularly.
- This is a coverage interruption, not proof that the close-to-close change represents a tradable holding-period return. Existing interbar-gap guard should continue to exclude any signal path crossing it.

### SAIB — sparse and stale observations

- Only 240 observations are present across the full 2019-01-02 to 2026-12-24 index window.
- Inspected gaps include 166 days (2019-04-09 to 2019-09-22), 131 days (2024-06-26 to 2024-11-04), 108 days (2020-06-08 to 2020-09-24), and 102 days (2020-02-27 to 2020-06-08).
- Multiple widely separated records repeat close 2.11 and high 2.53. This is consistent with a sparse/illiquid or incomplete series; it is not sufficient evidence to reconstruct missing sessions.
- Retain the strict interbar-gap guard. Do not forward-fill or synthesize bars.

## New simulation safeguard

Important data-contract detail: the source `o` field is explicitly treated by the existing normalizer as a **previous-close proxy**, not the actual session open. It must therefore not be compared with the current session low/high envelope.

The portfolio simulation now checks that this previous-close proxy is finite and positive on every bar in a signal path. A path containing a missing, non-finite, or non-positive proxy receives the `invalid_open_proxy` flag and is excluded from the screened baseline and sensitivity variants. The unscreened diagnostic variant remains available so the raw impact is visible. The normalizer already validates the high/low/close envelope; this new check does not alter those rules and does not rewrite any source price.

## Latest source-pipeline finding — missing previous-close proxy

The full-universe run on commit `9ad77ceba8f03e9bb37ce4457f5c0f4ddad9d553` completed successfully (validation run 51999069397; deployment run 51999069433). Its portfolio artifact records 27 signal paths with a missing/non-positive previous-close proxy, across 12 tickers. All 27 are in the final 2026 sessions and map to dates 2026-12-22 through 2026-12-24. The source chart files show `o: null` on those bars while high, low, close and volume are populated.

The root cause was traced to the legacy archive builder: `exchange_bars()` deliberately sets exchange-bulletin `o` to null because the bulletin does not provide a session open, while `build_name()` copied that null into the chart store. The chart store's `o` field is used as a previous-close proxy, so for a non-first accepted bar the correct proxy is the prior accepted close—not a fabricated session open.

A source-pipeline correction has now been committed to the legacy data repository:
- Builder fallback: https://github.com/sayedyehia1994-collab/egx-screener-site/commit/c022f208c9642314d11fc0b27868ebc258b57882
- Regression test: https://github.com/sayedyehia1994-collab/egx-screener-site/commit/1e878d9eb9df34fb05ac8f019d210797d078ba4d
- Daily refresh workflow now runs that regression test before refreshing: https://github.com/sayedyehia1994-collab/egx-screener-site/commit/f1c603456f6fc9d60387307538f841908ebddd73

The correction fills only missing proxy values from the prior accepted close; it does not change high, low, close, volume, or claim to recover the actual open. The first accepted bar for a ticker remains null because no prior close exists. The new regression test and workflow hook are committed but have not yet been executed by the legacy repository's next refresh run. The EGX Intelligence validation artifact therefore still reflects the pre-fix source snapshot; the corrected data must be produced by the next successful refresh and then re-imported/retested before this issue can be closed.

## Interpretation and next work

1. Preserve all raw observations and the current research quarantines.
2. Use the invalid previous-close-proxy flag to prevent paths with missing proxy values from entering screened portfolio results.
3. Reconcile WATP's 2022 and 2026 records with the original exchange/vendor feed before changing the event register.
4. Seek a more complete source for SAIB before using it in a historical investable universe.
5. Keep SUCE outside normal listed-market signal evaluation while the special acceptance regime applies.
6. Do not enable BUY or claim a validated strategy edge from these diagnostics.

This review does not certify vendor adjustment basis, corporate actions, point-in-time listing universe, liquidity, or executable prices.


### CI verification update — 2026-12-26

The legacy proxy regression test has now executed successfully inside the EGX Intelligence validation workflow: [validation run 51999555758](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/51999555758), including the step “Test legacy archive previous-close proxy fallback”. The matching Pages build and deployment also succeeded: [deployment run 51999555778](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/51999555778). The legacy repository's push-triggered guard also passed: [run 51999474171](https://github.com/sayedyehia1994-collab/egx-screener-site/actions/runs/51999474171).

This verifies the regression test and the platform integration, not a refreshed historical chart store. No legacy daily-refresh run has yet published chart data built with the corrected fallback. The 27-path finding therefore remains open pending a successful daily refresh, inspection of the affected ticker bars, and a new full-universe simulation artifact. Do not close the issue or increase the project completion percentage on the basis of CI alone.


### Additional proxy-ordering safeguard — 2026-12-26

A second-order issue was found while reviewing the builder: the archive removes isolated anomalous bars after constructing the series. If a missing proxy were filled before that removal, the next retained bar could inherit the close of a bar that was subsequently discarded. The builder now defers all missing-proxy fills until after the anomaly filter and derives each proxy from the previous retained close. Source-provided open values remain unchanged; the field remains a previous-close proxy when absent, never an inferred session open.

- Builder fix: https://github.com/sayedyehia1994-collab/egx-screener-site/commit/489c1cc81c0c9307b969dbfc187e5af767346224
- Regression test now includes an isolated anomalous bar and asserts the following retained bar references the preceding retained close: https://github.com/sayedyehia1994-collab/egx-screener-site/commit/63f2281c8084efbea97093937882a4318d668942

The expanded regression test has now passed in the full EGX Intelligence validation run [52000095688](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52000095688); the Pages deployment [52000095724](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52000095724) also succeeded, and the legacy repository guard [52000081229](https://github.com/sayedyehia1994-collab/egx-screener-site/actions/runs/52000081229) passed. The new full-universe portfolio artifact from that validation still reports 27 invalid previous-close-proxy signal paths, confirming that its chart-data input predates the corrected archive build. A successful daily refresh and a subsequent full-universe rerun are still required before the historical data issue can be closed.
