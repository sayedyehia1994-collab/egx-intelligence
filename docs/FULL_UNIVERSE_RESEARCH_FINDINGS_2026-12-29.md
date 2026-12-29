# Full-universe research findings — 29 December 2026

This review inspects completed GitHub Actions artifacts from the full validation run on
`a666b8e6535f66b5ea9a12b282640c1a3413f02e`. The reports are research diagnostics from the
legacy reference dataset (`egx-screener-site`), not live or licensed production data. The
results are not recommendations or approved trading rules.

## Technical factor study

- 264 ticker files loaded; 246 usable tickers; 17 short histories; 1 blocked ticker.
- 395,775 valid bars; 346,033 factor observations; 1 invalid bar.
- 66 feature × horizon primary holdout two-way ticker/date-block bootstrap tests were available.
  Fourteen nominal p-values were below 0.05, but **zero** survived the Benjamini–Hochberg
  false-discovery-rate correction.
- The separate event-quarantined robustness family also had 66 available tests and zero
  FDR passes. It is a changed sample and cannot replace primary inference.
- The temporal-block permutation diagnostic is explicitly retrospective/method-comparison
  only: 33 tests available and 33 unavailable under the configured feasibility gates. It is
  not accepted as confirmatory evidence.
- No independent untouched second holdout exists; 2024–2026 had already been inspected.

**Decision:** no individual technical factor is statistically cleared for a production signal.

## Multi-factor and interaction diagnostics

The multi-factor robustness report explicitly returns:
`No candidate is approved as a BUY signal or production forecast.`

The top validation-ranked three-factor candidate (momentum20 + RSI14 + volume acceleration)
has a gross average return of 1.6159% across 8,529 observations, but only 47.53% positive
observations, a 10th-percentile return of -7.0194%, and a worst observed return of -46.6292%.
The diagnostic period was previously viewed, candidate selection remains exploratory, and
costs, point-in-time universe, corporate-action basis and execution are not certified.

The top factor-interaction diagnostic (ATR% × 20-bar volatility) shows a 1.4204 percentage-point
validation high-high versus low-low spread, but this is still exploratory and comes from a
previously inspected period. It does not override the factor study's zero FDR discoveries or
the explicit no-approval decision.

## Long-only strategy candidate lab

The strategy candidate lab evaluated 24 configurations across three long-only candidate
families. Every configuration had negative gross price-only expectancy and profit factor below
1:

| Candidate family | Configurations | Expectancy range | Best profit factor |
|---|---:|---:|---:|
| Trend pullback | 8 | -0.7303% to -0.6024% | 0.644 |
| Volume breakout | 8 | -1.1051% to -0.9003% | 0.549 |
| Trend reclaim | 8 | -0.7803% to -0.6603% | 0.643 |

The simulation uses next available traded-bar close entry, stop-first same-bar handling, one
position per ticker, and gross price-only returns without brokerage or platform fees. These
results reject the current candidate definitions; they do not prove every possible long-only
strategy is unprofitable. No short-selling strategy is included or permitted.

## Event study and corporate actions

The issuer event-study artifact reports 38 registered events, 37 with explicit dates, **zero
analyzable events**, 33 quarantined events, 5 unavailable events, 4 reference-price-only
quarantined events, 8 unresolved price-basis events, and 11 overlapping registered event
windows. Aggregate event-study results are empty. The principal blockers remain byte-level
primary evidence provenance, event timing, confounders and price-basis reconciliation.

The independent corporate-actions audit reports 7 events, 0 adjustment-ready events, and
automatic adjustment disabled. A separate capital-increase basis audit has no same-session
price archive for its two reviewed cases (archive ends 2026-12-27 while required session is
2026-12-28).

## Technical parity and freshness

The technical parity artifact compares 299 screener rows for 2026-12-28 against a chart archive
whose last date is 2026-12-27:
- 262 histories are stale relative to the required session.
- 36 ticker files are missing; 1 history is blocked.
- 0 rows have same-as-of source prices, so there are no valid indicator parity comparisons.
- Indicator MAE/correlation statistics are therefore unavailable, not zero-error results.

**Decision:** do not claim technical indicator parity until same-session source prices are
available and matched. The archive's 2026-12-27 data cannot certify a 2026-12-28 screener
snapshot.


## Capital-constrained portfolio simulation sensitivity

The central portfolio simulation is long-only, unlevered, and uses a hypothetical EGP 1,000,000
starting capital, up to 10 positions, 10% target slots, next available traded-bar close entries,
and five subsequent ticker-traded bars for exits. It does not include dividends or a verified
EGX total-return benchmark.

On the 2023 validation year, the baseline at 25 basis points per side reports +19.5576% return,
-22.267% maximum drawdown, and 1.1218 profit factor. But the same run changes materially under
data-quality sensitivities:
- Excluding extreme-move windows: -2.6150% return and 0.9824 profit factor.
- Excluding both stale paths and extreme-move windows: +0.3316% return and 1.0022 profit factor.
- At 50 basis points per side, the baseline is -4.4640%; excluding extreme windows is -22.0078%.

