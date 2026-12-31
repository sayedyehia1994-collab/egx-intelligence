# Independent benchmark reliability diagnostics

`scripts/independent-benchmark-reliability.mjs` compares verified subject-source archive observations with one separately archived benchmark source. It is deliberately separate from the field selector and general source-quality diagnostics.

## Mandatory gates

- The benchmark source must exist in `data/reference/source-permissions.json` and have explicit, evidenced `collect`, `store` and `process` approvals. Any denied or prohibited use blocks evaluation.
- The benchmark archive must be fully verified by the rights-gated archive reader, contain no rejected records, and contain only the declared benchmark source.
- A frozen policy must identify a distinct benchmark operator, reviewer, evidence URL and the exact subject source IDs from which the benchmark is asserted to be independent. This is an auditable attestation, not automatic proof that the benchmark is correct.
- The calibration period must end before the policy freeze; the independence review must also be complete by that freeze date. The frozen policy must precede the chronological evaluation window. The evaluation window is not used for tuning.
- Matches require exact session, canonical instrument ID, bar date and OHLCV field. Currency and corporate-action adjustment basis must also match.
- Archive record IDs remain attached to every matched observation.

## Output

The evaluator reports matched counts and raw absolute/relative error distributions (mean, median, p95 and maximum) per subject source. Missing or incomparable pairs are explicitly withheld. A minimum matched-observation threshold controls whether diagnostics are sufficiently sampled; it is not a quality pass threshold.

The evaluator never produces a reliability score, provider ranking, selector input or `selectorEligible=true`. Agreement with a single independent benchmark is evidence for review, not proof of truth. Benchmark source rights remain closed by default; no source is added or approved by this module.

## Validation and limits

Tests use synthetic in-memory archive-reader fixtures only. No real benchmark is registered, no market data is fetched, and no permissions are changed. A real benchmark remains unavailable until its source has documented independence and explicit rights approval.
