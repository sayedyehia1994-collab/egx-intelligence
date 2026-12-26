# Delivery Roadmap

Status labels: DONE = implemented and verified in this repository; IN PROGRESS = being built; NOT STARTED = not yet implemented.

| Stage | Scope | Status | Acceptance gate |
|---|---|---|---|
| 0 | New repository, independent UI shell, snapshot import and provenance | DONE | Build loads without fabricated market values; legacy repo unchanged |
| 1A | Structural snapshot contract and CI validation | DONE | Required objects, unique tickers, row widths and explicit freshness fields validated |
| 1B | Data dictionary, field coverage and ticker cross-check audit | DONE | CI emits field coverage, ticker-universe gaps and timestamp consistency warnings |
| 1C | Canonical ticker master, aliases and source adapters | IN PROGRESS | Instrument identity reconciled against authoritative EGX/provider identifiers |
| 1D | Normalized storage, corporate actions and freshness gates | NOT STARTED | Raw/normalized separation, adjustment policy and stale-data blocking tested |
| 2 | Screener and fundamental analysis | IN PROGRESS | Every filter traceable to a named field, unit and source; accounting periods comparable |
| 3 | Technical indicators, levels and chart research | NOT STARTED | Recomputed outputs match documented formulas and validated bars |
| 4 | Multi-horizon profit-first forecasting | NOT STARTED | Independent fast/short/medium/extended/long models; walk-forward, calibration and positive net expectancy gates |
| 5 | Portfolio, risk, exits and alerts | NOT STARTED | Position sizing, drawdown and exit logic tested independently |
| 6 | Backtesting and robustness | NOT STARTED | Costs, slippage, survivorship and corporate actions included |
| 7 | Production automation, monitoring and deployment | NOT STARTED | CI green, freshness alarms, rollback and reproducible builds |

## Completed in this engineering increment
- Added an initial 299-record source ticker master generated from the imported screener snapshot. All records remain explicitly unverified; canonical IDs and aliases are intentionally blank until authoritative reconciliation.
- Added a deterministic ticker-master builder and CI contract test for universe parity, uniqueness and non-inferred identity fields.
- Added a field-level data dictionary for the imported snapshot.
- Added a CI data audit for row shape, duplicate/missing tickers, numeric-field type validity, cross-file ticker coverage and session-date consistency.
- Kept all imported legacy snapshot files unchanged.
- Audit warnings are reported separately from contract failures; historical date differences are not silently rewritten.

## Next implementation priorities
1. Reconcile the conservative source ticker master against authoritative EGX/provider identifiers.
2. Define normalized instrument, session, quote and fundamental record contracts.
3. Add source adapters that preserve raw payloads and provenance.
4. Add explicit freshness gates before data can enter any screener or signal.
5. Recompute financial and technical outputs only after source and formula verification.
6. Build independent datasets and walk-forward models for fast (1–5 sessions), short (1–4 weeks), medium (1–3 months), extended (3–6 months) and long (over 6 months) horizons; expose forecasts only after positive net expectancy and calibration gates pass.

## Definition of done
A feature is not done merely because it appears on screen. It must have a documented input contract, a source and timestamp, missing-value handling, tests, and a visible explanation of its limitations.


## Profit-first decision policy update
- The product is no longer constrained to a 2–5 session holding period or a fixed +2%/+3% objective.
- Rank opportunities by evidence for positive net return after realistic execution costs and risk, across independent time horizons.
- Keep positive-return probability, expected net return, stop-first risk, technical setup score and data confidence separate.
- A verified ticker and a high technical score are not sufficient for BUY; a validated horizon-specific model with positive net expectancy is mandatory.
- Until those models and historical datasets exist, the radar must label forecasts unavailable and keep execution eligibility closed.
