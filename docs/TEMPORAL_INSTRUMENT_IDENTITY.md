# Temporal instrument identity ledger

## Purpose
The current exact ticker/ISIN reconciliation is a snapshot match. This ledger adds a bitemporal identity layer so historical prices, fundamentals and corporate events are joined only when the security identity is valid for the market session **and** was known by the decision timestamp.

## Record contract
Each record contains:
- `record_id`: immutable unique evidence-record identifier.
- `reuters_code`: normalized `CODE.CA` symbol.
- `isin` and `canonical_instrument_id`: the same checksum-valid Egyptian ISIN.
- `valid_from` / `valid_to_exclusive`: effective session interval, with an exclusive end.
- `known_from` / `known_to_exclusive`: when this identity assertion was knowable to the system, also with an exclusive end.
- `evidence`: official EGX HTTPS source URL, timezone-aware capture timestamp, and a SHA-256 identifier for the retained original bytes. The validator checks digest format and provenance metadata only; the separate source-document verifier must verify the actual retained bytes against this digest. Accordingly, the resolver returns an identity-resolved-but-not-eligible state until the independent byte-verification and data-admission gates pass.

The schema uses two time axes:
1. **Effective time** answers which instrument identity applied to a given EGX session.
2. **Knowledge time** answers what the platform could legitimately know at a historical decision timestamp.

This prevents later-discovered ticker changes or corrections from leaking into an earlier backtest. A record with no official source evidence is rejected. The presence of a digest is not itself proof that the bytes were retained or that the cited page contains the asserted identity; byte-level verification and source-content review remain separate mandatory steps. Conflicting overlapping mappings for the same ticker, or one ISIN assigned to different tickers over overlapping effective and knowledge intervals, are rejected.

## Commands
```sh
node scripts/validate-temporal-instrument-identity.mjs --ledger identity-ledger.json --out identity-audit.json
node scripts/validate-temporal-instrument-identity.mjs --ledger identity-ledger.json --ticker ABUK --session 2024-06-01 --decision-at 2026-01-03T10:00:00+02:00 --out resolution.json
```

## Current operating status
The validator and resolver are implemented, but the repository does not yet contain a complete official, effective-dated identity ledger. Therefore this module must return `IDENTITY_NOT_ESTABLISHED_AS_OF` for instruments without evidence-backed records. It does not populate missing history, infer identity from company names, mutate the ticker master, or grant trading eligibility.
