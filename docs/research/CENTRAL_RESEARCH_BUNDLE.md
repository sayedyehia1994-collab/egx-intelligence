# Central Research Bundle

## Purpose

The central research bundle is a completeness and traceability index for the full-universe EGX research workflow. It consolidates source reports; it does not approve a strategy, forecast, or trading decision.

## Required report families

The workflow requires all 17 reports before marking the bundle complete:

1. Technical-engine coverage and calculation audit.
2. Multi-horizon technical-factor research.
3. Same-session scanner parity diagnostic.
4. Overlapping OHLCV source parity audit.
5. Corporate-action register audit.
6. Corporate-action price-window diagnostics.
7. Historical price-discontinuity ledger.
8. Issuer-event study.
9. Chronological factor discovery.
10. Multi-factor robustness.
11. Capital-constrained portfolio simulation.
12. Strategy-candidate diagnostics.
13. Strategy excursion diagnostics.
14. Per-ticker behavior fingerprints.
15. Full-universe market-data quality audit.
16. Price-event context crosswalk separating event context from hard-regime quarantine.
17. Capital-increase price-basis diagnostic, including primary-evidence and factor-discrimination gates.

The orchestrator preserves each report's status and key audit fields, surfaces event, parity, hard-regime quarantine, and capital price-basis diagnostics, and fails the workflow if a required report is missing or cannot be parsed. The technical-parity report also exposes the counts of session-aligned and price-matched histories separately; zero price-matched histories are not formula certification. The discontinuity ledger retains its largest flagged transitions for triage, without asserting that a flag proves a bad print or corporate action.

## Interpretation and safety

- A complete bundle means all required source reports were produced and parsed. It does not mean every report passed a quality gate.
- Registered corporate-action windows remain research-only and are not performance-admissible until primary source, effective date, action terms, vendor price basis, and independent series reconciliation are all established; automatic price adjustment remains disabled.
- Price discontinuities remain research flags until reconciled; no automatic adjustment is inferred from price jumps.
- The surviving ticker universe is not point-in-time and has survivorship bias.
- The 2024–2026 interval is previously viewed diagnostic data, not an untouched holdout.
- Price-only gross returns are not executable net performance or total returns.
- Production eligibility, BUY signals, short-selling, leverage, and automated trading remain false.

## Validation

The contract test covers complete and incomplete bundles, all 17 required report families, event/price anomaly summaries, scanner parity zero-comparison handling, secondary-only capital-event evidence, and the non-production decision gate.
