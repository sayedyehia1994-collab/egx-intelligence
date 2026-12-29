# EGX Intelligence — Decision Intelligence Blueprint

**Status:** Architecture baseline / implementation inventory. This document defines the complete decision-support target; it does not claim that every capability is implemented, data-backed, validated, or production-enabled.

**Scope:** Egyptian Exchange listed-equity research and long-only investment decision support. The platform must improve decision quality, protect capital, expose uncertainty, and abstain when evidence is inadequate.

## 1. Product objective

EGX Intelligence is not an indicator dashboard and must not optimize for producing more signals. It is a research and decision-support system that should answer, with traceable evidence:

1. What is happening in the market, sector, and instrument?
2. What changed, when did it become knowable, and how reliable is the evidence?
3. Which explanations are supported, contradicted, or still unknown?
4. What outcomes are plausible over each declared horizon, and with what calibrated uncertainty?
5. Is the opportunity attractive after realistic costs, liquidity, concentration, and downside risk?
6. What would invalidate the thesis, and what evidence should trigger a reassessment?
7. Is taking no action better than acting?
8. How did the decision perform, and what should the research process learn without rewriting history?

The platform's advantage is disciplined evidence aggregation, market-specific research, and explicit downside control—not optimistic labels, guaranteed forecasts, or a high signal count.

## 2. Decision principles and hard boundaries

- **Long-only:** no short-selling recommendations, short positions, or short-dependent portfolio logic.
- **No leverage by default:** no margin or leveraged exposure assumptions.
- **No automatic order execution:** research and decision support only unless separately authorized and governed.
- **Fail closed:** unknown identity, stale inputs, missing required evidence, unresolved price basis, data-rights uncertainty, or failed controls must reduce eligibility or block the decision.
- **Point-in-time correctness:** a historical decision may only use information actually available by its decision timestamp.
- **Evidence before score:** no composite score or probability may hide missing data, contradictory evidence, or a failed hard gate.
- **No forced action:** "watch", "wait", "avoid", "insufficient evidence", and "no suitable opportunity" are valid outputs.
- **No fabricated precision:** do not emit numerical confidence, target, valuation, liquidity, or risk values when their inputs or calibration are unavailable.
- **Separate fact, inference, forecast, and opinion:** every result must declare which type it is.
- **Immutable history:** preserve original forecasts, decisions, data versions, policy versions, overrides, and realized outcomes.
- **Rights-aware data use:** source discovery, internal research, storage, display, and redistribution are separate permissions. No adapter may silently promote a research-only source into a production feed.
- **User's actual constraints:** portfolio and strategy capabilities must respect the user's allowed instruments, holding constraints, cash availability, and risk limits when those are configured.

## 3. Decision pipeline

```text
Authorized sources
  -> raw immutable capture + rights register + provenance
  -> canonical instruments + point-in-time calendar and identity
  -> normalized prices, corporate actions, financials, events and macro data
  -> data-quality, freshness, comparability and conflict gates
  -> specialist research engines
  -> independent challenge, causal tests and scenario analysis
  -> calibrated forecasts + valuation + liquidity + risk
  -> long-only portfolio and opportunity-cost analysis
  -> independent decision validator
  -> explainable decision brief / alert / watchlist
  -> immutable decision ledger
  -> realized outcome, attribution, calibration and model-drift feedback
```

No downstream engine may override an upstream hard failure. A research observation can exist while its decision eligibility remains blocked.

## 4. Decision-impact capability inventory

The following is the target capability catalog. Capabilities that already exist in some form must be audited and extended rather than duplicated. Implementation status is assigned only after code, tests, data contracts, and artifacts are inspected.

### A. Market state and opportunity discovery

