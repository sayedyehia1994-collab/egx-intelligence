# Forward-Only Walk-Forward Validation Split Plan

## Purpose and boundary

This module adds a chronological walk-forward split planner alongside the existing purged combinatorial cross-validation (CPCV) utility. CPCV deliberately permits training groups later than a selected test group and is therefore not a deployment-style forward simulation. Walk-forward folds are explicitly defined by the caller and prohibit future-to-past training.

The planner only assigns sample IDs to train, test, purged and embargoed sets. It does not fit a model, tune parameters, calculate predictions or returns, estimate confidence intervals, or produce a performance claim.

## Input contract

Each sample requires:
- a unique `sampleId`;
- strict ISO calendar `signalDate`, when all features for the observation are known;
- strict ISO calendar `labelEndDate`, the last date used to calculate its forward outcome;
- optional `ticker` metadata.

Each fold requires:
- `trainStartDate` and `trainEndDate`;
- `testStartDate` and `testEndDate`;
- optional unique `foldId`.

The caller may define expanding windows (stable train start, increasing train end) or rolling windows (both train boundaries advance). Test windows must be strictly chronological and non-overlapping. Each fold must satisfy trainStart <= trainEnd < testStart <= testEnd.

## Leakage controls

1. Candidate training observations must have signal dates inside the fold's declared training window. No row after trainEndDate can enter training.
2. A training label whose inclusive interval reaches or crosses testStartDate is purged.
3. A configurable calendar-day embargo is applied before testStartDate. Remaining training observations whose labelEndDate is within that pre-test embargo are excluded.
4. Test observations are selected only by signalDate within the declared test window. Their outcomes may mature after testEndDate; the reported testLabelEndDate makes this explicit.
5. The emitted leakage check verifies every admitted training label ends strictly before the exclusive embargo cutoff and every training signal precedes the test.

The planner keeps ticker rows distinct through their immutable sample IDs. It does not claim cross-sectional independence or adjust statistical uncertainty for ticker clustering.

## Example

```js
import { buildForwardOnlyWalkForwardSplits } from "./forward-walk-forward-validation.mjs";

const plan = buildForwardOnlyWalkForwardSplits(samples, {
  embargoDays: 5,
  folds: [
    { foldId: "wf_001", trainStartDate: "2020-01-01", trainEndDate: "2022-12-31",
      testStartDate: "2023-01-01", testEndDate: "2023-06-30" },
    { foldId: "wf_002", trainStartDate: "2020-01-01", trainEndDate: "2023-06-30",
      testStartDate: "2023-07-01", testEndDate: "2023-12-31" }
  ]
});
```

## Statistical and operational limits

- A split plan is not a walk-forward model run: no training algorithm, hyperparameter selection, feature fitting or prediction is executed.
- Repeated test windows must not be used to tune and then report the same folds as independent final validation.
- The final holdout must remain untouched and be separately governed; the previously viewed 2024–2026 period is not an untouched holdout.
- The embargo is expressed in calendar days, not EGX trading sessions. A future session-aware embargo requires an authoritative, rights-cleared exchange calendar.
- Forward outcome maturity can cross later fold boundaries. Such observations remain test rows in their original fold and are not eligible for later training until their label and embargo windows have elapsed.
- No EGX data is loaded. Tests use synthetic observations only. Source permissions, point-in-time universe identity, corporate-action basis, liquidity and realistic costs remain independent prerequisites.
- No PBO/DSR, p-values, multiple-testing correction, predictive edge, strategy profitability, BUY signal, short-selling, leverage, execution or production eligibility is produced.

## Reproducibility

```bash
node --check scripts/forward-walk-forward-validation.mjs
node scripts/test-forward-walk-forward-validation.mjs
```


## Held-out ticker forward validation

The separate `scripts/ticker-holdout-validation.mjs` planner answers a different question from the time-only walk-forward and CPCV splitters: can a model trained on other instruments, using only earlier observations, be evaluated on instruments excluded from that fold's entire training set?

Each sample must also carry a non-empty ticker identifier. Ticker identifiers and fold `testTickers` are trimmed and normalized to uppercase before matching, so case or surrounding whitespace cannot bypass the holdout. Each fold declares `testTickers` plus chronological train and test windows. Every training sample belonging to a held-out ticker is excluded, including samples dated before the test window. Training labels that reach the test start are purged, and a configurable pre-test calendar-day embargo is applied. A fold is ineligible if any requested held-out ticker has no test observations.

This is a stricter cross-instrument transfer test, not a replacement for ordinary time-series validation. It can reveal whether a signal depends on ticker-specific patterns, but it does not prove future performance on the full EGX universe. Shared dates, sectors, common news, market-wide shocks and macro conditions still create cross-sectional dependence; statistical inference requires date/sector-aware clustering or block resampling. The split planner itself does not fit models or estimate performance.

Example:

```js
import { buildTickerHoldoutWalkForwardSplits } from "./ticker-holdout-validation.mjs";

const plan = buildTickerHoldoutWalkForwardSplits(samples, {
  embargoDays: 5,
  folds: [{
    foldId: "unseen-instruments-2025",
    trainStartDate: "2020-01-01",
    trainEndDate: "2024-12-31",
    testStartDate: "2025-01-01",
    testEndDate: "2025-12-31",
    testTickers: ["COMI", "EAST"]
  }]
});
```

The caller must supply point-in-time-valid samples and a justified ticker holdout design. Ticker identity changes, delistings, ticker reuse, survivorship bias and corporate actions remain upstream data-contract concerns. Current tests use synthetic fixtures only; no market data or source permissions are involved.

Each fold also reports test-sample concentration by signal date and, when supplied, by sector. It flags test observations whose forward-label interval overlaps a later fold's test window. These are dependence diagnostics, not corrected effective sample sizes, confidence intervals or evidence of independence. Sector labels must be point-in-time valid; missing sector labels are reported as unclustered. The planner uses indexed sample lookup to avoid repeated full-array scans.

Reproduce with:

```bash
node --check scripts/ticker-holdout-validation.mjs
node scripts/test-ticker-holdout-validation.mjs
```
