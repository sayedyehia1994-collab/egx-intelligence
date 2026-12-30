# Daily EGX price-session pipeline

## Current result

The platform does not currently contain an admitted daily price batch. The existing imported screener snapshot is a reference snapshot, not a daily price feed. The readiness report is deliberately fail-closed and does not infer prices from a calendar date, a successful CI run, or a public page.

## Gates required before daily prices can be published

1. **Source rights:** the selected provider must have verified written rights for collection, storage, processing, display and redistribution. The site is hosted as a public static site; price data placed in its public files can be retrieved by visitors, so display permission alone is not enough for a raw JSON data file.
2. **Official session:** the requested date must be confirmed by a reviewed EGX-owned calendar or session record. Sunday–Thursday is only a weekday candidate.
3. **Instrument identity:** every instrument must map to a verified canonical EGX/ISIN identity, with effective-dated identity records and retained original-byte verification. The imported 299-row scanner symbol list is not an authoritative current EGX universe.
4. **Same-session completeness:** the source batch must explicitly report the requested universe, returned instruments, missing tickers, and same-session cutoff. A provider's listed-symbol count does not establish price-bar coverage.
5. **Price quality and provenance:** OHLCV must pass the versioned market-batch validator, have an explicit adjustment basis, source retrieval timestamp, raw-byte hash and byte length, and preserve missing values rather than filling them.
6. **Publication:** only after every gate passes can a session batch be admitted for display. Raw redistribution must remain separately disabled unless its permission is explicitly granted.

## Source review

- EGID describes itself as the EGX market-data distributor and offers data products through licensed-vendor arrangements. A free public page is not itself a project licence.
- The EGX official beta website exposes a price ticker and market information for public viewing, but public visibility is not written permission for automated collection, durable storage or republication.
- The reviewed free alternatives do not currently provide a complete, rights-cleared public-site path. In particular, bounded internal-research rights are not public display rights.

## Current blockers recorded by the readiness audit

- No registered provider is approved for all five public-static-site uses.
- No reviewed official EGX session-calendar range is admitted.
- The current symbol master is not reconciled to a complete canonical instrument identity ledger.
- No validated daily price batch exists in the market-data store.

The readiness audit is available at `data/reference/price-session-readiness.json` and is rendered in the Data Center. It reports readiness only; it is not a market-data update.

## What is needed to turn this on

A written, project-scoped permission and a permitted data export/feed from an authorized provider, or an explicitly licensed user-supplied dataset. Paid APIs are not assumed or introduced. Once an allowed source is available, its complete daily batch can be checked against the existing market-batch and admission gates before publication.