1. **Market Regime Intelligence** — trend, breadth, volatility, correlation, liquidity, dispersion, risk appetite, and regime transitions. Report uncertainty and regime persistence; do not label a regime from one indicator.
2. **Market Breadth & Participation** — advancing/declining issues, new highs/lows, participation by sector, equal-weight versus capitalization-weight behavior, and concentration of index returns.
3. **Sector Rotation Intelligence** — relative strength, breadth, liquidity, leadership, lagging groups, and sector regime changes.
4. **Relative Opportunity Ranking** — compare eligible instruments against same-sector peers, the market, cash/no-action baseline, and their own history; avoid ranking incomparable or unverified securities.
5. **Market Microstructure Intelligence** — auction behavior, price limits, halts, order-book depth, spreads, queue imbalance and intraday participation, only when licensed, sufficiently granular data exists.
6. **Liquidity & Execution Feasibility** — turnover, free float where verified, volume stability, stale bars, gaps, spread, expected participation, market impact, partial-fill risk and realistic position capacity.
7. **Cross-Market Intelligence** — EGP, rates, inflation, commodities, global and regional markets, and relevant indices; use timestamp alignment and avoid implying causation from correlation.
8. **Macro & Monetary Transmission** — model how rate, currency, inflation, fiscal and credit conditions may affect sectors and issuers, with scenario ranges rather than deterministic narratives.

### B. Issuer, financial and valuation intelligence

9. **Fundamental Intelligence** — normalized income statement, balance sheet and cash-flow analysis with period, currency, consolidation, accounting basis and assurance status.
10. **Earnings Quality & Accounting Forensics** — cash conversion, accruals, receivables, inventory, related parties, provisions, capitalized costs, unusual balances and reconciliation exceptions. Flag review evidence; do not allege fraud.
11. **Valuation Intelligence** — comparable multiples, dividend valuation where appropriate, discounted cash flow and scenario-based valuation ranges. Explicitly expose assumptions, terminal value sensitivity, dilution and negative/meaningless multiples.
12. **Reverse Valuation & Expectations** — estimate what growth, margin, discount rate or terminal assumptions are embedded in the observed price, only when inputs are supportable.
13. **Capital Allocation Intelligence** — evaluate capex, acquisitions, debt, dividends, buybacks, rights issues, capital increases and returns on incremental capital.
14. **Ownership & Governance Intelligence** — disclosed ownership, free float, board composition, related-party disclosures, governance changes and shareholder rights, with effective dates and source evidence.
15. **Corporate Relationship Graph** — subsidiaries, associates, cross-holdings, shared directors and disclosed commercial relationships; distinguish verified relationships from inferred links.
16. **Issuer Lifecycle & Corporate Actions** — listing, suspension, resumption, symbol change, rights, splits, dividends, mergers, delisting and capital changes; retain legal event dates and price-basis effects.
17. **Management Guidance & Disclosure Consistency** — compare company guidance with later disclosures and realized financial outcomes; preserve the original guidance vintage.

### C. Technical, quantitative and causal research

18. **Technical Structure Intelligence** — validated indicators, trend, momentum, volatility, price structure, support/resistance and objective pattern observations.
19. **Volume & Participation Research** — relative volume, turnover, volume-price behavior and accumulation/distribution proxies; do not infer order flow from daily bars.
20. **Causal Intelligence** — event studies with confounder controls, placebo tests, date-shift controls, alternative explanations and explicit identification limits. Correlation is not causation.
21. **Cross-Sectional Factor Research** — value, quality, momentum, low volatility, liquidity, size and EGX-specific factors with point-in-time universes and frozen definitions.
22. **Factor Interaction & Redundancy** — detect correlated or duplicate evidence so multiple indicators measuring the same underlying effect do not cast multiple independent votes.
23. **Strategy Discovery & Challenge** — pre-registered hypotheses, development/validation/holdout splits, realistic costs, conservative fills, delisted-security controls, and adverse parameter sensitivity.
24. **Walk-Forward & Regime Robustness** — chronological evaluation, regime-conditioned results, stability, sample adequacy, and untouched holdouts.
25. **Research Quality Auditor** — leakage, survivorship, selection, look-ahead, multiple testing, p-hacking, overlapping observations, dependence, benchmark choice and data snooping.
26. **Research Experiment Registry** — record every hypothesis, trial, parameter set, universe, data snapshot, metric and result—including failed experiments.
27. **Market Knowledge Graph** — time-aware graph of instruments, issuers, sectors, events, filings, ownership and macro links, with evidence edges and confidence labels.
28. **Behavioral Finance Intelligence** — measure observable crowding, herding proxies, momentum chasing, panic-like volume/dispersion and sentiment extremes without claiming to know investor intent.
29. **News & Sentiment Intelligence** — deduplicate news, classify issuer/sector relevance, extract claims, dates and numbers, distinguish verified filings from commentary, and detect conflicting narratives.
30. **Unusual Activity Monitor** — detect abnormal price, volume, turnover, volatility and disclosure patterns; report anomaly evidence without accusations or claims of insider misconduct.
31. **Alternative Data Research** — assess public and legally usable sector indicators such as tenders, trade, shipping, energy and procurement data; every source requires rights, coverage, revision and point-in-time checks.

