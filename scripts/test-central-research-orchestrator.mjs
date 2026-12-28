import assert from "node:assert/strict";
import { buildResearchBundle, REQUIRED_ARTIFACTS } from "./central-research-orchestrator.mjs";

const reports = Object.fromEntries(REQUIRED_ARTIFACTS.map(([id]) => [id, {
  status: "exploratory",
  dataset: { tickers: 264, observations: 1000 },
  decision: { productionEligible: false },
  scenarios: [{ costBpsPerSide: 25, validation2023: { tradeCount: 12, totalReturnPct: -2.5, maxDrawdownPct: -8, profitFactor: 0.8 } }]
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
assert.equal(complete.artifacts.find(x => x.id === "portfolioSimulation").scenarios[0].variants.validation2023.totalReturnPct, -2.5);

const incomplete = buildResearchBundle({ technicalFactors: reports.technicalFactors });
assert.equal(incomplete.status, "incomplete_required_artifacts_missing");
assert.equal(incomplete.coverage.loadedArtifacts, 1);
assert.equal(incomplete.coverage.missingArtifacts.length, 7);
assert.ok(incomplete.qualityWarnings.some(item => item.includes("missing")));

assert.throws(() => buildResearchBundle({ technicalFactors: null }), /never/);
console.log("Central research orchestrator contract tests passed.");
