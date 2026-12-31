# Evidence-derived source-quality diagnostics

`scripts/source-quality-evidence.mjs` consumes only a successful market-session archive-reader result. It is a diagnostic/evidence layer, not a scoring model or a permission grant.

## What is measured
- **Freshness:** elapsed time from the archived retrieval timestamp to the supplied evaluation clock, compared with an explicit maximum-age policy. Future timestamps and stale records are review-required.
- **Provenance:** the reader-verified raw/normalized hashes, immutable archive record IDs and parser version remain linked to each record.
- **Consistency:** pairwise values for the same canonical instrument, session, field, currency and adjustment basis are compared. Absolute and relative differences are reported with both archive record IDs. Incomparable currencies or adjustment bases are withheld.

## What remains unknown
- **Reliability:** requires an independently justified benchmark/truth source, matched observations and a chronological holdout. Cross-source agreement alone is not proof of correctness.
- **Coverage:** requires an authoritative, point-in-time expected instrument universe for the exact session. The union of observed provider instruments is not a valid substitute.

## Deliberate selector boundary
The module emits no numeric quality scores and never sets `selectorEligible=true`. Consistency is diagnostic until tolerances are empirically calibrated; freshness and provenance measurements are not converted into weighted scores. The existing field selector continues to reject missing dimensions. No caller-supplied metric number is trusted.

Tests use synthetic fixtures only. No live data, credentials, network calls, paid services, deployment or publication.