### D. Forecasting and uncertainty

32. **Multi-Horizon Forecasting** — separate models and targets for short, medium and long horizons; do not mix horizons or use one universal probability.
33. **Probabilistic Forecasting** — outcome distributions, quantiles, calibrated event probabilities and uncertainty intervals rather than a single unsupported point target.
34. **Scenario Forecasting** — base, upside, downside and tail scenarios with explicit assumptions and observable invalidation conditions.
35. **Bayesian / Evidence Updating** — update prior expectations only when new independent evidence arrives; account for correlated evidence and avoid double counting.
36. **Ensemble & Model Competition** — compare independently validated models, retain model-level predictions and weights, and allow disagreement to reduce confidence.
37. **Confidence Calibration** — map stated probabilities to historical frequencies by horizon, regime, instrument cohort and forecast type; report calibration error and sample size.
38. **Forecast Accountability** — immutable forecast vintages, target definitions, timestamp, horizon, probability bins, realized outcomes, error decomposition and benchmark comparison.
39. **Model Drift & Stability** — monitor feature, target, calibration, residual, universe and regime drift; suspend degraded models pending review.
40. **Abstention & Selective Prediction** — withhold forecasts when data are stale, outside training support, contradictory or too uncertain.

### E. Risk, portfolio and decision choice

41. **Advanced Risk Intelligence** — volatility, downside deviation, drawdown, tail loss, gap risk, correlation, concentration, liquidity and event risk.
42. **Stress Testing & Reverse Stress** — broad-market selloff, sector shock, issuer shock, FX/rate shock, liquidity evaporation, trading halt and combined scenarios.
43. **Long-Only Portfolio Intelligence** — capital allocation, diversification, sector/instrument limits, cash reserve, concentration, rebalancing and portfolio-level risk budgets.
44. **Position Capacity & Liquidity Budget** — bound proposed exposure using verified turnover, spread and participation assumptions; return unavailable when inputs are absent.
45. **Portfolio Digital Twin** — simulate current and candidate portfolios under historical replay and hypothetical shocks without representing simulation as a forecast.
46. **What-If / Counterfactual Decision Lab** — compare buy, hold, reduce, wait and cash alternatives under identical assumptions; explain opportunity cost and downside.
47. **No-Action Benchmark** — every proposed action is compared with holding cash and maintaining the current portfolio, including fees and risk.
48. **Exit & Thesis Invalidation Research** — evaluate time-based review, fundamental deterioration, event invalidation, liquidity deterioration and downside scenarios; never convert research levels into guaranteed stops.
49. **Opportunity Cost Intelligence** — quantify whether a new position displaces a stronger existing holding or cash alternative after risk and cost differences.
50. **Decision Utility & Constraint Engine** — rank choices against explicit user constraints and asymmetric loss preferences; disclose assumptions and never optimize a hidden objective.
51. **Independent Decision Validator** — re-check identity, freshness, rights, price basis, forecast calibration, risk, liquidity, concentration and policy before any decision brief can pass.
52. **Human Override & Review** — allow authorized review, rejection, hold, suspension or override with reason, identity, timestamp and audit trail.

### F. Monitoring, explanation and governance

53. **Monitoring & Alert Intelligence** — event, price, liquidity, thesis, forecast, portfolio, data-quality and model-health alerts with severity, evidence and deduplication.
54. **Explainability Engine** — show evidence supporting and opposing a conclusion, source lineage, feature contribution, uncertainty, limitations and failed gates.
55. **Immutable Decision & Research Ledger** — append-only records for inputs, predictions, decision states, policies, model versions, user overrides and outcomes.
56. **Model Governance & Change Control** — versioning, approvals, shadow evaluation, champion/challenger comparison, rollback and reproducibility.
57. **Research-to-Decision Promotion Gate** — a result must pass predefined evidence, robustness, calibration, cost and risk criteria before it can influence eligible decisions.
58. **Incident & Data Correction Management** — track provider corrections, bad bars, revised filings, identity errors, affected outputs and downstream re-computation.
59. **Arabic Financial Intelligence** — parse Arabic and English disclosures and accounting terminology; retain original passages, extracted entities, translation confidence and source references.
60. **Decision Brief Generator** — a concise per-instrument and portfolio brief: what changed, thesis, opposing evidence, forecast distribution, valuation, liquidity, risk, catalysts, invalidation and current decision state.

