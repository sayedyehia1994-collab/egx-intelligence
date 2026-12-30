# Ticker reconciliation to bitemporal identity bridge

## Purpose

This contract connects the current-snapshot ticker reconciliation output to the bitemporal identity register without converting a current directory observation into historical identity evidence.

## Admission rules

- A row must first have `verified_exact_reuters_and_isin` from the existing capture-integrity-checked reconciliation.
- Reuters code and ISIN must each resolve to exactly one active bitemporal claim at the requested market observation date and platform knowledge timestamp.
- Both claims must resolve to the same stable `instrumentId`.
- Both claims require `byte_verified_primary` status plus a verifier-shaped `sourceVerification` record from the existing primary-source verifier; its exact source URL and SHA-256 must match the identity claim, and the claim's `knownFrom` cannot precede the verifier's `retrievedAt`.
- The bitemporal register must pass its own structural and conflict audit.
- The caller must provide `observationDate` and `asOf`. The current directory's `retrieved_at` is deliberately not converted into `validFrom`.

## Evidence-verification boundary

The bridge validates the shape and consistency of the verifier-produced attestation; it does not possess or re-hash the original document bytes. Original bytes must first pass `verifySourceDocument` in `scripts/verify-source-document.mjs`. A status label or hash string alone is not byte verification. The synthetic tests exercise attestation contracts only, not real source documents.

## Fail-closed outcomes

Rows without current exact reconciliation, missing/ambiguous temporal claims, unverified evidence, absent hashes, pair disagreement, or future knowledge remain blocked. A claim whose valid-time interval has not begun or has expired is not joined. A correction known only after `asOf` cannot leak into that earlier knowledge vintage.

## Status and limits

The only successful row status is `temporal_identity_bound_research_only`. The report always sets `productionEligible: false`. This bridge does not assert full-universe completeness, share-class uniqueness beyond the exact ISIN claims, listing/delisting completeness, trading eligibility, or any trading signal. It does not populate the temporal register or alter the 299-row ticker master.

## Validation

Run:

```sh
node --check scripts/audit-ticker-temporal-bridge.mjs
node scripts/test-ticker-temporal-bridge.mjs
```

All fixtures are synthetic. No live EGX identity is asserted.
