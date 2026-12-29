# Preregistered Multiple-Testing Correction

## Scope

This module adjusts supplied primary-test p-values for every trial in one prospectively registered family. It does not generate p-values, fit models, calculate returns, select a statistical test, or establish that the supplied p-values are valid.

## Required evidence

Each trial registration must include an identical `protocol.statisticalTest` object containing `method`, a test `definition` of at least 20 characters, `alpha`, and `dependenceAssumption`. The evidence must carry the SHA-256 hash of that object and repeat its method and definition exactly. The adjustment function rejects post-hoc changes to the test, alpha or dependence assumption.

The input must:
- bind to the exact current registry event-chain head hash;
- identify one family with at least two preregistered trials;
- match the single common preregistered primary metric;
- document the test method and a falsifiable test definition exactly as preregistered in every family member;
- provide exactly one row for every registered family member.

Completed trials require one finite p-value in [0,1]. Failed trials must remain in the family with status `failed` and null p-value; invalidated trials must remain with status `invalidated` and null p-value. Both are conservatively assigned p=1 for adjustment, so a failed or invalidated experiment cannot disappear from the denominator. Pending trials block adjustment.

## Adjustments

- **Holm step-down:** controls family-wise error under arbitrary dependence.
- **Benjamini-Hochberg (BH):** controls false discovery rate under independence or an appropriate positive-dependence condition (PRDS). Decisions are withheld unless that condition is explicitly declared; the declaration itself still requires scientific justification.
- **Benjamini-Yekutieli (BY):** conservative FDR control under arbitrary dependence.

The module reports adjusted p-values for all three methods. Alpha defaults to 0.05 and must be specified before interpreting results. Holm and BY decisions are available under arbitrary dependence; BH decisions remain null when dependence assumptions are unknown.

## Important limitations

- Adjustment does not repair invalid or post-hoc p-values, data snooping before preregistration, a misspecified null, nonstationarity, sample selection, survivorship bias, or dependence not addressed by the underlying test.
- The primary test must be defined before the trial, use the preregistered common metric, and account for the dependence structure in the actual return observations (including ticker clustering, serial dependence and overlapping horizons where relevant).
- Do not treat individual folds, tickers, horizons or parameter variants as separate trials unless they were explicitly included in the registered family.
- The current EGX registry is empty. No real family p-values exist, so no empirical adjustment or significance claim is currently available.
- This artifact does not compute PBO/DSR, open the final holdout, or authorize strategy ranking, BUY signals, short-selling, leverage, execution or production use.

## Reproducibility

```bash
node --check scripts/multiple-testing-correction.mjs
node scripts/test-multiple-testing-correction.mjs
```