## 5. Core shared services and infrastructure

These are platform-wide dependencies, not optional back-office chores.

1. **Source Registry & Rights Policy:** owner, URL, terms, permitted purpose, storage/display/redistribution permissions, rate limits, credentials, review date and revocation status.
2. **Raw Immutable Data Lake:** original bytes/payload, checksum, retrieval timestamp, provider timestamp, schema version and capture metadata.
3. **Point-in-Time Data Engine:** bitemporal records (valid time and knowledge/transaction time), vintage snapshots and reproducible historical queries.
4. **Canonical Instrument Master:** exchange identifiers, ISIN, security class, aliases, symbol history, listing state, currency, lot/tick rules and verified effective dates.
5. **Exchange Calendar & Session Service:** official session dates, holidays, auctions, special sessions, suspensions and timezone semantics.
6. **Corporate Actions & Price Basis Engine:** raw and adjusted series kept separately; event-specific adjustment formulas, effective dates, audit trail and double-adjustment protection.
7. **Financial Statement Normalization:** units, currencies, periods, consolidation, accounting standards, restatements, sign conventions and mapping confidence.
8. **Data Quality & Freshness Service:** completeness, validity, duplication, reconciliation, outliers, stale data and explicit pass/review/block states.
9. **Provenance & Lineage Graph:** every output links to exact source records, transformations, code version, model version and policy version.
10. **Research Orchestrator:** dependency graph, deterministic runs, retries, resource limits, run manifests and partial-failure semantics.
11. **Feature Store & Snapshot Registry:** versioned features, as-of semantics, training/serving parity and leakage-safe joins.
12. **Model Registry:** artifacts, code, parameters, training data, validation, calibration, owner, status and rollback pointer.
13. **Decision Policy Registry:** hard gates, thresholds, constraints, effective dates, approvals and historical policy replay.
14. **API & UI Contracts:** stable schemas, units, null semantics, timestamps, explanation payloads and backward compatibility.
15. **Observability:** structured logs, metrics, traces, job health, latency, costs, failure alerts and data freshness.
16. **Security & Access Control:** secret management, least privilege, encryption, audit logs, environment separation and dependency scanning.
17. **Backup & Disaster Recovery:** versioned backups, recovery objectives, restore tests and artifact retention.
18. **Reproducible Build & Release:** pinned dependencies, deterministic test data, CI gates, release manifests and rollback.
19. **Localization & Accessibility:** Arabic-first presentation, clear numeric units, RTL support and accessible explanation states.
20. **Cost & Capacity Governance:** provider quotas, compute budgets, caching, rate limits and no surprise paid services.

## 6. Standard contract for every engine

Every engine must document and test:

- Purpose and exact decision question it influences.
- Input schema, units, identity requirements, timestamp semantics and source rights.
- Point-in-time availability and look-ahead protections.
- Missing, stale, conflicting, invalid and out-of-distribution behavior.
- Formula/model definition, parameters and version.
- Output schema with evidence, uncertainty, limitations and status.
- Dependencies and upstream hard gates.
- Unit, property, regression, integration and historical tests.
- Baselines, benchmarks, costs and sensitivity analysis where relevant.
- Acceptance thresholds fixed before final evaluation.
- Monitoring, drift, incident response and rollback.
- Whether output is research-only, advisory, decision-eligible or blocked.

No engine may self-authorize promotion to a higher trust state.

## 7. Decision-state model

Use explicit states, not a single opaque score:

- **BLOCKED:** a hard prerequisite failed (identity, rights, point-in-time, data integrity, or policy).
- **INSUFFICIENT_EVIDENCE:** required evidence or sample size is missing.
- **CONFLICTED:** material sources or engines disagree beyond documented tolerance.
- **RESEARCH_ONLY:** descriptive or exploratory output not validated for decisions.
- **WATCH:** evidence is developing; no action is justified yet.
- **ELIGIBLE_FOR_REVIEW:** all required gates pass; this is not an order or guarantee.
- **HOLD / NO_CHANGE:** current portfolio action remains preferable under the configured objective.
- **REJECT / AVOID:** evidence, valuation, risk or constraints make the candidate unsuitable.
- **SUSPENDED:** a previously eligible engine or decision is suspended due to drift, incident or new blocking evidence.

A positive technical pattern, news item or model score cannot override BLOCKED, CONFLICTED or INSUFFICIENT_EVIDENCE.

## 8. Validation and promotion ladder

1. **Contract-valid:** schema, units, identity and missing-value semantics pass.
2. **Reproducible:** same versioned inputs and code produce the same output.
3. **Historically causal:** no future leakage; point-in-time universe and information timestamps are respected.
4. **Statistically credible:** adequate sample, dependence-aware uncertainty, multiple-testing controls and predeclared hypotheses.
5. **Robust:** survives regime, ticker, sector, liquidity, parameter, cost and alternative-baseline challenges.
6. **Calibrated:** forecast probabilities and intervals match observed outcomes on chronological validation.
7. **Decision-useful:** improves outcomes or risk-adjusted utility versus a declared baseline after realistic costs and constraints.
8. **Shadow-monitored:** runs without influencing decisions; live data quality and drift are observed.
9. **Approved for defined use:** explicit human/governance approval, limited scope and rollback plan.

A model can remain permanently research-only if it never demonstrates incremental value. A statistically significant result is not automatically decision-useful.

## 9. EGX-specific data and research constraints

- The current imported scanner snapshot and legacy archives are not automatically current, official, adjusted, or production-authorized.
- Official instrument identity must be reconciled before issuer-level joins or decision eligibility.
- EGX, FRA, MCDR and issuer sources must be evaluated individually for access, retention, display and redistribution rights.
- Daily OHLCV cannot reconstruct intraday order flow, true VWAP, order-book depth, queue priority or volume-at-price.
- Corporate actions, symbol changes, delistings, suspensions and inactive-market regimes must be represented with effective dates; delisted observations must not disappear from historical research universes.
- Financial statements must be comparable by issuer, period, currency, scale, consolidation basis and accounting basis.
- Trading costs must separate brokerage, exchange, FRA, MCDR, taxes, spread and market impact where verified. Never treat one broker's tariff as universal.
- Egyptian market-specific tick sizes, price limits, auctions, liquidity and settlement rules require source-backed effective-dated specifications.
- Alternative data and social/news sources are not admitted merely because they are publicly viewable.

## 10. Prioritized delivery sequence

Priorities are based on dependency and decision value, not novelty.

### Phase 0 — Close current foundations
- Complete and inspect the current source-ingestion validation.
- Resolve official instrument identity and source-rights blockers.
- Establish canonical point-in-time, session, corporate-action and price-basis contracts.
- Finish technical research review and remove unresolved correctness defects.
- Audit the existing fundamental, portfolio, event and orchestration components for coverage and exact status.

### Phase 1 — Make existing evidence decision-safe
- Data provenance, freshness and conflict detection.
- Point-in-time feature joins and universe history.
- Research Quality Auditor and Experiment Registry.
- Unified instrument master, event lifecycle and accounting normalization.
- Independent decision validator with fail-closed state model.

### Phase 2 — Add incremental insight
- Market regime and breadth.
- Sector rotation and relative opportunity analysis.
- Liquidity/execution feasibility.
- Earnings quality and valuation ranges.
- News/event knowledge graph and causal event research.

### Phase 3 — Forecast and challenge
- Probabilistic multi-horizon forecasts.
- Calibration, Bayesian evidence updating and ensemble disagreement.
- Strategy Challenge Engine, walk-forward and regime robustness.
- Prediction accountability and model drift.

### Phase 4 — Capital and portfolio decisions
- Long-only portfolio intelligence and risk budgets.
- No-action/opportunity-cost comparison.
- Scenario, stress, reverse-stress and portfolio digital twin.
- Thesis invalidation and monitoring alerts.

### Phase 5 — Operational maturity
- Arabic disclosure intelligence and explainable decision briefs.
- Immutable ledger, governance, human overrides and incident management.
- Security, backup/restore, observability and release/rollback.
- Shadow operation before any separately approved production decision use.

