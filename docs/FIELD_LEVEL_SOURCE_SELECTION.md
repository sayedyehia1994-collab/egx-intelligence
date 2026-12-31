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

- Selection is per field, not per ticker or provider.
- Equal scores use a stable source-ID tie-break, not arrival order.
- Different values are surfaced as conflicts; the winning value does not erase competing observations.
- The result retains candidate scores, score components, timestamps, selected source IDs, and rejected-candidate reasons.

## Boundaries

This is a ranking layer, not an authorization or admission decision. The existing independent source-permission registry and market-data admission gate remain mandatory. Scores are only as defensible as the upstream evidence used to calculate their dimensions. The current test suite uses synthetic fixtures only; no live market source was contacted.
