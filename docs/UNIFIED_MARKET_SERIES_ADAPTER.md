# Unified market series adapter

`scripts/unified-market-series.mjs` assembles multiple per-session `derived_unarchived` batches for one canonical EGX instrument into a chronological OHLCV series.

## Contract

- The canonical `instrumentId` is mandatory. A ticker may be supplied as an additional check, but ticker text is never the sole identity key.
- Each session contributes exactly one matching instrument and one bar for the batch session date.
- Bars require positive finite open/high/low/close values with internally consistent OHLC ranges. Volume may be absent; such sessions are retained but the series is marked partial and volume-dependent indicators will have gaps.
- Every present OHLC field, and volume when present, must retain field provenance: a source ID listed on the session batch, a score in [0, 1], and a timezone-aware observation timestamp. The winning candidate's value, score and timestamp must exactly match the bar field.
- Every selected source must also resolve to its immutable archive record ID in the session batch. The series carries these source-to-archive references forward by date and field.
- Duplicate sessions are rejected. Accepted bars are sorted chronologically regardless of input order.
- Currency and corporate-action adjustment basis must be constant across the series. If they differ, the whole series is blocked rather than silently combining incomparable prices.

## Output and use

The returned `bars` array is directly compatible with `EGXTechnicalEngine.validateBars()` and `EGXTechnicalEngine.calculate()`. `provenanceByDate` retains the chosen source and evidence for each field. The result is an in-memory analysis adapter only: `ready`, `partial`, or `blocked` does not grant collection, storage, display, redistribution, or publication rights.

Tests use synthetic fixtures only. No live data, credentials, network access, or external historical datasets are required.
