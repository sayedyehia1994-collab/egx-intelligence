import assert from "node:assert/strict";
import { buildResearchBundle, REQUIRED_ARTIFACTS } from "./central-research-orchestrator.mjs";

const reports = Object.fromEntries(REQUIRED_ARTIFACTS.map(([id]) => [id, {
  status: "exploratory",
  dataset: { tickers: 264, observations: 1000 },
  decision: { productionEligible: false },
  scenarios: [{ costBpsPerSide: 25, baseline: { eligibleSignals: 123 }, freshnessSensitivity: [{
        gate: { id: "strict_35d_7d_gap" }, eligibleSignals: 100, retentionPct: 81.3,
        validation2023: { tradeCount: 12, totalReturnPct: -2.5, maxDrawdownPct: -8, profitFactor: 0.8 },
        previouslyViewedDiagnostic2024to2026: { tradeCount: 24, totalReturnPct: 4.2, maxDrawdownPct: -10 },
        robustnessVariants: [{ id: "fresh_only", eligibleSignals: 100, validation2023: { totalReturnPct: -2.5, profitFactor: 0.8 }, previouslyViewedDiagnostic2024to2026: { totalReturnPct: 4.2 } }, { id: "fresh_excluding_extreme_moves", eligibleSignals: 80, retentionOfFreshPct: 80, validation2023: { totalReturnPct: -3, profitFactor: 0.7 }, previouslyViewedDiagnostic2024to2026: { totalReturnPct: 2 } }]
      }] }]
}]));
reports.technicalEngineAudit = {
  status: "research_only_not_production_approved",
  source: { corporateActionBasisVerified: false, rightsVerified: false },
  policy: { tradeEligibility: "always_false" },
  totals: { expected: 264, loaded: 264, blocked: 1, review: 110, pass: 153, invalidBars: 1 },
  metricTickerCoverage: { sma200: 246 }
};
reports.technicalParity = {
  status: "research_only_reference_comparison_not_formula_certification",
  source: { sessionDate: "2026-12-28", chartArchiveAsOf: "2026-12-27" },
  totals: { screenerRows: 299, sameAsOf: 1, priceMatched: 0, priceMismatched: 1, staleHistories: 262 },
  metricStats: { sma20: { n: 0, mae: null } },
  longHistoryCohort: { counts: { priceMatchedHistories: 0, eligibleHistories: 0 }, metricStats: {} },
  diagnostics: [{ status: "not_same_session" }, { status: "not_same_session" }, { status: "blocked_history" }]
};
reports.overlappingMarketData = {
  status: "overlapping_hlc_volume_parity_pass",
  coverage: { tickerOverlapCount: 264, sharedTickerDatePairs: 62445, chartOnlyTickerDatePairs: 334645 },
  comparisonPolicy: { openFieldIsGate: false },
  fieldParity: { h: { comparable: 62445, mismatches: 0 }, l: { comparable: 62445, mismatches: 0 }, c: { comparable: 62445, mismatches: 0 }, v: { comparable: 62445, mismatches: 0 } },
  openFieldDiagnostics: { comparable: 62445, mismatches: 0 },
  parityPass: true
};
reports.corporateActions = {
  status: "valid_research_register_adjustment_blocked",
  asOf: "2026-11-30",
  totalEvents: 6, unmappedEvents: 0, adjustmentReadyEvents: 0, automaticAdjustmentEnabled: false,
  eventsByType: { stock_dividend: 2, right_issue: 1 }, errors: [],
  events: [{ id: "EGX-X", name: "Example issuer", ticker: "EXM", type: "stock_dividend", adjustmentStatus: "pending", mappingStatus: "verified" }]
};
reports.corporateActionPriceWindows = {
  status: "corporate_action_price_windows_diagnostic_only",
  asof: "2026-12-27",
  totals: { registeredEvents: 6, mappedEvents: 6, eventsWithPriceSeries: 6, anchorWindows: 25 },
  policy: { automaticAdjustmentEnabled: false, adjustmentReadyEvents: 0 },
  events: [{ eventId: "EGX-X", ticker: "EXM", eventType: "stock_dividend", anchors: [{ anchor: "reported_date", observedCloseRatio: 1.1, eligibleAdjustmentAnchor: false }] }]
};
reports.priceDiscontinuity = {
  status: "research_price_discontinuity_ledger_not_corporate_action_certified",
  asof: "2026-12-27",
  thresholds: { minAbsoluteCloseMovePct: 20 },
  totals: { flaggedTransitions: 2584, tickersWithFlags: 167 },
  policy: { automaticPriceAdjustment: false, tradeGate: "blocked_until_official_corporate_action_reconciliation" },
  invalidSamples: [{ ticker: "BIDI", date: "2021-08-05" }],
  events: [
    { id: "ALEX:2022-12-14", ticker: "ALEX", previousDate: "2022-12-12", date: "2022-12-14", absoluteCloseMovePct: 2630.17, flags: ["extreme_close_move"] },
    { id: "EITP:2023-07-26", ticker: "EITP", previousDate: "2023-07-24", date: "2023-07-26", absoluteCloseMovePct: 1705.71, flags: ["extreme_close_move"] }
  ]
};
reports.portfolioSimulation.economicRobustnessAudit = {
  status: "fragile_to_cost_or_data_screening",
  evidenceCoverage: { complete: true, missing: [] },
  costStress: { scenarios: [{ costBpsPerSide: 10, totalReturnPct: 8 }, { costBpsPerSide: 25, totalReturnPct: 2 }, { costBpsPerSide: 50, totalReturnPct: -3 }] },
  productionGate: { eligible: false, blockers: ["No untouched holdout"] }
};
reports.marketDataQuality.asof = "2026-12-27";
reports.strategyCandidates.periodPolicy = { development: "2019-2023", previouslyViewedDiagnostic: "2024-2026", untouchedHoldoutAvailable: false };
reports.factorInteraction = {
  status: "exploratory_factor_interaction_diagnostics_not_validated",
  periodPolicy: { development: "2019-2022", validation: "2023", previouslyViewedDiagnostic: "2024-2026", untouchedHoldoutAvailable: false },
  protocol: { developmentYears: "2019-2022", validationYear: 2023, previouslyViewedDiagnosticYears: "2024-2026", horizonTickerBars: 5, minimumValidationCellSample: 100, selection: "validation only" },
  partitionIntegrity: { trainingCrossBoundaryExcluded: 12, validationCrossBoundaryExcluded: 8, diagnosticCrossBoundaryExcluded: 9 },
  baseline: { validation: { overall: { n: 1000 } } },
  validationResearchRanking: [{ rank: 1, factors: ["volumeAcceleration5v20", "volatility20Pct"], validationSpreadPct: 0.77 }],
  freshnessSensitivity: [{ gate: { id: "strict_35d_7d_gap" }, sampleCounts: { validation: { baseline: 1000, fresh: 800, retentionPct: 80 } }, pairs: [{ factors: ["volumeAcceleration5v20", "volatility20Pct"], validationEligible: true, validationSpreadForResearchOnly: 0.88 }] }]
};
reports.issuerEventStudy = {
  status: "descriptive_issuer_event_study_not_predictive",
  asOf: "2026-12-27",
  benchmark: { symbol: "EGX30", basis: "price_index_close_to_close", dividendsIncluded: false },
  protocol: { productionEligibility: "always false" },
  audit: { eventsRegistered: 37, analyzableEvents: 12, quarantinedEvents: 19 },
  aggregates: [{ type: "acquisition_announcement", eventCount: 2 }],
  limitations: ["descriptive only"]
};
reports.trialReturnMatrixAudit = { schemaVersion: 1, status: "matrix_not_available_no_prospective_trials", estimableForPbo: false, matrix: { trialCount: 0, observationCount: 0, observedReturnCells: 0 }, biasAssessment: { status: "not_estimable", pbo: null, dsr: null }, warnings: [], errors: [] };
reports.trialFamilyCpcv = { schemaVersion: 1, status: "no_prospective_trial_family_available", trialFamily: null, configuration: null, splits: [], biasAssessment: { status: "not_estimable", pbo: null, dsr: null } };
reports.experimentTrialRegistry = {
  status: "empty_registry_no_bias_estimate",
  integrity: { valid: true, eventCount: 0, headHash: "GENESIS", errors: [] },
  trialCounts: { registered: 0, completed: 0, failed: 0, pending: 0, invalidated: 0 },
  biasAssessment: { status: "not_estimable", pbo: null, dsr: null, reasons: ["No prospective trials have been registered yet."] }
};

