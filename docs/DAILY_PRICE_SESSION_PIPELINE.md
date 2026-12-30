# Daily EGX price-session pipeline

## Operating model

This is an end-of-day research workflow. It is not a live quote terminal and does not require intraday streaming. The intended daily sequence is: confirm the EGX session, collect an authorized end-of-day batch, validate coverage and provenance, calculate technical indicators, rank explainable candidates, and publish the completed research view for evening use.

## Separate permission gates

Permission to use data inside the platform is not the same as permission to redistribute raw market data.

1. **In-platform ingestion and analysis** requires explicit, retained approval for collection, storage, processing and display. These four permissions determine whether a source can supply the platform's daily analytical workflow.
2. **Raw redistribution** is a separate permission. Without explicit approval, raw source files, downloadable price datasets and public raw-data APIs must remain disabled. A source may still be eligible for internal processing and in-platform display when redistribution is denied.
3. Source metadata must also mark automation, storage and display as authorized, and the approval evidence must pass the retained-byte audit. No permission is inferred from a free account, public webpage, or accessible endpoint.

The readiness report exposes `redistributionAllowed` per source and lists `redistributionEligibleSources` separately from ingestion eligibility. The report does not enable raw downloads or public raw-data APIs: `rawRedistributionEnabled` remains false because no redistribution endpoint is implemented by this pipeline. Any future export surface must enforce the permission for the exact source and dataset. This does not weaken the fail-closed rule: missing any of the four ingestion/display permissions blocks that source.

## Remaining data-quality gates

- **Official session:** the requested date must be confirmed by a reviewed EGX-owned calendar or session record. Sunday–Thursday is only a weekday candidate.
- **Instrument identity:** every instrument must map to a verified canonical EGX/ISIN identity, with effective-dated identity records and retained original-byte verification. The imported 299-row scanner symbol list is not an authoritative current EGX universe.
- **Same-session completeness:** the source batch must explicitly report the requested universe, returned instruments, missing tickers, and same-session cutoff. A provider's listed-symbol count does not establish price-bar coverage.
- **Price quality and provenance:** OHLCV must pass the versioned market-batch validator, have an explicit adjustment basis, source retrieval timestamp, raw-byte hash and byte length, and preserve missing values rather than filling them.
- **Publication:** only data permitted for in-platform display may be rendered. Raw redistribution remains independently disabled unless its permission is explicitly granted.

## Current result and blockers

The platform does not currently contain an admitted daily price batch. The existing imported screener snapshot is a reference snapshot, not a daily price feed. The readiness report is an audit, not a market-data update; it does not infer prices from a calendar date, successful CI, or public-page visibility.

Current blockers include the absence of an admitted official session calendar, incomplete canonical instrument identity reconciliation, and no validated daily price batch. Source permission eligibility is evaluated against collection, storage, processing and in-platform display; redistribution is reported separately.

## Source review and constraints

EGID describes licensed market-data products; a free public page is not a project licence. The EGX public website exposes market information, but public visibility alone is not written permission for automated collection, durable storage or republication. Free alternatives must be checked individually for source provenance, coverage, terms and permitted uses. No paid API, scraping, access-control bypass or redistribution without explicit rights is introduced.

## Activation sequence

When a source with documented four-use ingestion/display permission is available, its daily batch can be tested against session, identity, completeness, provenance and market-batch admission gates. Raw exports and public data APIs remain off in this implementation. A source-specific redistribution approval is recorded separately, but it does not by itself create or enable an export surface.
