# Purged Combinatorial Validation Split Plan

## Scope

This module creates leakage-controlled combinatorial train/test splits for dated observations whose forward labels span more than one date. It is a validation utility, not a strategy evaluator, PBO estimator or production gate.

## Input contract

Each sample requires:
- `sampleId`: unique immutable row identifier;
- `signalDate`: date at which all signal features are known;
- `labelEndDate`: last date used to compute its forward outcome;
- optional `ticker` and other metadata.

All dates are strict ISO calendar dates. The label end cannot precede the signal date. Rows sharing a signal date remain in the same chronological group.

## Split construction

- Partition unique signal dates into contiguous chronological groups, balanced by date count.
- Enumerate every combination of `nTestGroups` held-out groups from `nGroups`.
- This is combinatorial cross-validation, not a forward-only walk-forward simulation: training may include groups later than a selected test group. It is intended as a PBO research primitive only, never as a deployment-performance estimate.
- For each selected test group, form an inclusive test window from its earliest signal date through the latest label end date.
- Merge overlapping test windows.
- Purge any non-test sample whose full `[signalDate,labelEndDate]` interval overlaps a test window.
- Apply a calendar embargo after each test window; training samples whose signal date falls within the embargo are excluded.
- Return exact sample IDs for train, test, purged and embargoed rows, plus per-split leakage checks.
- Reject duplicate IDs, impossible dates, invalid settings and split counts above the configured resource cap before allocating combinations.

## Important statistical limits

The splitter is intentionally conservative: test windows extend through the latest label end date in each selected group. It does not compute returns, compare strategies, estimate PBO or DSR, correct for ticker clustering, or validate the quality of the source data. A future PBO implementation must still prove a complete common-sample matrix across the full prospective trial family, preserve all failed/abandoned trials, use defensible partitions and dependence controls, and keep the final holdout untouched until the protocol is frozen.

The already viewed 2024–2026 period is not an untouched holdout. This module does not change that status.

## Reproducibility

Run the synthetic contract tests:

```bash
node --check scripts/purged-combinatorial-validation.mjs
node scripts/test-purged-combinatorial-validation.mjs
```

For a real input file containing a `samples` array:

```bash
node scripts/purged-combinatorial-validation.mjs --input path/to/samples.json --groups 6 --test-groups 2 --embargo-days 5 --out /tmp/egx-purged-splits.json
```

Output is research-only and must not be interpreted as a strategy ranking or production approval.


## Prospective trial-family binding

`buildTrialFamilyPurgedSplits(registry, matrix, options)` is the only supported bridge from a prospective common-sample return matrix into CPCV. It first reruns the registry/matrix audit, rejects stale registry heads, mismatched family columns, incomplete results, and any sample outside the preregistered validation window, then builds chronological purged/embargoed splits over the matrix observation IDs. The split plan carries the exact trial IDs and data/universe fingerprints so downstream calculations can align each observation's `returnsByTrial` columns without inventing samples. It remains a split-plan artifact only: PBO/DSR are null, and holdout access is not authorized.


## Automated trial-family CPCV artifact

The validation workflow invokes the trial-family bridge after the return-matrix audit and uploads `egx-trial-family-cpcv`. With an empty prospective registry, it emits `no_prospective_trial_family_available` and no fabricated splits. If trials exist but the matrix is missing or fails its registry-bound readiness audit, the step fails closed. A valid matrix produces chronological purged/embargoed splits carrying exact trial IDs and source fingerprints. The central bundle includes this CPCV artifact as a required item; split plans still do not compute PBO/DSR.


## Cross-sectional concentration diagnostics

Each split now reports training ticker concentration and test-sample concentration by ticker, signal date and optional sector. Ticker labels are normalized by trimming and uppercasing for these diagnostic groups. Missing ticker/sector labels remain explicitly unclustered. These counts and largest-cluster shares make date/ticker/sector concentration visible, but they do not estimate effective independent sample size, correct confidence intervals, or establish cross-sectional independence. CPCV remains combinatorial rather than forward-only; use the separate ticker-held-out forward planner when testing transfer to instruments excluded from training.
