# EGX Intelligence — Version 1.0.0 Release Scope

**Release target:** 1.0.0  
**Planning baseline:** 30 December 2026  
**Branch baseline:** integrated data-foundation + daily session ledger  
**Release type:** first stable, evidence-backed platform baseline

## 1. Release promise

Version 1.0.0 is the first coherent, documented and reproducible release of EGX Intelligence. It must bring the platform's user-facing modules, data contracts, research controls, operational workflows and documentation into one consistent product.

"Comprehensive" means that every advertised module is either:
- implemented and validated against its acceptance criteria; or
- visibly marked as unavailable, incomplete or rights-gated, with no fabricated values or implied readiness.

A page existing in the interface is not proof that its underlying research or data is production-ready.

## 2. Product modules in the V1 inventory

The release audit must cover each module end to end:

1. Market overview and session context.
2. Equity screener and canonical instrument directory.
3. Company fundamentals and audited financial statements.
4. Earnings quality and accounting reconciliation.
5. Technical analysis, indicators, chart structures and patterns.
6. Signals and opportunity radar, with explicit eligibility and abstention states.
7. Multi-horizon probability and forecast evaluation.
8. Historical backtesting, experiment registry and robustness controls.
9. Market-data quality, coverage and freshness.
10. Corporate actions, issuer events and point-in-time identity.
11. News desk, official disclosures and ticker-level event linking.
12. Data centre: source registry, rights, update ledger and evidence status.
13. Platform performance, model evaluation and decision audit.
14. Methodology, data dictionary, limitations and source attribution.
15. Portfolio and risk research, alerts and user-facing decision records where validated.

For every module, the V1 inventory must record: UI route, input files/contracts, source and timestamp, calculation/version, tests, data coverage, rights state, known limitations and an acceptance decision.

## 3. Non-negotiable product and data rules

- Long-only decision support. Never recommend short-selling or assume a short position.
- No paid data subscriptions or commercial data APIs under the current project policy.
- Public visibility is not permission to automate collection, store, process, display or redistribute.
- Source permissions are independent for collection, storage, processing, display and redistribution.
- Unknown, missing, stale, unverified or conflicting evidence must remain explicit and must block dependent claims.
- No full-universe, live, historical-parity or forecast-accuracy claim without measured evidence.
- No historical decision may use information that was not knowable at its decision timestamp.
- Raw source evidence, normalized data and derived research outputs remain separate and traceable.
- No trading execution or guaranteed-return language.
- A strategy or forecast is not promoted without point-in-time data, walk-forward/holdout validation, calibration, sample adequacy, cost-aware risk reporting and reproducible artifacts.
- Failed, skipped and permission-blocked work must never be reported as passed.

## 4. Release-blocking gates

### Gate A — Rights-safe publication

- Audit every file copied into the Pages artifact, including inherited snapshots and generated financial/market reports.
- Ensure the deployment workflow cannot clone, process or publish the legacy historical archive unless the exact source/use permissions are approved and retained evidence bytes verify successfully.
- Default-denied source registry must remain default-denied.
- If publication rights are absent, publish only the permitted application shell and explicit unavailable/rights-gated states; do not silently ship the underlying data.
- Confirm the built artifact contains no excluded raw archive, secrets, credentials or prohibited payloads.

### Gate B — Instrument identity and market-data foundation

- Reconcile the expected EGX instrument universe from permitted evidence.
- Establish effective-time and knowledge-time instrument identity with retained original evidence.
- Validate the exchange calendar, requested session, timestamps, source provenance, coverage and freshness.
- Keep refresh outcome distinct from market-data admission.
- Do not claim full-universe coverage while expected/observed instrument counts or identity mappings are unresolved.

### Gate C — Financial and corporate-event integrity

- Validate issuer, reporting period, currency, consolidation basis, accounting standard, assurance status and source evidence.
- Reconcile statements and derived metrics; retain missing and incomparable values.
- Keep corporate-action and issuer-event identity, chronology, price basis and evidence status explicit.
- No automatic adjustment or cross-ticker historical join without verified point-in-time evidence.

### Gate D — Research and decision validity

- Audit every displayed indicator, score, probability, target, stop and strategy against its implementation and data contract.
- Require prefix invariance and leakage checks for time-series features.
- Require chronological walk-forward and untouched holdout evaluation where a forecast is presented as predictive.
- Report gross price return separately from fees and net investor return.
- Keep confidence, sample size, target-hit probability, downside risk, liquidity and data confidence separate.
- When evidence is insufficient, show watch/wait/avoid/unavailable rather than manufacturing a BUY signal.

### Gate E — Product and operational quality

- Verify every route and navigation item, responsive layouts, empty/error/loading states and source disclosures.
- Run all repository validation, unit, contract, integration and security checks on the exact release candidate commit.
- Inspect workflow logs and artifacts; skipped permission-gated research is recorded as skipped.
- Verify Pages build and deployment, then perform a live smoke test of the published site.
- Document rollback target and release notes.

## 5. Current known blockers at planning baseline

- The source-permission registry currently has zero approved source uses.
- No live market provider adapter is enabled.
- The current imported legacy snapshot is a reference input, not an admitted production history.
- The existing Pages workflow checks out the legacy historical-data repository and derives a public quality artifact without applying the retained source-rights evidence gate inside that deployment workflow. This must be corrected before the integrated branch is published.
- The daily session ledger is audit-only; it does not fetch prices, establish market coverage or prove a completed session refresh.
- Several full-history and market-adjusted research builds remain correctly skipped behind source-rights gates.
- The integration branch and main have diverged because main received the isolated Data Centre publication change. Reconcile and preserve both histories before deployment; do not force-push or discard either line.

These are explicit V1 acceptance items, not reasons to hide missing data or to relax rights controls.

## 6. Versioning and maintenance policy

Use Semantic Versioning:

- **1.0.0** — first stable baseline after all V1 release gates pass.
- **1.0.x** — backward-compatible fixes, data-contract corrections, security and reliability patches.
- **1.x.0** — backward-compatible new modules, research capabilities or data-source integrations after their own evidence and validation gates pass.
- **2.0.0** — intentional breaking changes to public contracts, data models or user-facing behavior.

Each release must have:
1. A frozen release-candidate commit.
2. A complete validation run on that exact commit.
3. Reviewed artifacts and an explicit skipped/blocked-work report.
4. A version tag and concise release notes.
5. A successful deployment and post-deployment smoke test.
6. A documented rollback path.

## 7. Delivery sequence

1. Reconcile the integration branch with the latest main history without losing the Data Centre work.
2. Make the Pages build rights-safe and verify the exact artifact contents.
3. Complete one full module-by-module V1 inventory against code, tests, contracts and real data.
4. Close material software defects and missing acceptance tests in consolidated workstreams.
5. Build and review one release candidate; avoid repeated micro-release cycles.
6. Publish V1 only when the software, data-rights and deployment gates are honestly satisfied.
7. Continue with 1.0.x fixes and 1.x feature releases using the same evidence-backed release process.

## 8. Definition of V1

V1 is ready only when the platform is coherent, reproducible, rights-safe and honest about what it can and cannot currently establish. It does not require pretending that unavailable market data exists. Full EGX coverage, live updates, predictive accuracy or completed historical research are separate claims, each requiring its own evidence and acceptance.
