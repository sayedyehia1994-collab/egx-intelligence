# EGX Intelligence — Decision Assurance Gap Register
**Assessment date:** 29 December 2026  
**Status:** Evidence-backed engineering gap assessment; not a production-readiness claim.

This register translates the latest completed research artifacts and open engineering work into concrete decision blockers. A report being generated successfully does not mean its findings are statistically confirmed or eligible for investment decisions.

## 1. Blocking evidence observed

| Area | Verified current finding | Decision consequence |
|---|---|---|
| Technical factor discovery | 66 primary feature/horizon tests; 14 nominal p-values below 0.05, but 0 survived Benjamini–Hochberg FDR correction. Event-quarantined robustness family also had 0 FDR passes. | No individual technical factor is cleared as a production signal. |
| Candidate strategies | 24 configurations across trend-pullback, volume-breakout and trend-reclaim families; all had negative gross price-only expectancy and profit factor below 1. | Reject these current candidate definitions; do not imply all possible long-only strategies are unprofitable. |
| Holdout integrity | 2024–2026 had already been inspected in prior research; no independent untouched second holdout exists. | Do not report this period as confirmatory OOS evidence. Freeze a future holdout before further tuning. |
| Corporate actions | 7 registered events, 0 adjustment-ready, automatic adjustment disabled. | Adjusted-price dependent research remains blocked or explicitly research-only. |
| Issuer event studies | 38 registered events; 0 analyzable; 33 quarantined; 5 unavailable; 8 unresolved price-basis cases; 11 overlapping windows. | No clean aggregate issuer-event inference is currently available. |
| Primary-source evidence | 31 registered events; 0 byte-verification provenance records; 24 primary-source candidates still await original bytes; 7 are republished/mediated. | Do not treat a URL or a legacy verification boolean as byte-level proof. |
| Technical parity | 299 screener rows for 2026-12-28 compared with chart history ending 2026-12-27; 262 histories stale, 36 ticker files missing, 1 blocked, 0 same-as-of price matches. | Indicator parity is unavailable, not a successful zero-error result. |
| Historical market-data quality | 264 ticker histories: 96 pass, 145 review, 23 blocked; rights, corporate-action basis and point-in-time universe remain unverified. | Historical quality pass alone cannot authorize decision use. |
| Instrument identity | 299 imported source symbols; 0 verified canonical instrument IDs in the current identity gate. | Issuer joins and fundamental-to-security mapping must remain fail-closed. |
| Fundamental coverage | Four FY2025 source-backed statement bundles (ETRS, TMGH, FWRY, BONY); all qualityStatus=review due to unresolved flags. | No market-wide fundamental ranking and no current issuer bundle passes the integrated gate. |
| Portfolio robustness | 2023 validation baseline at 25 bps/side showed +19.56% return, but excluding extreme windows changed it to -2.62%; at 50 bps/side baseline was -4.46%. 2024–2026 diagnostic performance was also highly sensitive to extreme windows and cost assumptions. | Current apparent portfolio edge is fragile and cannot be promoted; tail concentration and realistic cost sensitivity need stronger controls. |
| Central research bundle | All 15 configured reports assembled; explicit result: `complete_research_bundle_not_strategy_approval`; production eligible=false, BUY authorized=false, untouched holdout available=false. | Bundle completeness is not evidence of predictive efficacy or production readiness. |

## 2. Highest-priority gaps to close

### P0 — Data and identity integrity
1. Obtain complete official EGX directory captures and reconcile canonical IDs/ISINs with effective-dated ticker aliases.
2. Preserve source document bytes under permitted rights, verify hashes independently, and retain retrieval/publication/announcement timestamps.
3. Complete corporate-action terms, effective/ex-dates, volume methodology and price-basis reconciliation before any automatic adjustment.
4. Establish a point-in-time universe including delisted, suspended, renamed and newly listed instruments.
5. Admit only same-session, source-matched OHLCV for parity and downstream research.

### P1 — Research validity
1. Create an immutable registry of every research trial, including abandoned variants and every parameter/universe/target choice.
2. Freeze a genuinely untouched future holdout and prohibit iterative tuning against it.
3. Add purged/embargoed validation for overlapping outcome horizons; use CPCV/PBO/DSR only when aligned trial-return matrices and adequate samples exist.
4. Extend FDR control with dependence-aware inference, predeclared hypotheses, block-bootstrap confidence intervals and placebo/falsification tests.
5. Keep all current factor/strategy candidates research-only until independent confirmation.

### P2 — Evidence and decision assurance
1. Deduplicate evidence by original source lineage and group correlated indicators into evidence families.
2. Add an explicit unknowns/conflicts register and a separate adversarial challenge to every candidate thesis.
3. Propagate forecast uncertainty through valuation, long-only portfolio constraints, liquidity, fees, spread, impact and tail loss.
4. Compare every proposed action with cash and current-portfolio/no-change alternatives.
5. Suspend affected outputs on source corrections, drift, identity changes, corporate-action conflicts or data incidents.

## 3. Immediate no-go conditions

A candidate must remain `BLOCKED`, `INSUFFICIENT_EVIDENCE`, `CONFLICTED` or `RESEARCH_ONLY` if any applicable condition holds:
- Canonical security identity is unverified.
- Required source rights or source-vintage provenance are not established.
- Inputs are stale, not point-in-time, or price/corporate-action basis is unresolved.
- Required fundamental statements are incomplete, incomparable or qualityStatus is not pass.
- Statistical significance does not survive the declared multiple-testing procedure.
- The holdout has been inspected during model/strategy selection.
- Net decision utility after realistic costs and liquidity is not better than the declared baseline with adequate uncertainty bounds.
- Tail-risk, concentration or execution assumptions are unsupported.

## 4. Promotion rule

No single score, model, technical pattern, positive backtest, or large historical return may override these conditions. Passing all applicable gates means only **eligible for human review**. It does not mean the stock is guaranteed to rise, the analysis is 100% correct, or an order should be placed.

## 5. Source reports in this repository

- `docs/FULL_UNIVERSE_RESEARCH_FINDINGS_2026-12-29.md`
- `docs/RESEARCH_GATE_SNAPSHOT_2026-12-29.md`
- `docs/INTEGRATED_DECISION_GATE.md`
- `docs/TECHNICAL_VALIDATION_RECHECK.md`
- `docs/TECHNICAL_COMPREHENSIVE_COVERAGE.md`
- `docs/TICKER_IDENTITY_RECONCILIATION.md`
- `docs/MARKET_INTELLIGENCE_INGESTION_SPEC.md`
- `docs/EGX_OFFICIAL_DATA_ACCESS_CHECKLIST.md`

The source findings above are dated snapshots. They must be refreshed from the latest successful run before being used as current operational status.
