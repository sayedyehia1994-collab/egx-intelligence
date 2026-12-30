# Bitemporal instrument identity audit — research foundation

## Why this exists

The current ticker reconciliation compares a source ticker master with one captured snapshot of the current EGX directory. That can establish an exact current code/ISIN candidate match, but it cannot establish which symbol or security identity applied on a historical date, when the platform learned that fact, or whether a later correction is being improperly backfilled into an earlier research vintage.

This module adds a synthetic-fixture-tested audit contract for those two separate clocks. It does not populate the identity register from guesses or current company names.

## Two independent time dimensions

Each identity record carries:

- `validFrom` / `validTo`: market-effective interval during which the identifier applied.
- `knownFrom` / `knownTo`: interval during which this version of the identity assertion was known to the platform.
- `instrumentId`: stable canonical EGX instrument identity, not a ticker.
- `identifierType` / `identifierValue`: Reuters code, ISIN, exchange code or ticker alias.
- `sourceId`, `sourceUrl`, `evidenceStatus` and optional `sourceDocumentHash`: provenance fields.

Both intervals are half-open: `[from, to)`. A symbol change on 1 June therefore permits the old alias to end on 1 June and the new alias to begin on 1 June without a false overlap. A correction received later is represented as a new knowledge-time version; it must not rewrite what the platform knew earlier.

## Audit behavior

The validator rejects malformed dates/timestamps, invalid interval ordering, duplicate record IDs, unsupported identifier types, non-HTTPS evidence URLs and overlapping claims where the same identifier is assigned to different instruments during overlapping valid-time and knowledge-time intervals.

Unverified or secondary evidence remains retainable as research context, but is explicitly warned and cannot promote production identity. Missing source-document hashes are also surfaced. The report always returns `productionEligible: false`; this is a foundation audit, not an authorization to trade or a replacement for byte-level source verification, ISIN/share-class review, official lifecycle evidence or a complete point-in-time security universe.

## Tests

Run:

```sh
node --check scripts/audit-temporal-instrument-identity.mjs
node scripts/test-temporal-instrument-identity.mjs
```

Synthetic fixtures cover non-overlapping ticker history, conflicting simultaneous identity claims, non-overlapping knowledge vintages, malformed date/time inputs and unverified evidence. No live issuer identity is fabricated or admitted by these tests.

## Next integration gate

Before connecting this contract to the ticker master or research engine:

1. Capture complete official EGX directory pages and retain the original response bytes under permitted use.
2. Independently reconcile each normalized row to the original capture and verify ISIN/share-class uniqueness.
3. Build historical alias and lifecycle intervals only from dated official evidence (listing, suspension, resumption, symbol/name changes and delisting).
4. Preserve the first-known timestamp and every later correction as separate knowledge-time versions.
5. Test point-in-time universe membership and event-to-instrument joins against historical sessions, including delisted and suspended securities.

Until those inputs exist, this module must remain a tested research foundation and must not infer missing history from today's directory.
