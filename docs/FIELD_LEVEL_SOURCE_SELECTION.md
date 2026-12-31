# Field-level source selection

The selector in `scripts/field-level-source-selection.mjs` ranks already-admitted observations independently for each field. It does not fetch data or grant source permissions.

## Evidence score

Each candidate must carry five upstream quality inputs in the closed interval [0, 1]:

| Dimension | Weight |
|---|---:|
| Source reliability | 25% |
| Freshness | 20% |
| Coverage | 20% |
| Cross-source consistency | 20% |
| Provenance completeness | 15% |

The weighted score is deterministic. Missing or out-of-range evidence rejects the candidate rather than silently treating missing evidence as neutral. Session mismatch, stale observations, future timestamps, and missing values are also rejected.

## Selection and audit

- Selection is independently grouped by instrument identity (ticker or instrument ID) and field; observations for different EGX securities never compete.
- The refresh orchestrator only forwards field observations to selection after that source's normalized batch has passed the independent rights-gated admission and immutable archive handoff. Unadmitted or merely fetched observations cannot win.
- Every observation must match the admitted batch's exact source, session, canonical instrument identity, OHLCV field and numeric value; its timestamp must be timezone-aware and no later than batch retrieval.
- Providers are compared only when currency and adjustment basis match. A mixed-basis instrument is withheld from the unified output rather than combining unadjusted and adjusted prices.
- The orchestrator can emit a `derived_unarchived` unified session batch, with a source ID and evidence score retained per field. This is an in-memory analysis handoff, not a second archive record or a claim of publication approval.
- Equal scores use a stable source-ID tie-break, not arrival order.
- Different values are surfaced as conflicts; the winning value does not erase competing observations.
- Duplicate observations from the same provider for one instrument/field are rejected from that contest; they cannot inflate a provider's influence or create an arbitrary tie.
- The result retains candidate scores, score components, timestamps, selected source IDs, and rejected-candidate reasons.

## Boundaries

This is a ranking layer, not an authorization or admission decision. The existing independent source-permission registry, normalized-batch admission gate, and raw-byte archive handoff remain mandatory. Each provider's raw payload is archived under its own source identity before its field observations can participate in the unified selection. Scores are only as defensible as the upstream evidence used to calculate their dimensions. The current test suite uses synthetic fixtures only; no live market source was contacted.
