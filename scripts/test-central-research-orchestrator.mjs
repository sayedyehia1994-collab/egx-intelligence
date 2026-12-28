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
reports.factorInteractions = {
  status: "exploratory_factor_interaction_diagnostics_not_validated",
  validationResearchRanking: [{ rank: 1, factors: ["volumeAcceleration5v20", "volatility20Pct"], validationSpreadPct: 0.771 }],
  pairs: [{
    factors: ["volumeAcceleration5v20", "volatility20Pct"], validationEligible: true,
    validationSpreadForResearchOnly: 0.771,
    validation: { highHigh: { n: 7103, avgReturnPct: 1.5073, positiveRatePct: 48.13, hit3RatePct: 33.11 },
      lowLow: { n: 9709, avgReturnPct: 0.7363, positiveRatePct: 35.16, hit3RatePct: 19.56 } },
    previouslyViewedHoldoutDiagnostic: { highHigh: { n: 6000, avgReturnPct: 0.8, positiveRatePct: 44, hit3RatePct: 28 },
      lowLow: { n: 7000, avgReturnPct: 1.0, positiveRatePct: 46, hit3RatePct: 29 }, highHighMinusLowLowAvgPct: -0.2 }
  }],
  freshnessSensitivity: [{ gate: { id: "strict_35d_7d_gap" }, sampleCounts: { training: 100, validation: 50 }, pairs: [{ factors: ["volumeAcceleration5v20", "volatility20Pct"], validationEligible: true, validationSpreadForResearchOnly: 0.771, validation: { highHigh: { n: 10, avgReturnPct: 1.5, positiveRatePct: 50, hit3RatePct: 30 }, lowLow: { n: 20, avgReturnPct: 0.7, positiveRatePct: 40, hit3RatePct: 20 } }, previouslyViewedHoldoutDiagnostic: { highHigh: { n: 9, avgReturnPct: 0.8, positiveRatePct: 44, hit3RatePct: 28 }, lowLow: { n: 11, avgReturnPct: 1.0, positiveRatePct: 46, hit3RatePct: 29 }, highHighMinusLowLowAvgPct: -0.2 } }] }]
};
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
reports.priceEventContextCrosswalk = {
  status: "research_price_event_context_crosswalk_not_causal_or_adjustment_evidence",
  totals: {
    priceTransitions: 2584, transitionsWithContext: 8, transitionsWithHardRegimeQuarantine: 431,
    transitionsWithoutRegisteredContext: 2576, transitionsWithoutRegisteredDisposition: 2147,
    exclusionWindowOverlaps: 440, totalContextLinks: 11, totalRegimeQuarantineLinks: 431
  },
  policy: { noAutomaticPriceAdjustment: true, noPerformanceAdmission: true, hardRegimeQuarantineIsNotEventContext: true, eventMatchDoesNotProvePriceCause: true },
  events: [{ ticker: "ASPI", date: "2021-10-11", contextMatchCount: 1 }],
  unmatchedPriority: [{ ticker: "TORA", previousDate: "2026-01-09", date: "2026-01-12", absoluteCloseMovePct: 138.93, missingSessions: 0, flags: ["extreme_close_move"] }]
};
reports.capitalIncreasePriceBasis = {
  status: "research_only_corporate_action_vendor_basis_diagnostic",
  asof: "2026-12-27",
  totals: { candidateEvents: 2, primaryEvidenceEvents: 1, secondaryOnlyEvents: 1 },
  policy: { automaticAdjustmentEnabled: false },
  events: [{
    eventId: "EGX-2025-FERC-merger-capital-increase", ticker: "FERC",
    status: "secondary_source_context_only_not_price_basis_verified",
    adjustmentReady: false, automaticAdjustmentEnabled: false,
    priceBasisDiscrimination: { meaningfulPriceImprovement: false, primaryEvidenceAvailable: false },
    sourceEvidence: { eventEvidenceQuality: "secondary_reproduction_of_egx_operations_committee_notice" }
  }]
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

assert.equal(REQUIRED_ARTIFACTS.length, 18);
assert.equal(new Set(REQUIRED_ARTIFACTS.map(([id]) => id)).size, 18);
assert.equal(
  REQUIRED_ARTIFACTS.find(([id]) => id === "priceDiscontinuity")[2],
  "/tmp/price-discontinuity-audit.json"
);
assert.equal(
  REQUIRED_ARTIFACTS.find(([id]) => id === "priceEventContextCrosswalk")[2],
  "/tmp/price-event-context-crosswalk.json"
);
assert.equal(
  REQUIRED_ARTIFACTS.find(([id]) => id === "capitalIncreasePriceBasis")[2],
  "/tmp/egx-capital-increase-price-basis-audit.json"
);

const complete = buildResearchBundle(reports, { generatedAt: "2026-12-28T12:00:00.000Z" });
assert.equal(complete.status, "complete_research_bundle_not_strategy_approval");
assert.equal(complete.coverage.requiredArtifacts, 18);
assert.equal(complete.coverage.loadedArtifacts, 18);
assert.deepEqual(complete.coverage.missingArtifacts, []);
assert.equal(complete.decision.productionEligible, false);
assert.equal(complete.decision.buySignalsAuthorized, false);
assert.equal(complete.decision.shortSellingAuthorized, false);
assert.equal(complete.decision.leverageAuthorized, false);
assert.equal(complete.decision.automationAuthorized, false);
assert.equal(complete.periodPolicy.untouchedHoldoutAvailable, false);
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
const crosswalk = complete.artifacts.find(x => x.id === "priceEventContextCrosswalk");
assert.equal(crosswalk.eventCount, 1);
assert.equal(crosswalk.contextTotals.priceTransitions, 2584);
assert.equal(crosswalk.contextTotals.transitionsWithHardRegimeQuarantine, 431);
assert.equal(crosswalk.contextTotals.transitionsWithoutRegisteredDisposition, 2147);
assert.equal(crosswalk.unmatchedPriority[0].ticker, "TORA");
assert.equal(crosswalk.contextPolicy.noAutomaticPriceAdjustment, true);
assert.equal(crosswalk.contextPolicy.noPerformanceAdmission, true);
const capitalBasis = complete.artifacts.find(x => x.id === "capitalIncreasePriceBasis");
assert.equal(capitalBasis.events[0].status, "secondary_source_context_only_not_price_basis_verified");
assert.equal(capitalBasis.events[0].adjustmentReady, false);
assert.equal(capitalBasis.policy.automaticAdjustmentEnabled, false);
assert.equal(complete.artifacts.find(x => x.id === "issuerEventStudy").audit.quarantinedEvents, 19);
const interactions = complete.artifacts.find(x => x.id === "factorInteractions");
assert.equal(interactions.validationResearchRanking[0].validationSpreadPct, 0.771);
assert.equal(interactions.pairs[0].previouslyViewedHoldoutDiagnostic.highHighMinusLowLowAvgPct, -0.2);
assert.equal(interactions.freshnessSensitivity[0].gate.id, "strict_35d_7d_gap");
assert.equal(interactions.freshnessSensitivity[0].pairs[0].validationSpreadForResearchOnly, 0.771);
assert.equal(interactions.freshnessSensitivity[0].pairs[0].previouslyViewedHoldoutDiagnostic.highHighMinusLowLowAvgPct, -0.2);
assert.ok(complete.qualityWarnings.some(item => item.includes("zero adjustment-ready")));
assert.ok(complete.qualityWarnings.some(item => item.includes("not performance-admissible until primary-source and vendor-series reconciliation")));
assert.ok(complete.qualityWarnings.some(item => item.includes("no same-session")));
assert.ok(complete.qualityWarnings.some(item => item.includes("price discontinuities remain flagged")));
assert.ok(complete.qualityWarnings.some(item => item.includes("2147 flagged price transitions")));
assert.ok(complete.qualityWarnings.some(item => item.includes("Capital-increase price-basis diagnostics remain research-only")));
const portfolio = complete.artifacts.find(x => x.id === "portfolioSimulation");
assert.equal(portfolio.scenarios[0].signalCounts.baseline, 123);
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
assert.equal(incomplete.coverage.missingArtifacts.length, 17);
assert.ok(incomplete.qualityWarnings.some(item => item.includes("missing")));

console.log("Central research orchestrator contract tests passed.");
