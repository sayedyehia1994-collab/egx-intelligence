# Lookback and Coverage Sensitivity Results — 27 Dec 2026

## Status

Research-only. The full-universe run completed successfully on PR46 head `e904809e024ab4781b6aa59805fdfd0f0f1dda7b` (GitHub Actions run [596](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52122042335)). The machine-readable source for this report is artifact `egx-coverage-sensitivity-report`, artifact ID `17980784835`.

No quality threshold is approved for production, trade eligibility, forecasts, or BUY signals.

## Dataset and protocol

- Legacy archive: `sayedyehia1994-collab/egx-screener-site`; as-of 24-Dec-2026.
- 264 ticker files; 345,182 observations; 247 tickers with usable 200-bar histories; 18 short-history tickers; zero invalid observations in this factor sample.
- Development: 2019–2022. Validation ranking: 2023. 2024–2026: previously viewed diagnostics, **not** an untouched holdout.
- Factor cutoffs remain frozen at the unfiltered development-cohort 60th percentile. No per-filter refitting.
- Entry: next available ticker-traded-bar close. Exit: close after five subsequent ticker-traded bars.
- Returns are gross price-only, before fees and slippage.
- Non-overlap diagnostic selects one observation per six ticker bars.
- Shared-index density is calculated against legacy archive date slots, not an official EGX trading calendar.

## Signal lookback quality

| Measurement | p50 | p95 | Maximum |
|---|---:|---:|---:|
| 20-bar calendar span | 29 days | 40 days | 1,440 days |
| 20-bar maximum interbar gap | 4 days | 10 days | 665 days |
| 200-bar calendar span | 302 days | 439 days | 2,489 days |
| 200-bar maximum interbar gap | 8 days | 16 days | 665 days |

In the full 345,182-observation sample, 70,092 observations have a 20-bar maximum interbar gap greater than five days; 6,489 exceed ten days. These statistics show that a fixed bar-count lookback can represent very different calendar periods. They do not identify an official missed trading session.

## Validation retention

| Filter | 2023 observations retained | Share retained | Tickers retained |
|---|---:|---:|---:|
| No filter | 50,335 | 100.0% | 226 |
| 20-bar max gap <=10 days | 49,547 | 98.4% | 224 |
| 200-bar max gap <=10 days | 43,337 | 86.1% | 200 |
| Trailing-200 shared-index density >=90% | 42,984 | 85.4% | 190 |
| Combined 20-bar gap <=10 and 200-bar gap <=20 | 45,914 | 91.2% | 208 |

## Same-candidate comparison

The following rows track the same momentum + RSI + volume candidate using the frozen development cutoffs. The non-overlapping results are included to reduce, but not eliminate, repeated-signal dependence.

| Filter | 2023 non-overlap n | 2023 avg gross return | 2024–2026 diagnostic non-overlap avg |
|---|---:|---:|---:|
| No filter | 1,447 | +1.8366% | +1.1920% |
| 20-bar max gap <=5 days | 1,270 | +1.9476% | +1.1098% |
| 20-bar max gap <=10 days | 1,437 | +1.8802% | +1.2159% |
| 20-bar span <=35 days | 1,288 | +1.8946% | +1.1938% |
| 200-bar max gap <=10 days | 1,314 | +1.7835% | +1.2605% |
| 200-bar max gap <=20 days | 1,366 | +1.8209% | +1.2452% |
| Shared-index density >=50% | 1,402 | +1.7949% | +1.2777% |
| Shared-index density >=75% | 1,361 | +1.7893% | +1.2496% |
| Shared-index density >=90% | 1,312 | +1.8686% | +1.2649% |
| Combined 20-bar gap <=10 and 200-bar gap <=20 | 1,365 | +1.8294% | +1.2387% |

For comparison, momentum + volume has an unfiltered 2023 non-overlap average of +1.4976% and a previously viewed diagnostic average of +1.4443%. Under the 20-bar gap <=5 filter these become +1.6013% and +1.0461%; under density >=90%, +1.5495% and +1.1763%. The direction of change therefore depends on the candidate and period.

## Interpretation

1. Irregular bar spacing is material and should remain visible as a data-quality attribute. A nominal 20-bar indicator is not reliably a 20-session or one-month measure across this archive.
2. Filtering can improve some 2023 averages modestly, but it reduces the sample and ticker coverage. The stricter 200-bar and density filters remove roughly 14–15% of validation observations and reduce the ticker count materially.
3. The 2024–2026 diagnostics do not show a consistent, candidate-independent uplift. The apparent improvements are small, mixed, and exposed to multiple-comparison selection.
4. Do not choose a production threshold from this experiment. Keep the measurements as diagnostic metadata for future research; do not convert them into hard trade gates.
5. A future validation must use a genuinely untouched period or a properly pre-registered walk-forward design, and must independently address corporate actions, dividends, costs, liquidity, and point-in-time universe membership.

## Limitations

- The shared-index slot set is a proxy, not an authoritative exchange calendar; absence from it does not prove no trade or a missed print.
- The legacy archive has no verified point-in-time universe and carries survivorship risk.
- Corporate-action adjustment basis and dividends are not independently validated.
- Fees, slippage, executable liquidity, and capacity are not included.
- 2024–2026 were previously viewed in earlier research and cannot be described as out-of-sample.
- Fourteen predeclared filter variants were compared without a multiple-testing correction or probability calibration.
- Raw observations were not modified, forward-filled, or deleted.
