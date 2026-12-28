# Technical factor block-permutation design

## Status and scope

This document specifies a research-only temporal placebo test. It is a design and feasibility gate, not a completed statistical result. No p-values, confidence intervals, factor approvals, BUY signals, production changes or trading permissions are created by this document.

The currently inspected 2024-2026 period is not an untouched holdout. Any implementation and run on that period must be labelled retrospective diagnostic only. A genuinely confirmatory result requires a future period that has not been inspected, with the features, horizons, costs, exclusions, block rules, statistic and multiplicity family frozen before that period begins.

## Null being challenged

For a given feature and future ticker-bar horizon, the observed statistic is the top-minus-bottom development-cutoff quintile mean of gross close-to-close forward returns. The placebo null asks whether the observed alignment between the feature panel and subsequent returns is unusual relative to alignments created by reassigning whole calendar-session feature blocks within the same year.

This is a temporal-displacement placebo, not an exact randomization test: financial time series are not exchangeable by construction, and moving blocks can still interact with non-stationarity. Results must be described as block-permutation empirical tail areas, not as proof of causality.

## Block construction

1. Use the existing chronological holdout partition and evaluate each calendar year (2024, 2025, 2026) separately before pooling.
2. Define the common calendar-session block length as `L = max(20, horizon + 1)` exchange sessions. This keeps each permuted feature block longer than the forward-return horizon and at least as long as the existing primary dependence block.
3. Partition each year into complete, contiguous, non-overlapping blocks of L exchange sessions. Drop the trailing incomplete block and report the dropped sessions.
4. For each replicate and each year, permute the complete feature blocks among that year's target blocks. Apply the exact same block permutation to every ticker and every feature in that replicate. Do not permute returns.
5. Within a block, retain the original relative exchange-session offset. A feature value can be paired only with the same ticker and exact source session; do not forward-fill, back-fill, interpolate or substitute a nearby ticker bar.
6. Keep each target return label entirely within its original calendar year. The feature source block and target return block must both be within that same year.
7. Preserve the original development-period quintile cutoffs. Do not recompute cutoffs from holdout or permuted data.

Using a shared calendar-block permutation retains the cross-sectional feature relationships observed on each source date and preserves within-block ordering. It also preserves the return panel and its overlapping-label dependence because returns are never shuffled. Dependence across block boundaries is not preserved; the block-length sensitivity and limitations must be reported.

## Common-support rule

A different permutation must not silently change the ticker/date population being compared. Before calculating the observed or permuted statistic, construct a common-support sample for each feature/horizon/year: retain a target ticker/session row only when its return label is valid and that ticker has a finite feature at the matching relative session in every complete source block that could be assigned to that target block.

Calculate both the observed aligned statistic and every permuted statistic on this same common-support sample. Report raw holdout observations, common-support observations, retained percentage, ticker count, block count and dropped tail sessions. If common support retains less than 80% of the original eligible observations, or fewer than 20 tickers, mark that feature/horizon/year unavailable rather than relaxing the rule after seeing results.

This rule may be conservative for sparse tickers. That is intentional: sample composition must not vary with the permutation. Report the support loss by ticker and do not silently replace missing feature values.

## Feasibility and horizon limits

The number of complete blocks is `floor(yearSessions / L)`. Require at least eight complete blocks in every included year. If any year has fewer than eight, the pooled test for that horizon is unavailable. The current legacy `chart-data-index.json` (as-of 2026-12-27) contains 242 sessions in 2024, 242 in 2025 and 239 in 2026. Applying the rule above gives these complete-block counts in each year: horizons 1 and 5 (L=20): 12 / 12 / 11; horizon 20 (L=21): 11 / 11 / 11; horizon 60 (L=61): 3 / 3 / 3; horizon 120 (L=121): 2 / 2 / 1; horizon 250 (L=251): 0 / 0 / 0. Therefore, before measuring ticker-level common support, only 1-, 5- and 20-bar horizons pass the eight-block-per-year gate on the current index. This is a calendar feasibility result only; it does not establish that the common-support or minimum-ticker gates pass.

Do not shorten L to force long-horizon coverage. For unavailable horizons, retain the existing bootstrap and report that a block-permutation test was infeasible. A future longer untouched sample may make those horizons feasible.

