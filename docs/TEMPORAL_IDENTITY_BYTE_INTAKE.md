# Temporal instrument identity: byte-verification intake

## Purpose

The bitemporal identity audit and ticker bridge are research-only contracts. This intake validator closes the gap between a stored hash/attestation-shaped object and the original evidence bytes: every claim must point to a retained repository-relative source document, and the validator re-reads and re-hashes those bytes at validation time.

## Register

The initial register is `data/reference/temporal-instrument-identities.json`. It is intentionally empty. No real issuer/instrument identity history is asserted or inferred from the current ticker directory.

Each future claim must include:
- the bitemporal fields required by `audit-temporal-instrument-identity.mjs`;
- `evidenceStatus: "byte_verified_primary"`;
- `sourceDocumentHash: "sha256:<digest>"`;
- `sourceDocumentPath`, a repository-relative path to the retained original bytes;
- `sourceVerification`, exactly matching the verifier output for those bytes, URL, publication time and retrieval time.

The source URL must pass the exact primary-host allowlist in `verify-source-document.mjs`. Issuer IR domains remain blocked until individually approved.

## Validation

Run:

```sh
node scripts/verify-temporal-identity-register.mjs --register data/reference/temporal-instrument-identities.json
node scripts/test-verify-temporal-identity-register.mjs
```

The intake validator:
- re-hashes the original bytes; it does not trust a copied hash or status label;
- compares every attestation field to freshly computed evidence;
- rejects missing files, path traversal, symlink escapes, unapproved hosts and future-known claims;
- runs the bitemporal identity audit and reports every rejection;
- never enables production identity or trading eligibility.

A successful empty-register check means only that there are currently zero claims to validate. It does not mean the historical identity dataset is complete or that any real identity has been verified. Synthetic test fixtures are never written to the real register.

## Cross-check with the public-source capture and permission gates

The public-source capture validator now requires the independent source-permissions registry as a fourth input. A capture cannot self-declare `storageAuthorized: true` and bypass the project policy: both `store` and `process` must independently be approved for that source with the evidence-backed approval record. Manual document download remains distinct from automated collection; this validator continues to reject automated collection. The current EGX, FRA, MCDR and issuer-IR permission keys remain denied, so no real source capture can currently pass until a specific, evidenced permission change is reviewed and committed. Synthetic tests use a temporary fixture approval only; they do not change the project permission registry.

## Permission evidence is independently byte-verified

A claim's source permissions are not accepted from approval-shaped JSON alone. Every approved source/use must also retain the original permission document at `approval.evidenceDocumentPath` and record its SHA-256 in `approval.evidenceSha256`. The permission evidence auditor re-reads those bytes, rejects missing or unsafe paths (including symlink escapes), and recomputes the digest. The public-source capture CLI, temporal identity intake CLI and permission-gate CLI all fail closed if this evidence audit fails.

Run:

```sh
node scripts/audit-source-permission-evidence.mjs --registry data/reference/source-permissions.json
node scripts/test-audit-source-permission-evidence.mjs
```

A matching hash proves byte integrity only. A human reviewer must still determine that the retained document is authentic, issued by an authorized party, current, and covers the exact approved use. The committed source-permissions registry still has no approved uses; test approvals and documents are synthetic temporary fixtures only.