assert.equal(REQUIRED_ARTIFACTS.length, 19);
assert.equal(new Set(REQUIRED_ARTIFACTS.map(([id]) => id)).size, 19);
assert.equal(
  REQUIRED_ARTIFACTS.find(([id]) => id === "priceDiscontinuity")[2],
  "/tmp/price-discontinuity-audit.json"
);

const complete = buildResearchBundle(reports, { generatedAt: "2026-12-28T12:00:00.000Z" });
assert.equal(complete.status, "complete_research_bundle_not_strategy_approval");
assert.equal(complete.coverage.requiredArtifacts, 19);
assert.equal(complete.coverage.loadedArtifacts, 19);
assert.deepEqual(complete.coverage.missingArtifacts, []);
assert.equal(complete.decision.productionEligible, false);
assert.equal(complete.decision.buySignalsAuthorized, false);
assert.equal(complete.decision.shortSellingAuthorized, false);
assert.equal(complete.decision.leverageAuthorized, false);
assert.equal(complete.decision.automationAuthorized, false);
assert.equal(complete.periodPolicy.untouchedHoldoutAvailable, false);
const interaction = complete.artifacts.find(x => x.id === "factorInteraction");
assert.deepEqual(interaction.periodPolicy, reports.factorInteraction.periodPolicy);
assert.equal(interaction.validationResearchRanking[0].validationSpreadPct, 0.77);
assert.equal(interaction.freshnessSensitivity[0].validationPairs[0].validationSpreadForResearchOnly, 0.88);
assert.ok(complete.qualityWarnings.some(item => item.includes("Factor-interaction results are exploratory")));
assert.ok(complete.qualityWarnings.some(item => item.includes("not multiple-testing corrected")));
assert.equal(complete.artifacts.find(x => x.id === "technicalEngineAudit").totals.expected, 264);
assert.equal(complete.artifacts.find(x => x.id === "technicalParity").totals.sameAsOf, 1);
assert.equal(complete.artifacts.find(x => x.id === "technicalParity").totals.priceMatched, 0);
assert.deepEqual(complete.artifacts.find(x => x.id === "technicalParity").diagnosticCounts, {
  not_same_session: 2, blocked_history: 1
});
assert.equal(complete.artifacts.find(x => x.id === "overlappingMarketData").parityPass, true);
assert.equal(complete.artifacts.find(x => x.id === "corporateActions").adjustmentReadyEvents, 0);
assert.equal(complete.artifacts.find(x => x.id === "corporateActionPriceWindows").events[0].anchors[0].eligibleAdjustmentAnchor, false);
assert.equal(complete.artifacts.find(x => x.id === "priceDiscontinuity").largestDiscontinuities[0].ticker, "ALEX");
assert.equal(complete.artifacts.find(x => x.id === "issuerEventStudy").audit.quarantinedEvents, 19);
assert.ok(complete.qualityWarnings.some(item => item.includes("zero adjustment-ready")));
assert.ok(complete.qualityWarnings.some(item => item.includes("register 2026-11-30, archive 2026-12-27")));
assert.ok(complete.qualityWarnings.some(item => item.includes("no same-session")));
assert.ok(complete.qualityWarnings.some(item => item.includes("price discontinuities remain flagged")));
const portfolio = complete.artifacts.find(x => x.id === "portfolioSimulation");
assert.equal(portfolio.scenarios[0].signalCounts.baseline, 123);
assert.equal(portfolio.keySections.includes("economicRobustnessAudit"), true);
assert.equal(portfolio.economicRobustnessAudit.status, "fragile_to_cost_or_data_screening");
assert.equal(portfolio.economicRobustnessAudit.productionGate.eligible, false);
assert.ok(complete.qualityWarnings.some(item => item.toLowerCase().includes("portfolio economic robustness audit is fragile")));
const trialRegistry = complete.artifacts.find(x => x.id === "experimentTrialRegistry");
assert.equal(trialRegistry.integrity.valid, true);
assert.equal(trialRegistry.trialCounts.registered, 0);
assert.equal(trialRegistry.biasAssessment.status, "not_estimable");
assert.ok(complete.qualityWarnings.some(item => item.includes("PBO/DSR estimation")));
const candidateSummary = complete.artifacts.find(x => x.id === "strategyCandidates");
assert.deepEqual(candidateSummary.periodPolicy, { development: "2019-2023", previouslyViewedDiagnostic: "2024-2026", untouchedHoldoutAvailable: false });
const matrixAudit = complete.artifacts.find(x => x.id === "trialReturnMatrixAudit");
assert.equal(matrixAudit.status, "matrix_not_available_no_prospective_trials");
assert.equal(matrixAudit.estimableForPbo, false);
assert.equal(matrixAudit.biasAssessment.pbo, null);
assert.ok(complete.qualityWarnings.some(item => item.includes("trial-return matrix is not ready")));
const trialCpcv = complete.artifacts.find(x => x.id === "trialFamilyCpcv");
assert.equal(trialCpcv.status, "no_prospective_trial_family_available");
assert.equal(trialCpcv.trialFamily, null);
assert.equal(trialCpcv.splitCount, 0);
assert.equal(trialCpcv.biasAssessment.pbo, null);
assert.ok(complete.qualityWarnings.some(item => item.includes("trial-family CPCV splits are unavailable")));
assert.equal(portfolio.scenarios[0].freshnessSensitivity[0].validation2023.totalReturnPct, -2.5);
assert.equal(portfolio.scenarios[0].freshnessSensitivity[0].previouslyViewedDiagnostic2024to2026.totalReturnPct, 4.2);
assert.equal(portfolio.scenarios[0].freshnessSensitivity[0].robustnessVariants[0].id, "fresh_only");
assert.equal(portfolio.scenarios[0].freshnessSensitivity[0].robustnessVariants[1].validation2023.profitFactor, 0.7);
const marketQuality = buildResearchBundle({ marketDataQuality: { status: "exploratory", global: { corporateActionBasisVerified: false }, totals: { tickerCount: 264, pass: 96, review: 145, blocked: 23 }, thresholds: { maxStaleSessions: 5 } } }).artifacts.find(x => x.id === "marketDataQuality");
assert.equal(marketQuality.totals.blocked, 23);
assert.equal(marketQuality.global.corporateActionBasisVerified, false);
assert.equal(marketQuality.thresholds.maxStaleSessions, 5);

const technical = buildResearchBundle({ technicalFactors: {
  status: "exploratory",
  rankingByHorizon: { "5": [{ feature: "cci20", holdoutSpreadPct: 0.86, twoWayBHqValue: 0.23 }] },
  crossHorizonStability: [{ feature: "cci20", primaryFdrPassHorizons: 0 }]
} });
const technicalSummary = technical.artifacts.find(x => x.id === "technicalFactors");
assert.equal(technicalSummary.rankingByHorizon["5"][0].feature, "cci20");
assert.equal(technicalSummary.rankingByHorizon["5"][0].twoWayBHqValue, 0.23);
assert.equal(technicalSummary.crossHorizonStability[0].primaryFdrPassHorizons, 0);

const incomplete = buildResearchBundle({ technicalFactors: reports.technicalFactors });
assert.equal(incomplete.status, "incomplete_required_artifacts_missing");
assert.equal(incomplete.coverage.loadedArtifacts, 1);
assert.equal(incomplete.coverage.missingArtifacts.length, 18);
assert.ok(incomplete.qualityWarnings.some(item => item.includes("missing")));

console.log("Central research orchestrator contract tests passed.");