## Replicates and statistic

- Use a deterministic, documented seed and at least 5,000 non-identity permutations when the permutation space is large enough.
- Enumerate all distinct permutations when the complete permutation space is smaller than the requested replicate count; never duplicate permutations and present them as independent.
- For each replicate, independently permute blocks within each year, using one shared permutation across all tickers for that year. Pool the year-level sums and counts only after calculating the same common-support statistic in each year.
- Report the observed spread, permutation median, 2.5th/97.5th percentiles of the placebo distribution, number of unique permutations, empirical two-sided tail area, and Monte Carlo resolution. These percentile bounds describe the placebo distribution, not a confidence interval for the economic effect.
- Center the two-sided comparison on the permutation median: `p = (1 + count(|T_perm - median(T_perm)| >= |T_obs - median(T_perm)|)) / (B + 1)`. Report the uncentered tail area as a diagnostic if the placebo median is materially different from zero.
- Do not interpret a small tail area as causal evidence. The test is a temporal-alignment diagnostic and remains sensitive to regime shifts, block boundaries and the limited number of independent years.

## Multiplicity and relationship to existing tests

Treat all feature/horizon combinations that pass the predeclared feasibility gate as one permutation testing family and apply Benjamini-Hochberg correction across that complete available family. Publish unavailable tests and their reasons; do not silently omit them from the report narrative.

Keep this permutation family separate from the existing two-way ticker-by-date-block bootstrap family. Do not select whichever method produces the smallest p-value, and do not merge p-values across methods. Report agreement and disagreement between the methods. The existing 10/20/40-session bootstrap sensitivity remains a sensitivity analysis, not an alternative primary result.

## Cross-horizon stability summary

The factor-lab report also emits `crossHorizonStability`, a descriptive summary for each feature across the predeclared ticker-bar horizons. It records both the available-horizon denominator and the number of horizons with positive validation, primary holdout and event-quarantined holdout spreads; median spread across available horizons; and the primary/event-quarantined two-way-bootstrap FDR pass counts, with per-horizon values retained for audit. This matters because the 250-bar validation sample is unavailable under the no-cross-partition-label rule.

This is a stability diagnostic, not a new ranking, feature-selection rule, independent test family or substitute for the per-horizon holdout inference. A feature with positive spreads across several horizons can still fail the two-way bootstrap FDR gate; correlated horizons are not independent replications. Do not promote a factor to production based on this summary.

## Implemented preflight (research code only)

The first executable stage is implemented in `scripts/technical-factor-lab.mjs` as `buildTemporalPermutationPreflight`. It runs as part of the existing factor-lab report and writes a `temporalPermutationPreflight` section. It does not generate permutations or p-values.

For each year, feature and horizon it:
- builds complete non-overlapping calendar-session blocks using the frozen block length;
- considers only target observations with a valid forward return whose exit remains in the same calendar year and which are not hard-excluded;
- retains a target ticker/session only if that ticker has a finite feature value at the exact same within-block offset in every complete source block;
- reports raw and common-support observations, retention, eligible/supported ticker counts, complete blocks, trailing dropped sessions, and per-ticker attrition;
- marks a case unavailable if any of the 8-block, 80%-retention or 20-ticker gates fail.

The preflight's common-support sample is invariant to the later shared block assignment because every possible source block is checked before any permutation is drawn. Missing ticker bars or missing feature values are not filled or replaced. The current 2024-2026 sample remains retrospective diagnostic data, not independent validation.

The synthetic regression fixture verifies the cross-block offset rule: a single missing feature value for one ticker/offset removes that offset for that ticker across every target block, while preserving the other ticker/session rows. It also verifies the minimum-block failure gate. Full-universe output must be inspected before implementing any permutation statistic.

### Permutation statistic implementation

The second executable stage is implemented in `runTemporalBlockPermutation()` and is called for every feature/horizon pair. For each year, it constructs a target-block × source-block matrix of low-tail/high-tail return sums and counts on the preflight's fixed common-support rows. A permutation selects one source block for each target block; the same mapping is applied to every ticker, and the within-block offset is unchanged. Returns and target dates are never moved. The identity mapping supplies the observed statistic.