## 11. Acceptance criteria for the platform as a whole

The platform is not complete until all applicable criteria are met:

- Every decision-relevant field has source, timestamp, units, identity and rights metadata.
- Historical replay reproduces the exact information set available at each decision timestamp.
- All hard-gate failures are visible and cannot be overridden by a high score.
- Forecasts are calibrated by horizon and regime or withheld.
- Research experiments include failed trials and multiple-testing controls.
- Strategy results include delisted securities, realistic costs, liquidity constraints and conservative execution assumptions.
- Portfolio outputs are long-only, unlevered by default and bounded by cash, concentration and liquidity.
- Every proposed action is compared with hold/current portfolio and cash/no-action alternatives.
- Every conclusion includes supporting and opposing evidence, uncertainty, limitations and invalidation conditions.
- Every forecast and decision is immutable and scored against later outcomes.
- Drift, data corrections, rights changes and incidents can suspend affected outputs.
- Recovery, reproducibility, security and rollback tests pass.
- The UI clearly distinguishes research observations from decision-eligible evidence.

## 12. Explicit exclusions

The following are not platform goals: maximizing the number of engines, generating a signal for every stock, guaranteeing returns, disguising uncertainty, using unlicensed bulk data, fabricating intraday information from daily bars, short-selling, leverage, or autonomous order execution.

## 13. Implementation status discipline

This blueprint is a target architecture and gap-assessment contract. It is not evidence of implementation. Each capability must be mapped to repository paths, tests, data prerequisites, CI artifacts and current blockers before it is marked implemented. Existing code must be reused where sound; overlapping engines should be consolidated behind shared contracts rather than duplicated.

The platform should prefer a smaller set of validated, independent sources of decision value over a larger collection of correlated or untested scores.


## 14. Additional high-impact decision-assurance capabilities

The following capabilities are additive controls around the 60-engine catalog. They are not 12 new standalone alpha models. Where an existing capability already owns part of the work, the implementation must extend that owner or expose a shared service rather than create a duplicate.

### 14.1 Research validity and anti-overfitting controls

61. **Backtest Selection-Bias & PBO Auditor** — records the full candidate search universe and estimates the Probability of Backtest Overfitting (PBO) and Deflated Sharpe Ratio (DSR) where sample size and trial metadata permit. A winner selected from many trials must not be treated like a single pre-registered hypothesis.
62. **Purged / Embargoed Combinatorial Validation** — adds purged chronological folds, embargo windows, nested model selection and Combinatorial Purged Cross-Validation (CPCV) where the data structure supports it. The embargo must cover overlapping label/outcome horizons; no random shuffle may replace chronological deployment simulation.
63. **Researcher Degrees-of-Freedom Ledger** — captures every tried universe, feature, target, lag, filter, parameter, cost assumption, benchmark and discarded experiment. Multiple-testing correction must use the actual search history, not only the final published candidates.
64. **Falsification & Placebo Engine** — attempts to disprove each proposed edge using shuffled labels, placebo dates, alternative event windows, negative controls, peer controls, feature ablation and simple benchmark models. A result that survives only one narrow specification remains research-only.
65. **Stable-Region & Parameter-Cliff Auditor** — measures whether useful performance exists across broad neighboring parameter regions or depends on a narrow optimum; flags cliff-like degradation under small changes.

### 14.2 Evidence quality and epistemic controls

66. **Independent Evidence Consensus & Dependency Graph** — groups claims by original source lineage, detects syndicated/quoted duplicates and correlated indicators, and counts independent evidence families rather than raw article/indicator volume.
67. **Unknowns & Decision-Reversal Register** — explicitly lists missing facts, unresolved conflicts, stale observations and assumptions that could reverse the decision; quantifies impact only when a defensible method exists and otherwise reports qualitative criticality.
68. **Adversarial Decision Challenge** — creates a separate challenge pass whose objective is to find the strongest counter-case, missing disconfirming evidence, alternative explanations and hidden assumptions. It cannot be the same model merely restating its own thesis.
69. **Source Revision & Historical Replay Auditor** — preserves original filing/data vintages, later corrections and restatements, and measures which historical decisions would have changed if revised data had been incorrectly backfilled.

