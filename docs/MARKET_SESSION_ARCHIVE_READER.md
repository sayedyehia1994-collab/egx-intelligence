# Rights-gated market-session archive reader

`scripts/market-session-archive-reader.mjs` reads previously admitted source-specific archive records. It does not retrieve data, write the archive, or authorize any use.

## Read contract
- Revalidates the permission registry and retained approval evidence before opening normalized records.
- Requires current `collect`, `store`, and `process` permission per source; denied sources are isolated.
- Validates manifest structure, unique record IDs, safe relative paths, raw and normalized SHA-256 hashes, raw byte length, record-ID derivation, and normalized-batch bindings.
- Rejects symlinked archive roots, manifests, path components and payload files; canonical real paths are checked to remain inside the archive root before reading.
- Validates supersession references and selects only the terminal version per source/session. Ambiguous terminal versions are rejected.
- Returns normalized batches with exact archive record IDs and a record-level audit summary.

## Deliberate replay blocker
The archive stores raw bytes, normalized batches, source/session identity, parser version, hashes and immutable record IDs. It does **not** store independently measured field-quality metrics (reliability, freshness, coverage, consistency and provenance scoring evidence).

Those metrics cannot be invented from normalized batches or accepted as arbitrary caller assertions. Therefore the reader always returns `replayReady: false` and an explicit `quality_metrics_not_archived_or_independently_reconstructable` blocker when records exist. A separate evidence-backed metric contract is required before field observations can enter source selection.

Tests use synthetic fixtures only. No live source, credentials, network access, deployment, paid service or publication is involved.
