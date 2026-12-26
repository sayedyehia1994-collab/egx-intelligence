# EGX Intelligence — Data Dictionary & Snapshot Contract

This document describes the currently imported snapshot. It is a source inventory, not a claim that every field is independently verified or suitable for trading.

## Snapshot identity and time

| File | Meaning | Primary date/time fields |
|---|---|---|
| status.json | Operational status of the legacy source pipeline | session, expected_session, freshness.checked_at, last_success_at |
| market_summary.json | Egyptian Exchange daily market report summary | session_date |
| screener.json | Cross-sectional stock scanner snapshot | session_date, asof, fetched_at |
| fundamentals.json | Per-ticker fundamental metric snapshot | asof |
| signals.json | Per-ticker technical signal components | asof |
| levels.json | Per-ticker support/resistance output | asof, generated_at |
| patterns.json | Historical pattern research output | asof, session, measured_at per row where present |
| probability.json | Statistical model scores and model metadata | asof |

**Important:** session date is the trading session represented by a record. fetched_at/generated_at/checked_at are process timestamps. They are not interchangeable. The imported snapshot is historical and is not a live feed.

## Screener schema

Rows in `screener.json` are positional arrays. The authoritative field order is the `fields` array in that same file. Do not assume column positions independently of it.

| Field | Interpretation | Unit / type | Missing-value rule |
|---|---|---|---|
| ticker | Provider/security symbol | string | Required identity |
| name, name_ar | English / Arabic display name | string | May be absent |
| price | Scanner price | EGP per share | null/empty means unavailable |
| change | Price change | percent | Preserve source scale |
| volume | Traded volume | shares | Do not infer from turnover |
| turnover | Traded value | source currency; expected EGP | Preserve raw value |
| relvol | Relative volume | ratio | Not a percentage |
| avgvol30 | Average volume over 30 sessions | shares | Preserve source definition |
| mcap | Market capitalization | source currency; expected EGP | Do not mix with turnover |
| pe | Price/earnings | multiple | Negative/undefined cases require interpretation |
| eps | Earnings per share | EGP/share | Missing is not zero |
| div_yield | Dividend yield | percent in source snapshot | Confirm source convention before recomputing |
| pb | Price/book | multiple | Negative values may reflect negative equity/book value |
| roe | Return on equity | source percentage convention | Confirm denominator and period |
| perf_1w, perf_1m, perf_3m, perf_6m, perf_ytd, perf_1y | Historical price performance | percent | Corporate-action and adjustment policy must be confirmed |
| sma20, sma50, sma200 | Simple moving averages | EGP/share | Requires validated adjusted/unadjusted bar basis |
| rsi | Relative Strength Index | index points, usually 0–100 | Formula/period must be confirmed |
| adx | Average Directional Index | index points | Formula/period must be confirmed |
| tech, tech_ma, tech_osc | Provider technical summaries | categorical/source values | Not independently recomputed |
| high_52w, low_52w | 52-week range | EGP/share | Source adjustment policy must be confirmed |
| beta | Market sensitivity estimate | coefficient | Benchmark/window not yet documented |
| volatility | Provider volatility estimate | source-defined | Window/annualization not yet documented |
| sector, industry, sector_ar | Classification | text | Classification source not yet normalized |
| delay | Provider feed label | text | Indicates source feed status; not a freshness guarantee |
| logoid | Provider logo identifier | text | Presentation-only |
| dist_52w | Distance to 52-week reference | source-defined percent | Formula should be independently checked |
| above_sma50, above_sma200 | Price relative to moving average | boolean | Null remains unknown |

All remaining screener fields are retained as received. Field coverage and malformed values are emitted by `scripts/audit-data.mjs`.

## Other data objects

- `fundamentals.tickers[ ticker ]`: close, market_cap, pe, eps, div_yield, eps_growth, revenue_growth, income_growth, pb, roe, debt_equity, plus companion `*_state` fields. A state of `missing` must not be rendered as zero.
- `signals.tickers[ ticker ]`: source signal components including value-area flags, 20-session high, CCI, Supertrend and Ichimoku components. These are raw source outputs until formulas and bar inputs are independently verified.
- `levels.tickers[ ticker ]`: close, bars, support/resistance arrays. Each level's `p` is a price and `d` is a source date; the pivot/touch methodology remains source-defined.
- `patterns.rows[]`: pattern label, side, sample count, returns and hit metrics. If verdict is `مش مقاس`, metrics are not approved for performance interpretation, even if raw numeric columns exist.
- `probability.json`: model metadata, weights, scores, fit/holdout counts and base rate. The documented target is +2% within one session; this is not a guaranteed forecast. Calibration, leakage, and walk-forward robustness remain validation gates.
- `status.panel_freshness`: source universe health at its recorded check time; dormant tickers are not necessarily stale. A historical pass does not mean the snapshot is current now.

## Identity and normalization rules

1. Preserve provider ticker as `source_ticker`; introduce a separate canonical instrument ID only after alias/ISIN/exchange verification.
2. Never join securities by company display name.
3. Do not silently merge ticker aliases, rights issues, preferred shares, or instruments with suffixes.
4. Store raw source values alongside normalized values and transformation metadata.
5. Store session date, fetched timestamp, provider, currency, adjustment basis and schema version separately.
6. Missing, not applicable, zero and stale are distinct states.
7. Do not calculate adjusted returns or indicators until splits, dividends and trading-calendar handling are documented.

## Known validation limits

The current audit validates structure, ticker coverage and basic type consistency. It does not certify provider accuracy, accounting comparability, corporate-action adjustments, indicator formulas, or predictive performance. Those require separate source reconciliation and historical tests.


## Conservative ticker master

The initial registry is stored at `data/reference/ticker-master.json` and contains one record for each source ticker in the imported screener snapshot. It preserves source ticker, source display names, sector/industry labels and snapshot provenance. It deliberately does not assign canonical instrument IDs, merge similar company names, or infer ticker aliases. Every imported record is marked `source_symbol_unverified`; this status must not be treated as authorization for automated trading. The registry is reproducibly built by `scripts/build-ticker-master.mjs` and checked by `scripts/test-ticker-master.mjs`.
