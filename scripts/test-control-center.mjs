import assert from "node:assert/strict";
import { buildControlCenter } from "./build-control-center.mjs";

// Deterministic fixtures exercise contracts only; they are not EGX market evidence.
const completeBundle = {
  status: "complete_research_bundle_not_strategy_approval",
  coverage: { requiredArtifacts: 19, loadedArtifacts: 19, missingArtifacts: [] },
  decision: { productionEligible: false },
  periodPolicy: { untouchedHoldoutAvailable: false },
  artifacts: []
};
const report = buildControlCenter({
  bundle: completeBundle,
  corporateActions: { status: "valid_research_register_adjustment_blocked", asOf: "2026-12-27", adjustmentReadyEvents: 0, automaticAdjustmentEnabled: false },
  marketDataQuality: { status: "exploratory", asOf: "2026-12-27", totals: { pass: 96, review: 145, blocked: 23 } },
  priceDiscontinuity: { status: "research_only", asOf: "2026-12-27", totals: { flaggedTransitions: 2584 } },
  financialMetrics: { status: "available", coverage: { issuers: 4 } },
  earningsQualityReview: { status: "research_only", issuerCount: 4, asOf: "2025-12-31", scoring: false, ranking: false, issuers: [] },
  newsFeed: { schema_version: 1, status: "empty_unconnected", updated_at: null, items: [] },
  run: { id: "123", attempt: "2", commit: "abc123", ref: "refs/pull/118/merge" },
  generatedAt: "2026-12-29T12:00:00.000Z"
});
assert.equal(report.schemaVersion, 1);
assert.equal(report.status, "attention_required");
assert.equal(report.productionEligible, false);
assert.equal(report.shortSellingAuthorized, false);
assert.equal(report.leverageAuthorized, false);
assert.equal(report.autonomousExecutionAuthorized, false);
assert.equal(report.run.id, "123");
assert.equal(report.run.commit, "abc123");
assert.equal(report.sourceFreshness.status, "unknown");
assert.equal(report.gateCounts.pass, 1);
assert.equal(report.gates.find(x => x.id === "source_freshness").status, "unknown");
assert.equal(report.gates.find(x => x.id === "liquidity_tradability").status, "unknown");
assert.equal(report.gates.find(x => x.id === "personal_workspace").status, "not_started");
assert.equal(report.capabilities.find(x => x.id === "total_return").status, "blocked");
assert.equal(report.capabilities.find(x => x.id === "price_history").status, "unknown");
assert.equal(report.capabilities.find(x => x.id === "technical_research").status, "blocked");
assert.equal(report.capabilities.find(x => x.id === "forecasting").status, "blocked");
assert.equal(report.capabilities.find(x => x.id === "portfolio_risk").status, "blocked");
assert.ok(report.capabilities.find(x => x.id === "valuation").blockedBy.some(x => x.id === "source_freshness"));
assert.equal(report.gates.find(x => x.id === "research_bundle").status, "pass");
assert.equal(report.gates.find(x => x.id === "corporate_action_basis").status, "blocked");
assert.equal(report.gates.find(x => x.id === "market_data_quality").status, "review_required");
assert.equal(report.gates.find(x => x.id === "session_coverage").status, "unknown");
assert.ok(report.capabilities.find(x => x.id === "price_history").blockedBy.some(x => x.id === "session_coverage"));
assert.equal(report.gates.find(x => x.id === "price_integrity").status, "review_required");
assert.equal(report.gates.find(x => x.id === "news_ingestion").status, "unavailable");
assert.equal(report.gates.find(x => x.id === "forecast_release").status, "blocked");
assert.equal(report.gates.find(x => x.id === "portfolio_and_execution").status, "blocked");
assert.ok(report.blockers.some(x => x.id === "corporate_action_basis"));
assert.ok(report.blockers.some(x => x.id === "news_ingestion"));

