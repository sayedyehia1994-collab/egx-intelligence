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
- On 2026-11-30, the bar is open 24.15, high 250.00, low 24.16, close 180.00, volume 9,853. The open is below the reported low, so the OHLC envelope is internally inconsistent. The close is +645.34% versus the preceding observed close (2026-11-23: 24.15); the following observed close on 2026-12-02 is 71.11.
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

## Interpretation and next work

1. Preserve all raw observations and the current research quarantines.
2. Use the invalid-OHLC flag to prevent impossible bars from entering screened portfolio results.
3. Reconcile WATP's 2022 and 2026 records with the original exchange/vendor feed before changing the event register.
4. Seek a more complete source for SAIB before using it in a historical investable universe.
5. Keep SUCE outside normal listed-market signal evaluation while the special acceptance regime applies.
6. Do not enable BUY or claim a validated strategy edge from these diagnostics.

This review does not certify vendor adjustment basis, corporate actions, point-in-time listing universe, liquidity, or executable prices.
