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
6. Validates caller-supplied cycle start timestamps against real Gregorian dates, clock fields, and bounded UTC offsets before any adapter can run.
7. Keeps raw provider payloads out of the orchestration status record.
8. Reports `success` only when all requested sources succeed. Mixed success/failure/blocked/not-configured outcomes are `partial`; no permitted sources is `blocked`; only failed attempts is `failed`.

## Requested-session and timestamp integrity

When a caller supplies `requestedSession`, every non-failed adapter result that supplies an `asOf` value must match it exactly. A mismatched result is recorded as failed and cannot increment success/partial counts. A successful result must always include a real session date, batch ID, and non-negative safe-integer record count. The cycle's caller-supplied `startedAt` timestamp is validated for a real Gregorian date, clock range, and legal UTC offset before any adapter runs.

The orchestrator returns an in-memory refresh-cycle summary. The scheduled daily runner invokes it only after the exact EGX session is confirmed, with an empty adapter map in this phase. The runner embeds the read-only evidence summary in its latest audit snapshot; it does not persist raw provider payloads or claim that any prices were fetched.

## Run summary versus persisted update-run records

The orchestrator returns one **refresh-cycle summary** containing the outcomes of all requested sources. It is not itself a single `update-run` contract record: `contracts/v1/update-run.schema.json` describes one source's run. A persistence adapter is still required before any cycle is written to the data-centre status files.

That adapter must:
- emit one versioned per-source update-run record for each source outcome, retaining the source ID and permission decision;
- preserve `blocked` as a no-permission skip and `not_configured` as a no-adapter skip; neither may be mapped to success or to a fabricated zero-row result;
- retain the requested session only when one was actually supplied, and never invent an `asOf`, retrieval timestamp, batch ID or row count;
- keep the cycle-level summary separate from the append-only per-source run history and derive the data-centre latest-status view from those records;
- validate every persisted record against the versioned contract before publication.

The current daily runner persists the evidence summary as a latest-status diagnostic while retaining the append-only per-source update-run ledger. A separate durable cycle-history contract is still required before claiming long-term persistence of full refresh-cycle outcomes.

## Current boundary

The orchestrator is now wired into the scheduled audit runner for confirmed sessions, but the runner passes no provider adapters. This connects the rights and evidence contracts without querying a provider; synthetic tests only, and no live update is claimed. The current source-permission registry has zero approved collection/storage/processing combinations, so real adapters remain blocked until written or published rights evidence is reviewed and recorded.

No paid feed, hidden endpoint, unauthorised scraping, or credential is used. A future provider adapter must independently satisfy its own terms, rate limits, provenance, coverage, adjustment-basis and point-in-time checks before it can be injected into the orchestrator.

## Permission approval byte integrity

Before any injected adapter is invoked, the orchestrator re-reads every retained approval document and verifies its SHA-256 against the independent permission registry. A forged, missing or unsafe evidence path blocks the entire refresh before adapter invocation. Synthetic tests use temporary fixtures only; no real source is approved by the test setup.
