# EGX Intelligence — Architecture

## Objective
Build an independent Egyptian equities research platform using verified assets from the legacy repository without modifying that repository or treating every legacy output as production-ready.

## Layers
1. **Source adapters** — EGX daily reports, scanner snapshots, Mubasher history and other explicitly identified providers.
2. **Immutable raw snapshots** — original payloads with source, fetch time, session date, checksum and schema version.
3. **Normalization** — ticker identity, currency, corporate actions, trading calendar and missing-value semantics.
4. **Research engines** — fundamentals, technical indicators, patterns, probability, risk and portfolio analytics.
5. **Validation** — data quality gates, unit tests, walk-forward tests, leakage checks and benchmark comparisons.\n6. **Decision policy** — interpretable setup ranking, calibrated multi-horizon target/stop probabilities, and risk-based trade eligibility.
6. **Presentation API** — stable read-only data contracts consumed by the web interface.
7. **User interface** — screener, financial analysis, technical research, portfolio and alerts.

## Non-negotiable rules
- The legacy repository is read-only for this migration.
- Raw data and calculated outputs are stored separately.
- Every record retains source, session/as-of date and measured-at timestamp.
- Missing is not zero; stale is not current; skipped is not failed.
- No look-ahead bias: features at time t may only use information available by t.
- Corporate-action adjustments must be explicit, auditable and applied once.
- A statistical probability must identify its target, training window, holdout window and calibration.
- No strategy is promoted because of a single backtest metric.
- No unverified historical archive is promoted to production.
- Every displayed signal includes a plain-language explanation and limitations.

## Current implementation
The first independent web shell reads a curated, immutable snapshot under `data/legacy-snapshot/`. It is a research preview, not a live trading terminal. The data adapter and engine contracts are introduced separately from the UI so providers and calculations can be replaced without rewriting the product.

## Proposed repository layout
```
assets/                  UI styles and browser application
data/legacy-snapshot/    immutable imported source snapshots
data/raw/                future immutable provider payloads
data/normalized/         normalized market records
data/derived/            validated engine outputs
docs/                    architecture, methodology, audit and roadmap
src/adapters/            provider integrations
src/core/                schemas, dates, tickers and quality gates
src/engines/             independent research engines
tests/                   unit, integration and historical validation
.github/workflows/       CI and scheduled ingestion
```
