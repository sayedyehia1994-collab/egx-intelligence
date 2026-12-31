# Point-in-time listed-equity universe coverage

`scripts/point-in-time-universe-coverage.mjs` measures each provider's same-session daily OHLCV presence against a separate official EGX listed-equity universe snapshot. The expected universe is not built from the union of observed providers and is not represented as a market-price archive batch.

## Required expected-universe evidence

- The expected-universe source must be registered as `official_primary` and explicitly approved for `collect`, `store` and `process`. The independent permission-evidence auditor must verify retained approval bytes and their SHA-256.
- The universe snapshot must identify one exact session, a point-in-time knowledge timestamp, a non-empty list of unique checksum-valid Egyptian ISINs, and the official EGX HTTPS source URL.
- The original source document must be retained as repository-relative bytes. Its SHA-256 and byte length are verified at evaluation time; symlinks, path traversal and paths outside the repository are rejected.
- Evidence capture must be no later than the snapshot knowledge timestamp, and both the snapshot knowledge timestamp and reviewer timestamp must be no later than the supplied decision timestamp.
- The normalized universe snapshot is an independently reviewed record derived from the retained source document. Hash verification proves byte integrity, not that the source document's contents were interpreted correctly; manual source-content review remains necessary.

## Compared provider data

Each provider comparison uses a fully verified market-session archive-reader result for the exact session and one terminal record per source. Canonical instrument IDs must be unique checksum-valid Egyptian ISINs. An instrument is counted as price-observed only if it has exactly one valid same-session daily OHLCV bar; an instrument declaration with an empty bar list is reported separately and does not inflate coverage.

## Output and limits

Per provider, the evaluator reports expected, reported, price-observed, no-bar, matched, missing and unexpected counts plus a descriptive coverage ratio. This is an instrument/price-bar presence diagnostic; it does not infer why an expected instrument has no bar (for example, suspension or no trading), certify price accuracy, score source quality, or make a provider selector-eligible.

The current source-permission registry keeps automated EGX collection, storage and processing closed. Tests use synthetic evidence files and in-memory archives only. No official universe was fetched, no real market data was processed, and no permissions were changed.
