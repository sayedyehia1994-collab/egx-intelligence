# Prospective Experiment Trial Registry

## Purpose

The registry is a prospective governance ledger for experiments run by EGX Intelligence. It exists to make trial selection auditable and to prevent a strategy from being presented as statistically validated after unrecorded parameter searches.

It is not a strategy, signal generator, broker connection, execution engine, or proof of profitability.

## Capture policy

- Capture mode is `prospective_only`. Historical experiments are not backfilled as if they had been preregistered.
- Every trial must have a stable trial ID and family ID, falsifiable hypothesis, strategy ID, exact code commit, SHA-256 data snapshot, SHA-256 universe definition, named feature set, complete protocol and protocol hash.
- Development, validation and holdout windows must be valid calendar dates, strictly chronological and non-overlapping.
- The holdout must be declared `not_accessed` and begin after `policy.previouslyViewedThrough`. The already inspected 2024–2026 period cannot be relabelled as an untouched holdout.
- The protocol fixes the primary metric, costs per side, long-only status, no leverage and no automatic execution before the trial starts.
- Results must be attached after preregistration, carry the same protocol hash, include an artifact SHA-256 and valid start/completion timestamps.
- Trial IDs and results are single-assignment. Corrections are appended as explicit invalidation events; historical events are never edited or deleted.
- A holdout can be revealed only after every trial in its registered family has a result or has been invalidated, and only after the declared holdout end date. The reveal event must carry the holdout artifact SHA-256 and a reason.
- Once a holdout window is revealed, overlapping future registrations or a second reveal are rejected. This prevents repeated peeking and re-use of the same final test period.
- The event chain hashes each canonical event and links it to the prior event. Audits reject modified payloads, reordered events, broken links, duplicate IDs and backward timestamps.

## Registry state

The initial committed registry is intentionally empty. This is the correct state: none of the already inspected research was registered prospectively before it was run. An empty registry is not a validation failure; it means the platform is not yet entitled to claim that historical trial-selection bias has been measured.

## Event operations

The module exports `appendRegistryEvent(registry, eventType, payload, occurredAt)`. A registration event uses `trial_registered`; a result is attached with `result_attached`; and a trial that must no longer be considered is retained in history through `trial_invalidated` with a reason. Final holdout disclosure is recorded with `holdout_accessed`; it is rejected until every trial in the family has a result or has been invalidated and the holdout window has ended. The event records the artifact SHA-256 and reason, and the consumed window cannot be reused.

For a new trial, compute `protocolHash = sha256(protocol)` using the module's canonical hashing function. Capture the exact commit and data/universe hashes before execution. Do not edit a registered event to fix a mistake: invalidate the incorrect trial and preregister a new ID.

## PBO and DSR boundary

The audit deliberately returns `pbo: null` and `dsr: null`. Merely counting trials is not enough.

PBO requires a complete, comparable matrix of trial returns over common observations and a defensible combinatorially symmetric cross-validation partition design, with dependence and leakage handled. The new `scripts/purged-combinatorial-validation.mjs` provides a tested leakage-control split-plan primitive (chronological groups, label-interval purging and post-test embargo), but it does not yet compute PBO or consume the full prospective trial-return matrix. DSR requires validated periodic net returns, a defensible effective number of independent trials, benchmark/selection context and the relevant return-distribution assumptions. A single aggregate return per trial is insufficient for either calculation.

A future untouched holdout is a separate final check; it must not be used to iterate, rank or tune candidates. If it is inspected, it ceases to be untouched.

## Matrix readiness gate

Before any PBO implementation, build a common-sample matrix and run `scripts/trial-return-matrix-audit.mjs`. The audit binds the matrix to the exact registry hash and registered family, checks common observation coverage and net-of-cost return cells, and rejects incomplete or failed trials. A ready result is only structural readiness for split research; PBO and DSR remain null until their separate statistical assumptions and evidence gates are met. See `docs/TRIAL_RETURN_MATRIX_AUDIT.md` for the contract.

## Safety and interpretation

The ledger accepts only long-only, unlevered trials. It does not authorize BUY signals, short selling, automatic execution or production deployment. All reports remain research-only until independent data rights, point-in-time universe, corporate-action, execution-cost, liquidity, holdout and statistical gates are separately satisfied.


## Post-result invalidation and holdout-consumption guards

A trial cannot be invalidated after a result has been attached. Invalidation is reserved for stopping a trial before its result is recorded; the append-only event history preserves that decision and its reason. An untouched holdout cannot be consumed for a family unless at least one family trial completed successfully, and every family trial has either a recorded result or a prior invalidation. This prevents consuming the final holdout solely for a family whose trials were all abandoned or failed. These are registry-integrity gates, not a substitute for independent review of the evidence artifact.


## Family sealing before execution

All variants in a trial family must be preregistered before any member receives a result or is invalidated. Once execution outcomes begin to enter the append-only registry, the family is sealed against additional variants. This prevents adaptive expansion of the trial family after observing an early result, which would understate multiple-testing and selection bias.
