# Technical indicator and research-output registry

**Baseline:** 2026-12-27 · **Imported snapshot:** 2026-12-24

The machine-readable source of truth is `data/reference/technical-indicator-registry.json`. It inventories imported metrics, independent calculation status, exact formula confidence, warm-up, missing values, gap and adjustment treatment, look-ahead controls, parity status and UI consumers.

## Key rules
- The independent engine currently implements SMA, RSI, ATR, ADX/+DI/-DI, CCI and relative volume as isolated calculations.
- Imported CCI and relative-volume parameters are not assumed to match the independent engine defaults.
- Supertrend, Chandelier, PSAR, swing, Ichimoku and support/resistance are blocked from parity until their original parameters and event semantics are verified.
- Value-area breakout and divergence have partial source rule text, but still need implementation and independent historical tests.
- The probability snapshot is a one-session +2% model, not a multi-horizon forecast. Its recorded fit/holdout split does not by itself prove leakage-free calibration.
- Pattern coverage is partial: 54 measured rows out of 91 and 24 graded rows.
- Opportunity-radar score is a setup ranking, not a return forecast or BUY authorization.

## Acceptance discipline
A metric cannot be called complete merely because a field exists in an imported JSON file. It must have a documented formula and parameters, a validated input basis, warm-up/missing semantics, gap handling, prefix-invariance and edge-case tests, parity diagnostics where an imported reference exists, and visible provenance in the product.