The random plan uses base seed 20261228 with an effective seed derived from block length and calendar year, then deterministic xorshift32-seeded Fisher-Yates shuffles. It samples unique non-identity permutations without replacement and uses the same plan for every feature sharing a block length. When the complete permutation space is smaller than the requested count, all distinct non-identity permutations are enumerated. The implementation reports the plan digest, unique count by year, observed spread, placebo median and 2.5th/97.5th placebo percentiles, median-centered two-sided empirical p-value, uncentered two-sided diagnostic tail area, and Monte Carlo resolution. It now also reports an empirical equal-tail two-sided p-value, calculated as twice the smaller of the lower and upper permutation tails around the observed statistic (capped at one). This sensitivity does not assume that the placebo distribution is symmetric around zero or its median; its BH-adjusted q-value is reported separately. It is a robustness diagnostic, not a retroactive replacement for the preregistered primary statistic. The percentile bounds are placebo-distribution summaries, not confidence intervals for the effect.

Benjamini-Hochberg correction is applied across the full set of available feature/horizon permutation p-values; unavailable horizons remain explicitly reported without p-values. The permutation family is separate from the existing two-way bootstrap family. The output is explicitly labelled retrospective diagnostic only because 2024-2026 has already been inspected.

Synthetic contract tests cover a deliberately aligned feature/return panel (the observed spread must be unusual under block displacement), an orthogonal null panel (observed spread zero), deterministic repeatability, and identical permutation-plan digests across features. These tests validate implementation mechanics, not the economic validity of any factor.

### First full-universe permutation diagnostic (retrospective only)

The first full-universe permutation artifact was generated in CI run #700; the reproducible follow-up with the finalized block-length/year seed derivation was generated in CI run #708. Both use 5,000 unique non-identity permutations per year for each available feature/horizon test. The run #708 artifact is the current reported result. The artifact contained 33 available tests (11 features × 1/5/20 bars) and 33 unavailable tests (11 features × 60/120/250 bars), with unavailable cases blocked by the predeclared annual block-count gate. The three-year permutation plans were shared across all tickers and features at a given horizon; the plan digest was identical across features within each horizon.

The median-centered primary p-values produced 12 Benjamini-Hochberg q-values below 0.05 among 33 available tests. However, the uncentered tail-area sensitivity produced only 2 q-values below 0.05 (CCI20 and RelativeVolume30 at the 1-bar horizon; uncentered q=0.0099 and 0.0066 respectively), and the existing two-way ticker/date-block bootstrap produced zero q-values below 0.05 across the same available tests. The difference is important: several centered results are driven by a placebo distribution whose median is far from zero, consistent with substantial regime/time dependence.

| Feature / horizon | Observed spread | Placebo median | Centered p | Centered q | Uncentered p |
|---|---:|---:|---:|---:|---:|
| CCI20 / 1 bar | +0.307434% | +0.003808% | 0.0006 | 0.0033 | 0.0006 |
| RelativeVolume30 / 1 bar | +0.315147% | -0.023286% | 0.0002 | 0.00132 | 0.0002 |
| DistanceSMA200 / 20 bars | -1.850212% | +7.687094% | 0.0002 | 0.00132 | 0.996401 |
| ATR14% / 20 bars | -3.674859% | +3.891371% | 0.0002 | 0.00132 | 0.538492 |

The first two rows are the only tests that also remain below 0.05 after BH correction of the uncentered sensitivity p-values (uncentered q=0.0099 for CCI20 and 0.0066 for RelativeVolume30). Even these do not converge with the two-way bootstrap FDR result (q=0.102461 for each), and they come from a previously inspected period. Therefore, this is a method-comparison diagnostic, not factor validation: no factor is approved, no BUY logic is changed, and no production decision is authorized. The centered-q findings must not be presented without the placebo medians and uncentered sensitivity.

The current design does not have a feasible longer-block sensitivity while preserving its minimum block count: 40-session blocks yield only six complete blocks in a typical 242-session year, below the required eight; 10-session blocks violate the minimum 20-session block length. This limitation is explicitly retained rather than weakening the primary design.

