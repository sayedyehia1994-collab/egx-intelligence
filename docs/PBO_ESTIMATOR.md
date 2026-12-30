# Probability of Backtest Overfitting (PBO) Estimator

## Scope

The estimator computes a conditional Probability of Backtest Overfitting (PBO) diagnostic for one complete, prospectively registered trial family. It consumes a registry-bound common-sample matrix of periodic net returns and the existing purged/embargoed combinatorial split planner. It does not read development or holdout observations.

## Input requirements

- The prospective registry must pass its append-only integrity audit.
- The matrix must pass `auditTrialReturnMatrix`, bind to the exact registry head, and include every registered trial column on every common observation.
- All trials must have completed results and consistent preregistered validation window, primary metric, costs, data snapshot, universe and `protocol.pbo` configuration (`nGroups`, `embargoDays`, `maxSplits`). Runtime overrides are rejected unless they exactly match the configuration hashed before results are observed.
- Invalidated family members block estimation; they cannot be silently removed or treated as valid return series.
- Matrix `primaryMetric` must be `mean_net_return`; returns must be periodic, net of costs, denominated in EGP, with declared daily, weekly or monthly frequency.
- Exactly one portfolio-return observation is allowed per period. Duplicate signal dates and overlapping return intervals are rejected. Event-level ticker observations must first be transformed into a defensible portfolio-period return series under a separately documented weighting and execution policy; the estimator will not invent one.
- At least four unique periods and two registered trials are required. The number of chronological groups, calendar-day embargo and split cap are fixed in each trial registration before results are observed; exactly half of the groups are test groups in each symmetric split.

## Calculation

1. Read the immutable `protocol.pbo` configuration from every registered family member, reject missing or inconsistent settings, and create all symmetric combinations of half the chronological groups as test groups; the other half are candidate in-sample observations.
2. Reuse the registry-bound CPCV planner, including its label-interval purging and embargo. If any split is ineligible or has a leakage violation, the full estimate fails closed.
3. Score every trial in each in-sample and out-of-sample partition using the arithmetic mean of periodic net returns.
4. Select the highest in-sample mean. Exact selection ties resolve by ascending trial ID for deterministic reproducibility.
5. Rank all trials by out-of-sample mean ascending. Exact ties receive average ranks. The selected trial's relative rank is its average rank divided by (number of trials + 1).
6. Compute the rank logit `log(relativeRank / (1 - relativeRank))`. A split is an overfit event only when this logit is strictly below zero (relative rank below 0.5).
7. PBO is the fraction of symmetric splits classified as overfit events.

## Interpretation and limits

- PBO is conditional on the completeness of the recorded search family. Unregistered or undocumented researcher degrees of freedom are not corrected.
- CSCV/PBO is a selection-bias diagnostic, not a forward-only deployment-performance estimate. The separate forward-only walk-forward engine remains necessary.
- The arithmetic mean return is the preregistered ranking metric here; Sharpe, utility, drawdown and other metrics are not substituted post hoc.
- A low PBO does not prove profitability, statistical significance, execution feasibility, or future persistence.
- The split outcomes are dependent; the raw split fraction is not a conventional independent-sample confidence interval or p-value.
- This module does not calculate DSR. DSR needs a separately validated Sharpe-ratio estimator, effective independent trial count and defensible return-distribution assumptions.
- The already viewed 2024–2026 period is not an untouched holdout. The estimator cannot grant holdout access or production eligibility.
- No EGX dataset is loaded by the synthetic tests. The current prospective registry is empty, so the CI artifact reports PBO as null. The PBO artifact is also a required input to the central research bundle; the bundle surfaces its estimand and emits an explicit quality warning when no estimate is available. Synthetic bundle tests run even while historical source-rights gates keep the full-universe research stages withheld.

## Reproducibility

```bash
node --check scripts/pbo-estimator.mjs
node scripts/test-pbo-estimator.mjs
node scripts/pbo-estimator.mjs --registry data/research/experiment-trial-registry.json --matrix data/research/trial-return-matrix.json --out /tmp/egx-pbo-estimate.json
```
