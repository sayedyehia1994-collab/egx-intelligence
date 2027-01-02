# Integrated research record admission (prospective metadata gate)

## Purpose

This gate defines the metadata required before issuer financial diagnostics and a technical market snapshot may be joined. It is deliberately separate from both calculation engines and reads no financial metric values or OHLCV values.

The gate is not currently a production result pipeline and does not authorize processing any existing archive. It is a prospective admission contract exercised only with synthetic metadata fixtures.

## Required issuer and instrument linkage

A candidate join must provide all three identifiers and match them exactly across the financial record and the market identity record:

- `issuer_id`: stable issuer-level identifier supported by retained issuer evidence. It must not be inferred from display-name similarity.
- `ticker`: the source ticker valid for the relevant market session.
- `canonical_id`: verified canonical instrument identifier.

A mismatch in any identifier withholds the join. Ticker history must be resolved using the existing bitemporal identity ledger and its independent evidence-verification gate; this module does not populate that ledger.

## Financial period and point-in-time rules

Financial metadata must include:

- exact period start and end dates;
- one period kind: annual, quarterly, half-year or nine-month;
- consolidated or standalone reporting basis;
- ISO currency;
- audited or reviewed status;
- publication date.

The technical session cannot precede the financial period end or its publication date. This prevents future information from entering a historical market observation.

The period comparator permits comparisons across years only when issuer/instrument identity, reporting basis, currency, period kind, fiscal start month/day and period duration (within three days) align. Annual versus quarterly, consolidated versus standalone, differing currencies, or materially different period lengths are not comparable. Exact period equality is reported separately from period-basis comparability.

## Market metadata rules

Market identity must explicitly state whether prices are adjusted or unadjusted and whether corporate-action treatment is verified. The market-quality evidence must match the exact ticker, canonical ID, final technical session, bar count and price basis. Fewer than 200 bars is insufficient for the current fully warmed SMA200 research context.

## Rights boundary

Both financial and market source rights must independently approve `collect`, `store` and `process`. Missing rights withhold admission. Ownership of a retained copy does not override upstream source terms.

This gate does not grant display, redistribution, trading or execution permission. It always returns `tradeEligible: false`.

## Validation

```sh
node --check assets/research-record-admission.js
node scripts/test-research-record-admission.mjs
```

The tests use synthetic metadata only. They cover identity mismatch, annual/quarterly separation, standalone/consolidated separation, point-in-time publication, price-basis mismatch, unverified corporate-action treatment, rights denial and insufficient technical history.

## Current limitation

The gate is an isolated admission component. It is not yet wired to the application UI or the integrated analysis call path. No historical issuer metrics or market archive has been processed by this component.