### 14.3 Forecast-to-decision and risk assurance

70. **Forecast-to-Utility Bridge** — tests whether forecast improvements translate into better long-only decisions after position constraints, fees, spread, market impact, turnover, cash alternatives and downside preferences. Forecast accuracy alone is not a promotion criterion.
71. **Tail Dependence & Liquidity-Crisis Lab** — tests joint downside, correlation breakdown, gap risk, limit-down/halts, disappearance of turnover and delayed exit under severe but plausible EGX-specific shocks. Do not infer intraday execution from daily bars.
72. **Decision Reliability & Lifecycle Auditor** — evaluates realized outcomes and calibration by horizon, regime, sector, liquidity cohort and decision state; detects degradation and can suspend stale theses or unreliable model versions. It supplements, rather than replaces, forecast accountability and model-drift monitoring.

### 14.4 Mandatory assurance gate

**Supreme Decision Assurance** is the orchestration and policy gate over existing and added capabilities, not another predictive score. Before a candidate can become `ELIGIBLE_FOR_REVIEW`, it must:

1. Confirm identity, source rights, point-in-time availability, freshness, corporate-action basis and data quality.
2. Separate independent evidence from duplicated/correlated evidence.
3. Show the strongest supporting case, strongest opposing case, critical unknowns and decision-reversal conditions.
4. Confirm statistical validity, full trial accounting, leakage controls, untouched holdout status and baseline comparisons.
5. Propagate forecast uncertainty into valuation, portfolio utility, liquidity, transaction costs and downside/tail risk.
6. Compare the candidate with current holdings, cash and no-action alternatives.
7. Verify model/decision reliability, version status, drift and incident state.
8. Emit one of `BLOCKED`, `INSUFFICIENT_EVIDENCE`, `CONFLICTED`, `RESEARCH_ONLY`, `WATCH`, `ELIGIBLE_FOR_REVIEW`, `HOLD / NO_CHANGE`, `REJECT / AVOID` or `SUSPENDED`, with machine-readable reason codes and source lineage.

No weighted score can compensate for a failed hard gate. A pass means only that the evidence is eligible for human review, never that the stock is "100% good" or that a return is guaranteed.

## 15. Research basis and implementation implications

These additions are motivated by established and recent research on backtest selection bias, validation leakage, and the gap between prediction metrics and portfolio utility. The sources below inform controls; they do not prove that any particular EGX strategy will work.

- Bailey et al., *The Probability of Backtest Overfitting* (2016): https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2326253
- Bailey & López de Prado, *The Deflated Sharpe Ratio* (2014): https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2460551
- Arian, Mobarekeh & Seco, *Backtest overfitting in the machine learning era* (2024): https://doi.org/10.1016/j.knosys.2024.112477
- Guo, *When Not to Trade: Leakage-Aware Selective Machine Learning for Factor Rotation* (2026 working paper): https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7021298
- Zanfardino et al., *From Prediction to Decision: Leakage-Controlled Machine Learning with Uncertainty-Calibrated Black-Litterman Allocation* (2026): https://doi.org/10.3390/electronics15215113
- *The Evolution of Quantitative Equity Investing: Half a Century of Alpha Research and Institutional Adaptation* (2026): https://doi.org/10.1111/joes.70178

### Promotion requirements added by this review

- PBO/DSR/CPCV results must disclose trial count, split construction, embargo, sample adequacy and limitations; unavailable inputs mean "not computed", not a fabricated pass.
- All research experiments, including failed and abandoned variants, must be registered before final holdout inspection.
- A final holdout is consumed only once for a declared evaluation; repeated tuning against it invalidates its status.
- Forecast calibration and decision utility are separate gates. A calibrated forecast may still have no economic value after costs.
- The system must demonstrate incremental value against simple baselines and the no-action alternative, with uncertainty intervals and dependence-aware inference.
- Extreme scenarios are stress tests, not probability forecasts unless their probabilities are independently estimable.
- Every challenge, override, correction and assurance result is versioned and replayable.

## 16. Updated delivery priority

