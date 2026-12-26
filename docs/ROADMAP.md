# Delivery Roadmap

Status labels: DONE = implemented and verified in this repository; IN PROGRESS = being built; NOT STARTED = not yet implemented.

| Stage | Scope | Status | Acceptance gate |
|---|---|---|---|
| 0 | New repository, independent UI shell, snapshot import and provenance | DONE (deployment activation pending) | Build loads without fabricated market values; legacy repo unchanged |
| 1 | Data contracts, ticker master, source adapters and freshness controls | IN PROGRESS | Schema tests, source timestamps, duplicate and missing-data checks |
| 2 | Screener and fundamental analysis | IN PROGRESS | Every filter traceable to a named field, unit and source |
| 3 | Technical indicators, levels and chart research | NOT STARTED | Recomputed outputs match documented formulas and validated bars |
| 4 | Patterns and statistical probability | NOT STARTED | Walk-forward holdout, calibration, leakage and sample-size gates |
| 5 | Portfolio, risk, exits and alerts | NOT STARTED | Position sizing, drawdown and exit logic tested independently |
| 6 | Backtesting and robustness | NOT STARTED | Costs, slippage, survivorship and corporate actions included |
| 7 | Production automation, monitoring and deployment | NOT STARTED | CI green, freshness alarms, rollback and reproducible builds |

## First release priorities
1. Complete the data catalog and schema contracts.
2. Preserve the legacy source snapshots and audit their field-level meanings.
3. Normalize the stock universe and ticker identity.
4. Rebuild the financial and technical views on validated contracts.
5. Re-measure the legacy engines; do not copy historical grades blindly.
6. Add portfolio and risk workflows only after market data and corporate actions are reliable.

## Definition of done
A feature is not done merely because it appears on screen. It must have a documented input contract, a source and timestamp, missing-value handling, tests, and a visible explanation of its limitations.


## Active engineering notes (2026-12-26)
- Fixed numeric rendering so `null`, empty strings and booleans remain missing (`—`) instead of being coerced to zero.
- GitHub Pages site creation is not permitted to the current Actions integration. The workflow no longer attempts privileged site creation; enable Pages once in repository Settings → Pages → Build and deployment → GitHub Actions, then rerun the deploy workflow.
