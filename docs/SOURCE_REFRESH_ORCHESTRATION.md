# Independent source refresh orchestration

## Purpose

A source failure must not terminate the refresh cycle for every other source. Each provider has its own permission decision, adapter, outcome, and error record. The orchestrator runs adapters sequentially so provider-specific pacing and retry policies can remain local to each adapter.

## Execution contract

`scripts/source-refresh-orchestrator.mjs`:
1. Validates the independent source-permission registry before doing any work.
2. Evaluates `collect`, `store`, and `process` permissions separately for each requested source.
3. Never invokes an adapter when a required permission is denied, prohibited, unknown, or missing.
4. Reports an unconfigured adapter explicitly; it does not treat the absence of an adapter as a successful refresh.
5. Catches an adapter failure, records a bounded error code, and continues to the next source.
6. Keeps raw provider payloads out of the orchestration status record.
7. Reports `success` only when all requested sources succeed. Mixed success/failure/blocked/not-configured outcomes are `partial`; no permitted sources is `blocked`; only failed attempts is `failed`.

The output is an in-memory run summary. A later persistence layer must append it to the versioned update-run contract rather than overwrite previous observations.

## Current boundary

This change adds orchestration and synthetic tests only. No source adapter is connected, no provider is queried, and no live update is claimed. The current source-permission registry has zero approved collection/storage/processing combinations, so real adapters remain blocked until written or published rights evidence is reviewed and recorded.

No paid feed, hidden endpoint, unauthorised scraping, or credential is used. A future provider adapter must independently satisfy its own terms, rate limits, provenance, coverage, adjustment-basis and point-in-time checks before it can be injected into the orchestrator.