1. **First: trustworthy inputs** — source rights, canonical identity, point-in-time history, official session calendar, corporate actions and restatement vintages.
2. **Second: trustworthy research** — experiment registry, purged/embargoed validation, PBO/DSR where justified, full search ledger, placebo/falsification and stable-region tests.
3. **Third: trustworthy evidence** — source dependency graph, unknowns register, independent adversarial challenge and conflict handling.
4. **Fourth: trustworthy decisions** — forecast-to-utility bridge, long-only portfolio constraints, realistic EGX execution costs, tail/liquidity stress and no-action comparisons.
5. **Fifth: accountability** — immutable decision lifecycle, calibration/reliability monitoring, drift suspension and independent Supreme Decision Assurance.

This ordering deliberately places data integrity and research validity ahead of adding more predictive model families.


## 17. Further portfolio-level and market-integrity safeguards

These capabilities close three decision gaps that are not adequately covered by standalone stock ranking or a generic portfolio risk score. They extend existing portfolio/risk and unusual-activity capabilities; implementation should share their data contracts and avoid duplicate calculations.

73. **Marginal Portfolio Risk & Crowding Engine** — estimates the incremental change in portfolio volatility, expected shortfall, drawdown exposure, sector/factor concentration, stressed correlation and liquidity overlap caused by adding, trimming or retaining a position. It must compare the candidate with the current portfolio and cash/no-action baseline, use shrinkage/robust covariance where appropriate, and disclose unstable estimates. A stock with attractive standalone characteristics may be rejected if it worsens portfolio tail concentration or duplicates existing exposures.

74. **Capital Preservation & Exposure Governor** — an independent long-only policy controller that converts portfolio drawdown, expected shortfall, market regime, breadth, liquidity stress, data integrity and model reliability into explicit exposure ceilings and review states. It can reduce permitted risk budgets, freeze new-risk recommendations or require human review; it cannot autonomously place orders. It must not use arbitrary universal thresholds: limits require documented policy parameters, historical stress validation, hysteresis to avoid oscillation, and explicit override/audit trails.

75. **Market Integrity & Manipulation-Risk Sentinel** — detects suspicious price/volume/turnover discontinuities, repeated failed breakouts, abnormal reversals, event/news timing inconsistencies, concentrated one-sided activity where observable, and pump-and-dump-like patterns. It must distinguish anomaly detection from an allegation of manipulation. Public OHLCV-only evidence can produce a caution flag, never a claim about intent or actor identity; order-level conclusions require licensed, sufficiently granular order/trade data. A high-risk flag suppresses momentum/breakout promotion until reviewed.

### Additional promotion gates

- Every proposed portfolio change reports marginal risk contribution before and after the change, including stress and liquidity overlap; missing holdings or unreliable covariance means "not computable", not zero risk.
- Capital-preservation states are explicit, versioned and replayable. A high forecast score cannot override a governor-imposed freeze or risk ceiling.
- Market-integrity alerts carry evidence, confidence limitations, data granularity and false-positive review. They are not automatic accusations and do not become alpha signals without independent validation.
- All three capabilities remain research/policy-only until point-in-time portfolio holdings, reliable instrument identity, corporate-action-adjusted return series and appropriate EGX liquidity data are admitted.

### Further research basis

- CFA Institute, *Active Equity Investing: Portfolio Construction* (2026): portfolio construction must allocate risk budgets, assess marginal risk contributions, concentration, drawdown, expected shortfall and implementation costs. https://www.cfainstitute.org/insights/professional-learning/refresher-readings/2026/active-equity-investing-portfolio-construction
- CFA Institute, *Principles of Asset Allocation* (2026): risk budgeting and marginal contribution to portfolio risk are central to allocation; diversification constraints matter when estimates are unstable. https://www.cfainstitute.org/insights/professional-learning/refresher-readings/2026/principles-asset-allocation
- Duong, Foley, Kalev & Lim, *Identifying and characterizing opening auction manipulation*, Journal of Financial Markets (2026): public and private market data can support surveillance, but detailed order-event signals require granular order information. https://doi.org/10.1016/j.finmar.2025.101031
- Lee, Lee & Kim, *Profitability and herding of trade-based pump-and-dump manipulation* (2024): emerging-market manipulation and herding risks justify surveillance controls, while the study's account-level evidence must not be inferred from OHLCV alone. https://doi.org/10.1080/00036846.2023.2287507

The inventory now contains 75 decision-impacting capabilities. This is an architecture and test target, not a statement that the capabilities are implemented or that any stock can be certified as certain to rise.