The 2024–2026 diagnostic return is not an independent holdout and is unusually sensitive to
large individual ticker moves. At 25 basis points, its baseline is +139.2470%, but the
extreme-window exclusion variant is +37.8906%; at 50 basis points, the combined stale-plus-
extreme exclusion variant is -32.2087%. These are sensitivity results, not evidence of
reproducible forward performance.

## Central research orchestrator

The central bundle loaded all 15 required research artifacts and completed with
`complete_research_bundle_not_strategy_approval`. Its explicit decision fields are:
- production eligible: false;
- BUY signals authorized: false;
- short selling authorized: false;
- leverage authorized: false;
- automation authorized: false;
- untouched holdout available: false.

The orchestrator repeats the unresolved blockers: corporate-action adjustment readiness is zero,
same-session technical parity is unavailable, ticker membership is not point-in-time, and
market-data rights are not certified. The bundle's completeness means all configured reports
were assembled; it does not mean the platform is production-ready.


## Audited financial-statement arithmetic samples

The central bundle also produced four source-grounded FY2025 audited-statement reconciliation
samples: BONY (standalone), ETRS, FWRY and TMGH (consolidated). The dashboard index reports
18 arithmetic checks passed, with zero review items, zero unavailable items, and no reported
errors. The checks cover the balance-sheet equation, cash-flow cash bridge, and selected
operating-cash-flow reconciliations.

This is a useful validation of the accounting extraction/reconciliation path for these four
issuer-period samples only. It is not a full audit of the companies, a fraud screen, a valuation,
or proof that every disclosed figure is economically correct. The dashboard itself explicitly
treats the results as arithmetic diagnostics.

## Overall operating gate

Keep all outputs in research-only mode. Do not promote factor rankings, interaction rankings,
strategy candidates, event studies, or technical parity into BUY signals, forecasts, automatic
corporate-action adjustments, or production claims. The next material blockers are:
1. licensed same-session market prices and a point-in-time ticker universe;
2. original issuer/EGX document bytes and independently reproducible SHA-256 evidence;
3. official session-calendar and event-time resolution;
4. corporate-action price and volume basis reconciliation;
5. a genuinely untouched forward validation period with realistic costs and capacity limits.


## Additional chronological factor discovery — validation run 52490739865

A later full validation execution on research branch commit `3880946753d5434c575bc363f1dbb74910781a1e` completed the dedicated chronological factor-discovery step and uploaded artifact `egx-factor-discovery-report` (artifact ID `18131337384`). The enclosing validation job was still running subsequent diagnostics when this note was prepared; this section records only the completed artifact, not a completed full workflow.

- Dataset: 264 ticker files, 345,423 factor observations, 2019-01-02 through 2026-12-27.
- Protocol: development 2019–2022, validation 2023, diagnostic holdout 2024–2026; quintile cutoffs are learned on development data and frozen; entry is the next available ticker-traded-bar close and outcome is the close after five subsequent ticker-traded bars.
- The baseline forward gross price-return mean is 0.7028% in development, 1.3846% in validation, and 0.9633% in 2024–2026; the non-overlapping holdout subset mean is 1.0107%. The median return is 0% in all these partitions, so the positive means should not be read as a typical trade outcome.
- The strongest training-ranked feature, 20-bar volatility, has a +1.4249 pp development top-vs-bottom quintile spread and +1.5501 pp validation spread, but its holdout spread falls to -0.0234 pp.
- RSI14 has a +0.3882 pp holdout spread but a -0.9469 pp validation spread; momentum20 has a +0.3784 pp holdout spread but a -2.2281 pp validation spread. Their direction changes across partitions are not stable evidence.
- The 12-feature discovery report applies no multiple-testing correction. Forward observations overlap and cluster by ticker; the surviving-ticker universe creates survivorship bias; price returns are gross and corporate-action adjusted total returns and executable liquidity are not validated.
- Feature lookbacks are ticker-bar counts, not fixed calendar periods. For the 20-bar core window, p99 calendar span is 82 days and maximum 1,440 days; for the 200-bar SMA window, p99 is 793 days and maximum 2,489 days. There are 70,102 observations with a greater-than-five-day interbar gap. This can make nominally identical features represent materially different calendar histories across securities.

**Decision:** this second diagnostic does not establish a stable factor. Do not promote any feature, threshold, ranking or factor combination to a production signal. The 2024–2026 period is already inspected elsewhere in the research program and must not be described as a pristine untouched holdout.

### Holdout read-through for the three long-only candidate families

The same run's strategy-candidate artifact (ID `18132750836`) reports negative average gross price return and profit factor below 1 in every evaluated configuration, including the best 2024–2026 candidate within each family:

| Candidate family | Best holdout average price return | Best holdout profit factor | Configuration |
|---|---:|---:|---|
| Trend pullback | -0.5619% | 0.6682 | target 3%, stop 2%, 5 ticker bars |
| Volume breakout | -0.9578% | 0.5273 | target 3%, stop 2%, 5 ticker bars |
| Trend reclaim | -0.6105% | 0.6630 | target 3%, stop 2%, 5 ticker bars |

These are candidate-family diagnostics, not approved strategies. They remain gross of fees/slippage and inherit the dataset, survivorship, price-basis and holdout-contamination limitations above. No short-selling configuration is tested or authorized.
