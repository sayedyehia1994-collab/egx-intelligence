# Trial Return Matrix Readiness Audit

This audit is the structural input gate between the prospective experiment registry and later PBO research. It does not estimate PBO or DSR and cannot authorize holdout access.

The matrix must bind to the exact registry event-chain head, one registered family, matching data/universe fingerprints, net-of-cost returns, a declared daily/weekly/monthly frequency, EGP currency, and observations with unique IDs and valid signal/label dates. All family members must share the same preregistered validation window, primary metric and per-side transaction-cost assumption. Every signal date and label end date must remain inside that validation window; development and holdout observations are rejected. Every observation must contain one finite return greater than -100% for every preregistered trial. Missing, extra, partial, or failed trial columns fail closed. Every registered family member must have a completed result with its preregistered protocol hash.

A ready status means only that structural input checks passed. It is not a PBO estimate, strategy ranking, validation result, or production approval. PBO/DSR remain null. Invalidated trials remain visible and cannot silently disappear from the search family. The already viewed 2024–2026 period is not an untouched holdout; this audit never reads a holdout.

Run: node --check scripts/trial-return-matrix-audit.mjs; node scripts/test-trial-return-matrix-audit.mjs; node scripts/trial-return-matrix-audit.mjs --registry data/research/experiment-trial-registry.json --matrix path/to/trial-return-matrix.json --out /tmp/egx-trial-return-matrix-audit.json.
