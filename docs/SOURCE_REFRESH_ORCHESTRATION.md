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

The output is an in-memory run summary with one versioned source-refresh-outcome contract record per source. These records are not persisted by the orchestrator. A later persistence layer must append admitted and publication outcomes to the versioned update-run contract rather than overwrite previous observations.

## Run summary versus persisted update-run records

The orchestrator returns one **refresh-cycle summary** containing the outcomes of all requested sources. It is not itself a single `update-run` contract record: `contracts/v1/update-run.schema.json` describes one source's run. A persistence adapter is still required before any cycle is written to the data-centre status files.

That adapter must:
- emit one versioned per-source update-run record for each source outcome, retaining the source ID and permission decision;
- preserve `blocked` as a no-permission skip and `not_configured` as a no-adapter skip; neither may be mapped to success or to a fabricated zero-row result;
- retain the requested session only when one was actually supplied, and never invent an `asOf`, retrieval timestamp, batch ID or row count;
- keep the cycle-level summary separate from the append-only per-source run history and derive the data-centre latest-status view from those records;
- validate every persisted record against the versioned contract before publication.

The refresh-to-contract mapping is implemented and tested, but persistence and the admission-to-publication caller remain separate. The orchestrator output remains in memory and `update-status.json` remains `not_yet_recorded` until that authorized persistence adapter exists.

## Current boundary

This change adds orchestration and synthetic tests only. No source adapter is connected, no provider is queried, and no live update is claimed. The current source-permission registry has zero approved collection/storage/processing combinations, so real adapters remain blocked until written or published rights evidence is reviewed and recorded.

No paid feed, hidden endpoint, unauthorised scraping, or credential is used. A future provider adapter must independently satisfy its own terms, rate limits, provenance, coverage, adjustment-basis and point-in-time checks before it can be injected into the orchestrator.

## Permission approval byte integrity

Before any injected adapter is invoked, the orchestrator re-reads every retained approval document and verifies its SHA-256 against the independent permission registry. A forged, missing or unsafe evidence path blocks the entire refresh before adapter invocation. Synthetic tests use temporary fixtures only; no real source is approved by the test setup.

## Contract bridge and publication boundary

`scripts/source-outcome-pipeline.mjs` maps each in-memory per-source refresh result to the
versioned `source-refresh-outcome` contract. It preserves blocked and unconfigured states,
records whether an adapter was invoked, carries bounded failure reasons and permission decisions,
and always fixes admission to `not_evaluated / admitted=false`. It does not copy raw provider
payloads.

The same module can build a successful `update-run` record only from an accepted
`data-admission-outcome` and an explicit publication receipt whose source, session and batch
match exactly. A rejected, pending or mismatched admission cannot become a successful publication.
The bridge is pure/in-memory: it does not persist, admit, or publish data itself. A caller must
still run the independent admission gate and a separately authorized persistence/publication step.

The bridge tests use synthetic records only. They do not approve any source or change the current
rights registry.

## Admission outcome emission

The admission gate CLI can additionally emit a versioned `data-admission-outcome` record
alongside its detailed gate report. Supply `--outcome FILE --batchId ID --outcomeRunId ID`
to write the record; its source, session and retrieval time are taken from the evaluated
source/session and snapshot metadata. The outcome is scoped either to bounded internal research
or production. A production-review-eligible result remains `not_evaluated`; it is not a
production approval. Production publication requires an accepted production-scoped outcome
and a matching explicit publication receipt.

This is contract emission only. It does not persist raw market payloads or create a database.


## Append-only outcome persistence adapter

`scripts/persist-outcome-ledger.mjs` provides a separate local append-only persistence boundary for
`source-refresh-outcome` and `data-admission-outcome` records. It validates every record against
its versioned contract before writing, stores the two contract types in separate month-partitioned
JSONL ledgers, rejects duplicate run IDs and conflicting replays, and treats an identical replay
as idempotent. The schema's closed object shape prevents raw provider payload fields from entering
these ledgers.

This is a reusable persistence primitive, not a live ingestion integration. It is tested only with
synthetic fixtures in temporary directories. It is not wired to the scheduled workflow, public
repository data paths, a production database, or any provider adapter. A production caller still
requires an approved storage location, access policy, source rights and explicit publication
authorization. Refresh outcomes and admission outcomes remain separate from the `update-run`
publication ledger; only a matching accepted production admission plus a real publication receipt
can produce a successful `update-run`.

`scripts/source-refresh-persistence-runner.mjs` now connects the permission-gated orchestrator
to that append-only adapter. It runs the refresh cycle, persists only the generated
`source-refresh-outcome` records, and returns the persistence receipt with the in-memory summary.
It does not run admission, write market payloads, or claim publication. Its end-to-end test uses
the current denied source registry and asserts that the injected adapter is never invoked while
the blocked outcome is still recorded in a temporary test ledger.


## Admission outcome persistence runner

`scripts/data-admission-persistence-runner.mjs` accepts the result of an already executed
admission gate, converts it through the versioned admission contract, and appends that outcome
to the separate admission ledger. It does not execute the gate, fetch provider data, or publish
anything. Its integration test invokes the real admission evaluator with an unregistered
synthetic source and verifies that the resulting rejection is persisted, schema-valid, and
idempotent on replay. This proves the denied path only; it does not demonstrate an accepted
production batch or grant source permissions.
