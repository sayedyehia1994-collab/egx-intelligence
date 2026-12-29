# Technical-analysis closeout — 29 December 2026

## Decision

**The technical engine implementation is merged. The technical research subsystem is not production-approved and is currently withheld pending data rights and evidence.** No BUY/SELL recommendations, short-selling signals, forecasts, or automated execution are enabled.

## 1. Implementation status

- PR #106 merged the core technical engine and its validation suite.
- Implemented indicators include SMA/EMA/WMA/DEMA/TEMA/HMA, RSI, MACD, Bollinger, Stochastic, CCI, ATR, DMI/ADX, MFI, OBV, CMF, Donchian and Ichimoku.
- Additional modules cover trend/volatility, confirmed swing structure, support/resistance descriptions, candlestick patterns, classical chart-pattern candidates, breakouts/retests and retrospective event studies.
- Unit and contract tests passed. Passing code tests do not certify the source data, formula parity against an independent licensed reference, or strategy performance.

## 2. Last auditable engine and market-quality evidence

Latest full-universe technical engine audit available before the source-rights hold:

- Audit as-of: **2026-12-27**.
- Expected/loaded: **264 / 264** ticker files; missing files: 0.
- Bars: **395,775**; invalid bars: 1; invalid indices: 0; array-length mismatches: 0.
- Engine classification: **153 pass, 110 review, 1 blocked**.
- Usable histories in the factor lab: 246; short-history tickers: 17; observations: 346,033.

Independent market-data-quality classification:

- **96 pass, 145 review, 23 blocked**.
- Corporate-action price basis is not verified.
- Point-in-time universe is unavailable.
- Rights to use the data for automated decisions are not verified.
- Trade gate remains blocked.

## 3. Same-session parity is not established

The last parity audit compared a screener session of **2026-12-29** with a chart archive ending **2026-12-27**:

- Screener rows: 299.
- Missing chart files: 36.
- Stale histories: 262.
- Same-as-of histories: 0.
- Price matches/mismatches: 0 / 0.
- No independent indicator-formula comparison was possible.

The source repository's chart index later advanced to 2026-12-29, but that does not retroactively update or validate the engine audit. No new technical audit was run against that data after the rights gates were activated.

## 4. Factor evidence is exploratory, not confirmatory

The last factor lab used data through 2026-12-27 and evaluated 66 feature-horizon tests.

- Primary two-way block bootstrap: **0/66 FDR passes**, minimum q-value 0.065868.
- Event-quarantined two-way block bootstrap: **0/66 FDR passes**, minimum q-value 0.065868.
- Temporal block permutation: 33 available and 33 unavailable tests; 12 nominal q-values at or below 0.05. This family is explicitly classified as a retrospective diagnostic, not independent or confirmatory validation.
- 2024–2026 was previously inspected and is not an untouched holdout.
- No prospective trials are registered. The return matrix is unavailable; PBO and DSR are null; no trial-family CPCV plan exists.

**Conclusion:** no technical factor or strategy is statistically approved for production.

## 5. Source freshness and integrity

The source repository currently has a chart-data index through 2026-12-29, but the last full refresh did not complete:

- market_summary.json remains at 2026-12-27.
- The panel file is missing; the OHLC refresh is blocked.
- The archive step was not attempted.
- The last full refresh status is failed.

A previous run failed the session guard because market_summary.json did not match the 2026-12-29 session. The chart index advancing alone is not a complete data refresh.

## 6. Data rights: automated collection and research are blocked

Two upstream sources used by the source repository require explicit rights review before further automated collection, non-display processing, derived-metric display or public redistribution:

- **Mubasher:** https://www.mubasher.info/s/Terms — its published terms describe downloads as personal-use-only and require written permission for commercial use; the project has no written permission covering its automated ingestion, research and display use.
- **TradingView:** https://www.tradingview.com/policies/ — sections 3 and 12 restrict automated collection by robots/scrapers/crawlers without prior express written consent and impose display-only/non-display restrictions. The source code calls the Egypt scanner endpoint from fetch_scan.py and fetch-screener.py.

Rights manifests are pending, with all required use flags false:

- egx-screener-site/docs/data-source-rights/mubasher.json
- egx-screener-site/docs/data-source-rights/tradingview.json

The source workflows now fail closed before Mubasher/TradingView collection. The EGX Intelligence validation workflow runs code and prospective-governance tests, but skips all 162 historical-data steps while either source remains unapproved. This is intentional.

## 7. Free/official alternatives reviewed

- EGX's beta website publishes public market pages, index histories and official reports, but no clear open license for automated bulk reuse or redistribution was confirmed.
- EGID describes itself as the authorized/sole EGX market-data provider and offers live/delayed and historical market-data services. The public API documentation is not itself a free/open redistribution license.
- No paid feed or API has been purchased or added.

## 8. Release criteria to reopen historical research

1. Written permission or authoritative terms must cover automated collection, internal/non-display research processing, derived-metric display and public redistribution for each source.
2. The refresh must complete all session guards, including panel and market-summary alignment.
3. A new 264-ticker engine audit and same-session parity audit must run on the permitted dataset.
4. Indicator parity must use a same-session, independently licensed reference.
5. Corporate-action basis, ticker identity and point-in-time universe controls must be verified.
6. Factor research must use a genuinely prospective trial registry and untouched validation/holdout evidence, with costs and execution assumptions included.
7. Until those criteria pass, trade eligibility remains false.

## Related implementation and control changes

- EGX Intelligence PR #106 — core technical engine.
- Source repository PR #31 — index-series metadata repair.
- Source repository PR #37 — Mubasher rights gate and protection against stale refresh commits deleting policy files.
- Source repository PR #40 — TradingView rights gate.
- EGX Intelligence PR #125 — prospective experiment registry and bias-aware validation.
- EGX Intelligence PR #126 — historical research withheld pending source rights.
- EGX Intelligence PR #127 — require both Mubasher and TradingView rights.

## Validation refresh — PR #130 / 29 December 2026

- The independent `safety_controls` job now evaluates the Mubasher and TradingView rights evidence locally before any legacy-data checkout. Its historical checkout was skipped in run #2450 because the required approvals remain unverified.
- The main validation job also reports the rights-withheld state in the GitHub Actions step summary. The independent safety job reports the same state separately.
- Run #2450 completed successfully with no failed steps. Technical-engine unit/prefix tests, prospective trial registry, trial-return matrix readiness, CPCV plan and source-rights contract tests passed.
- The full-universe technical audit and legacy historical-data steps were skipped by design. Only prospective governance artifacts were produced; this run is not a fresh 264-ticker audit, same-session parity result or strategy validation.
- PR #131's isolated technical indicator edge-case/no-lookahead suite also passed in run #2449. It changes tests only; no production indicator formula was modified.
- PR #130 and PR #131 remain Draft and unmerged. Main is unchanged by these follow-ups. No historical processing, paid data access, automated collection or trade authorization was enabled.
