# Manual live-quote snapshot comparison — internal operating note

**Purpose:** compare two manually obtained quote captures without turning either capture into an approved production feed.

## Snapshot contract

Each snapshot is UTF-8 JSON with:

- `schemaVersion`: currently informational (`1.0.0`).
- `sourceId`: stable, descriptive source label.
- `sessionDate`: EGX session date as `YYYY-MM-DD`.
- `marketStatus`: one of `open`, `closed`, `pre_open`, `post_close`, or `unknown`.
- `retrievedAt`: actual capture/retrieval timestamp with timezone.
- `quotes`: non-empty array of quote observations.

Each quote row requires:

- `instrumentId`: stable canonical identifier (prefer verified ISIN; do not use issuer name as identity).
- `ticker`: displayed ticker at the capture date.
- `currency`: ISO-style uppercase currency code.
- `lastPrice`: positive finite numeric price.
- `lastTradeAt`: exchange execution timestamp, if the source actually supplies it.
- `providerUpdatedAt`: source/page update timestamp, if supplied.
- Optional `volume` and `trades` when explicitly provided.

Do not substitute the time a page was opened for `lastTradeAt`. If a source does not expose a real last-trade timestamp, the observation cannot prove that a new exchange execution occurred; retain that limitation in the capture notes. Keep exchange event time, provider publication time, and local retrieval time separate.

## Synthetic example

The values below are invented test fixtures, not EGX quotes or a live-data sample.

```json
{
  "schemaVersion": "1.0.0",
  "sourceId": "example-source-a",
  "sessionDate": "2026-12-31",
  "marketStatus": "open",
  "retrievedAt": "2026-12-31T10:20:00+02:00",
  "quotes": [
    {
      "instrumentId": "EGS000000000",
      "ticker": "EXAMPLE",
      "currency": "EGP",
      "lastPrice": 12.34,
      "lastTradeAt": "2026-12-31T10:19:00+02:00",
      "providerUpdatedAt": "2026-12-31T10:19:30+02:00",
      "volume": 1000,
      "trades": 10
    }
  ]
}
```

## Compare two captures

```bash
node scripts/compare-live-quote-snapshots.mjs source-a.json source-b.json
```

To measure completeness against a separately verified, dated expected universe, pass a third JSON file. It may be a bare array of canonical IDs or an object with an `instrumentIds` array:

```json
{
  "universeAsOf": "2026-12-31",
  "segment": "main_market_equities",
  "instrumentIds": ["EGS000000000", "EGS000000001", "EGS000000002"]
}
```

```bash
node scripts/compare-live-quote-snapshots.mjs source-a.json source-b.json expected-main-market.json
```

Run separate expected-universe files for main-market equities, SME equities, and OTC instruments. Debt securities should be a separate family, not silently counted as stocks. The public EGX count observation recorded on 31-Dec-2026 was 227 main-market stocks, 41 listed debt securities, 13 SME stocks, and 38 OTC instruments; those aggregate counts are not a substitute for a complete, retained, identity-verified row-level master. Do not claim 100% coverage until every expected ID is grounded in a dated, complete, authorized reference snapshot.

## Interpretation

- `missingExpectedInA/B`: expected instruments absent from a source capture.
- `unexpectedInA/B`: captured IDs absent from the selected expected-universe file; investigate identity, segment, and eligibility before treating them as errors.
- `coveragePctA/B`: observed ID coverage against that exact expected-universe list, not against every EGX instrument unless the list itself is proven complete.
- `provider_timestamp_advanced_without_new_trade`: page/provider timestamp advanced while the exchange last-trade timestamp did not.
- `price_changed_without_new_trade_timestamp`: a source's price changed without a newer last-trade timestamp.
- `price_mismatch`: two source captures disagree beyond both configured absolute and relative tolerances.

The default cross-source capture window is 120 seconds. A comparison outside that window is rejected as non-simultaneous. Same-source captures must be strictly chronological.

## Rights and operational boundary

This is an offline, manual-evidence comparison tool only. It does not fetch websites or provider endpoints, store third-party quotes, authorize scraping, create credentials, establish data rights, or approve a production feed. Do not put user-provided screenshot values into the production market-data store. Retain manually supplied captures separately as test evidence with source, capture time, session, and provenance notes. Any production collection, storage, derived processing, or display still requires explicit written rights for those exact uses.
