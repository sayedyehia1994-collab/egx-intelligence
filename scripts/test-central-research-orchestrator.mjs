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
const complete = buildResearchBundle(reports, { generatedAt: "2026-12-28T12:00:00.000Z" });
assert.equal(complete.status, "complete_research_bundle_not_strategy_approval");
assert.equal(complete.coverage.requiredArtifacts, 8);
assert.equal(complete.coverage.loadedArtifacts, 8);
assert.deepEqual(complete.coverage.missingArtifacts, []);
assert.equal(complete.decision.productionEligible, false);
assert.equal(complete.decision.buySignalsAuthorized, false);
assert.equal(complete.decision.shortSellingAuthorized, false);
assert.equal(complete.decision.leverageAuthorized, false);
assert.equal(complete.decision.automationAuthorized, false);
assert.equal(complete.periodPolicy.untouchedHoldoutAvailable, false);
const portfolio = complete.artifacts.find(x => x.id === "portfolioSimulation");
assert.equal(portfolio.scenarios[0].signalCounts.baseline, 123);
assert.equal(portfolio.scenarios[0].freshnessSensitivity[0].validation2023.totalReturnPct, -2.5);
assert.equal(portfolio.scenarios[0].freshnessSensitivity[0].previouslyViewedDiagnostic2024to2026.totalReturnPct, 4.2);
assert.equal(portfolio.scenarios[0].freshnessSensitivity[0].robustnessVariants[0].id, "fresh_only");
assert.equal(portfolio.scenarios[0].freshnessSensitivity[0].robustnessVariants[1].validation2023.profitFactor, 0.8);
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
assert.equal(incomplete.coverage.missingArtifacts.length, 7);
assert.ok(incomplete.qualityWarnings.some(item => item.includes("missing")));

console.log("Central research orchestrator contract tests passed.");
