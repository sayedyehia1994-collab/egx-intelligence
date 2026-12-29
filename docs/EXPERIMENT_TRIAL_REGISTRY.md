# Prospective Experiment Trial Registry

## Purpose

The registry records research hypotheses and their exact evaluation protocol **before** the experiment is run. It is a prospective audit trail, not a performance leaderboard and not a substitute for a valid out-of-sample design.

## Integrity model

- The registry is an append-only event sequence.
- Each event contains a monotonic sequence number, event type, UTC timestamp, payload, previous-event hash and SHA-256 event hash.
- Hashes are calculated over canonical JSON with recursively sorted object keys.
- A changed, removed, reordered or inserted event breaks the chain and fails validation.
- A trial ID may be registered once. A result may be attached once and must reference the exact preregistered protocol hash.
- A result run must start no earlier than its registration timestamp. Result artifacts are identified by SHA-256.
- Invalidations are additional events with a reason; prior registrations and results remain visible.

## Required preregistration

Each registration records a stable trial and family ID, falsifiable hypothesis, strategy ID, code commit, data snapshot hash, universe definition hash, named feature set, canonical protocol and protocol hash.

The protocol must declare non-overlapping chronological development, validation and holdout periods, the primary metric and per-side cost assumption. The holdout must be marked `not_accessed` and start after the last previously viewed date, currently 2026-12-27. Only long-only, unlevered, non-automated research is admissible.

## Bias-estimation boundary

The current repository registry is intentionally empty. Existing experiments predate prospective registration and must not be retroactively counted as if they had been preregistered.

PBO and DSR are **not calculated** by this first registry tranche. The audit always reports them as `null` / `not_estimable` until the platform has:
- a demonstrably complete prospective trial family, including failed and abandoned trials;
- common-sample return matrices and a valid combinatorial partition design for PBO;
- validated periodic net-return series, an effective independent trial count, and appropriate dependence/sample-size controls for DSR;
- a genuinely untouched holdout that has not been used for research, model selection or threshold choice.

The 2024-2026 data is already viewed diagnostic data and is not eligible as an untouched holdout. A low p-value from a partial or retrospectively assembled registry is not evidence of no selection bias.

## Validation

Run locally:

```bash
node --check scripts/experiment-trial-registry.mjs
node scripts/test-experiment-trial-registry.mjs
node scripts/experiment-trial-registry.mjs --registry data/research/experiment-trial-registry.json --out /tmp/egx-experiment-trial-registry-audit.json
```

The audit is included in the central research bundle. An empty or incomplete registry raises an explicit quality warning and cannot authorize a strategy, BUY signal, short selling, leverage or automatic execution.