### Full-archive common-support preflight results (retrospective)

The full-universe preflight artifact from CI run #693 used the existing archive (264 ticker files; 246 usable, 17 short-history and 1 blocked; 346,033 observations). The report generated 198 year/feature/horizon rows. All 11 features passed all three common-support gates for each of the 1-, 5- and 20-bar horizons in each of 2024, 2025 and 2026 (99 available year/feature/horizon rows). Horizons 60, 120 and 250 were unavailable in all three years solely because their complete-block counts were below eight (99 unavailable rows); no horizon was rescued by shortening its block.

| Year | Horizon | Raw eligible rows | Common-support rows | Retention | Supported tickers |
|---|---:|---:|---:|---:|---:|
| 2024 | 1 | 50,974 | 44,892 | 88.0684% | 204 |
| 2024 | 5 | 50,279 | 44,325 | 88.1581% | 204 |
| 2024 | 20 | 46,883 | 41,649 | 88.8360% | 202 |
| 2025 | 1 | 53,029 | 49,836 | 93.9788% | 215 |
| 2025 | 5 | 52,315 | 49,212 | 94.0686% | 215 |
| 2025 | 20 | 48,830 | 46,160 | 94.5320% | 215 |
| 2026 | 1 | 50,100 | 47,597 | 95.0040% | 221 |
| 2026 | 5 | 50,094 | 47,597 | 95.0154% | 221 |
| 2026 | 20 | 49,699 | 47,216 | 95.0039% | 220 |

The CCI20 feature had slightly lower common support than the other ten features (for example, 87.7624% and 203 tickers for 2024 / 1-bar); it still passed the 80% and 20-ticker thresholds. All other features shared the same support counts within each year/horizon. The ticker-level attrition report is emitted in the artifact keyed by ticker symbol, making missing-history and feature-availability losses auditable by name.

These results establish that the fixed-support sample is large enough for the planned 1/5/20-bar retrospective permutation diagnostic on this archive. They do not establish factor significance, profitability, causality or independent predictive power. The 2024-2026 period has already been inspected, so this is not confirmatory validation. No permutations or p-values were generated by this preflight artifact.

## Required regression tests before full-universe execution

1. A deterministic synthetic panel where feature and return blocks are deliberately aligned must show a larger absolute observed spread than most displaced permutations.
2. A null synthetic panel with independent feature/return block assignments must not systematically reject at the nominal level across a seeded batch of simulations.
3. A shared permutation must be identical for all tickers in a replicate.
4. Values must remain in their original within-block order; no cross-ticker feature substitution is allowed.
5. Exact-session matching must reject missing source bars rather than fill them.
6. Common support must be identical for observed and all permuted statistics, and the 80%/20-ticker/8-block feasibility gates must be tested at their boundaries.
7. A forward label crossing a calendar-year boundary must be excluded.
8. Fixed development cutoffs must remain unchanged across observed and permuted calculations.
9. Repeated runs with the same seed must produce byte-identical summaries; different seeds must change sampled permutations when the permutation space permits.
10. FDR correction must reject null, non-finite and unavailable p-values and must cover the full available feature/horizon family.

## Acceptance and reporting gates

Do not implement the full-universe run until the session-count feasibility report and common-support prototype are measured on the actual archive. If the common-support gate fails, publish an explicit unavailable result with attrition details; do not weaken the gate.

Do not update the production decision engine, scanner values, trade eligibility, portfolio rules or BUY logic. No paid data or services are required or permitted for this work. Continue using only the existing legally available archive and repository data.

A later confirmatory study must preregister the exact protocol, thresholds, feature definitions, candidate set, costs and evaluation window before collecting any new forward-period results.


## Event-quarantined two-way bootstrap sensitivity

The technical factor lab separately applies the same two-way ticker/date-block bootstrap to holdout paths outside the registered issuer-event and corporate-action windows. This is a changed-sample robustness sensitivity with its own Benjamini-Hochberg family; it is not pooled with the primary holdout family and cannot replace it. The same minimum ticker-cluster and date-block gates apply. If the event windows leave insufficient support, the test is reported unavailable rather than weakening the thresholds. The primary holdout sample and its original FDR family remain unchanged.
