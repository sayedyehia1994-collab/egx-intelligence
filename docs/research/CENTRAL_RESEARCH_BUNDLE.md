# Central Research Bundle

## Purpose

The central research bundle is a completeness and traceability index for the full-universe EGX research workflow. It consolidates source reports; it does not approve a strategy, forecast, or trading decision.

## Required report families

The workflow requires all 19 reports before marking the bundle complete:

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
11. Factor-interaction research.
12. Prospective experiment-trial registry audit.
13. Prospective trial-return matrix readiness audit.
14. Trial-family purged combinatorial cross-validation plan.
15. Capital-constrained portfolio simulation.
16. Strategy-candidate diagnostics.
17. Strategy excursion diagnostics.
18. Per-ticker behavior fingerprints.
19. Full-universe market-data quality audit.

The orchestrator preserves each report's status and key audit fields, surfaces event and parity diagnostics, and fails the workflow if a required report is missing or cannot be parsed. The technical-parity report also exposes the counts of session-aligned and price-matched histories separately; zero price-matched histories are not formula certification. The discontinuity ledger retains its largest flagged transitions for triage, without asserting that a flag proves a bad print or corporate action.

## Interpretation and safety

- A complete bundle means all required source reports were produced and parsed. It does not mean every report passed a quality gate.
- Corporate-action adjustment remains disabled unless primary source, effective date, action terms, vendor price basis, and independent series reconciliation are all established.
- Price discontinuities remain research flags until reconciled; no automatic adjustment is inferred from price jumps.
- The surviving ticker universe is not point-in-time and has survivorship bias.
- The 2024–2026 interval is previously viewed diagnostic data, not an untouched holdout.
- Price-only gross returns are not executable net performance or total returns.
- Production eligibility, BUY signals, short-selling, leverage, and automated trading remain false.

## Validation

The contract test covers complete and incomplete bundles, all 15 required report families, event/price anomaly summaries, scanner parity zero-comparison handling, and the non-production decision gate.


## Per-session price coverage diagnostic

The per-session instrument coverage reconciler is a separate Control Center input, not one of the 19 central research-bundle artifacts. When supplied, it reports active-universe OHLCV bar coverage separately from session-classification coverage and unresolved provider-missing instruments. Its current output remains `PROVISIONAL_NOT_ADMITTED`; the Control Center records it as `review_required`, never as a passing price-history gate. A 100% synthetic fixture or externally asserted evidence flag cannot authorize market-data admission. Retained original-byte verification, authoritative point-in-time universe proof, source permissions and the independent market-data admission gate remain separate requirements.
