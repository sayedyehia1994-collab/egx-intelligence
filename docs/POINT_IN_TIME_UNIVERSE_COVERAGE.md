# Point-in-time listed-equity universe coverage

`scripts/point-in-time-universe-coverage.mjs` measures a provider's observed instrument membership against a separately archived official EGX listed-equity universe for the exact same session.

## Required evidence

- The expected-universe source must be registered as `official_primary` and explicitly approved for `collect`, `store` and `process`. The default source-permission registry currently keeps these uses closed; this module does not open them.
- The expected universe must be a fully verified archive-reader record with `universeKind: "listed_equity"`, a single exact session, unique checksum-valid Egyptian ISINs, and retrieval/archive knowledge timestamps no later than the supplied decision timestamp.
- Each compared provider snapshot must also be fully verified, have one terminal record for that source/session, and use unique canonical Egyptian ISINs.
- The evaluator never derives an expected universe from the union of observed providers. Missing and unexpected members are reported separately.

## Output and limits

Per provider, the evaluator reports expected, reported, price-observed, no-bar, matched, missing and unexpected counts plus a descriptive coverage ratio. An instrument listed in the provider batch without a valid same-session daily OHLCV bar is not counted as price-observed. It does not score source quality, certify price accuracy, determine rights, or make a provider selector-eligible.

Tests use synthetic fixtures only. No official universe was fetched, no real market data was processed, and no source permissions were changed. The current empty temporal identity template and denied EGX automated-use permissions mean real coverage remains unavailable until authoritative point-in-time records and explicit rights approvals exist.