// Missing inputs must remain unknown, never be treated as healthy.
const missing = buildControlCenter({ bundle: null, generatedAt: "2026-12-29T12:00:00.000Z" });
assert.equal(missing.gates.find(x => x.id === "research_bundle").status, "unknown");
assert.equal(missing.gates.find(x => x.id === "market_data_quality").status, "unknown");
assert.equal(missing.gates.find(x => x.id === "session_coverage").status, "unknown");
assert.equal(missing.gates.find(x => x.id === "earnings_quality_review").status, "unknown");
assert.equal(missing.capabilities.find(x => x.id === "earnings_quality").status, "unknown");
assert.equal(missing.gates.find(x => x.id === "news_ingestion").status, "unknown");
assert.equal(missing.capabilities.find(x => x.id === "personal_research_workspace").status, "not_started");
assert.equal(missing.sourceFreshness.status, "unknown");
assert.equal(missing.productionEligible, false);

// Session coverage is now a first-class price-history dependency, but a provisional report never passes.
const provisionalCoverage = {
  status: "PROVISIONAL_NOT_ADMITTED",
  sessionDate: "2026-12-30",
  universeCount: 5,
  eligibleInstrumentCount: 2,
  excludedInstrumentCount: 3,
  validBarCount: 1,
  evidencedNoTradeOrHaltCount: 1,
  providerMissingCount: 0,
  barCoverageOfActiveUniverse: 0.5,
  sessionClassificationCoverageOfActiveUniverse: 1
};
const coverageAware = buildControlCenter({ bundle: completeBundle, sessionCoverage: provisionalCoverage });
const coverageGate = coverageAware.gates.find(x => x.id === "session_coverage");
assert.equal(coverageGate.status, "review_required");
assert.equal(coverageGate.evidence.barCoverageOfActiveUniverse, 0.5);
assert.equal(coverageGate.evidence.sessionClassificationCoverageOfActiveUniverse, 1);
assert.equal(coverageGate.evidence.providerMissingCount, 0);
const syntheticFullCoverage = buildControlCenter({
  bundle: completeBundle,
  sessionCoverage: { ...provisionalCoverage, validBarCount: 2, evidencedNoTradeOrHaltCount: 0, barCoverageOfActiveUniverse: 1, sessionClassificationCoverageOfActiveUniverse: 1 }
});
assert.equal(syntheticFullCoverage.gates.find(x => x.id === "session_coverage").status, "review_required",
  "even 100% synthetic/provisional coverage must never self-admit price history");
const malformedCoverage = buildControlCenter({
  bundle: completeBundle,
  sessionCoverage: { ...provisionalCoverage, providerMissingCount: 2 }
});
assert.equal(malformedCoverage.gates.find(x => x.id === "session_coverage").status, "unknown",
  "inconsistent coverage counts must remain unknown");

// A clean fixture can pass data-quality checks, but still cannot self-authorize production.
const clean = buildControlCenter({
  bundle: { ...completeBundle, periodPolicy: { untouchedHoldoutAvailable: true }, decision: { productionEligible: true } },
  corporateActions: { adjustmentReadyEvents: 2, automaticAdjustmentEnabled: true },
  marketDataQuality: { totals: { pass: 10, review: 0, blocked: 0 } },
  priceDiscontinuity: { totals: { flaggedTransitions: 0 } },
  newsFeed: { status: "connected", updated_at: "2026-12-29T11:00:00.000Z", items: [] }
});
assert.equal(clean.gates.find(x => x.id === "corporate_action_basis").status, "pass");
assert.equal(clean.gates.find(x => x.id === "market_data_quality").status, "pass");
assert.equal(clean.gates.find(x => x.id === "price_integrity").status, "pass");
assert.equal(clean.gates.find(x => x.id === "forecast_release").status, "review_required");
assert.equal(clean.productionEligible, false);
assert.equal(clean.status, "attention_required");

console.log("EGX Control Center contract tests passed.");
