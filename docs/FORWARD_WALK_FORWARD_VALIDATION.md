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
