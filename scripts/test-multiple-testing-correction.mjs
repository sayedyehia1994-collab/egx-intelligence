import assert from "node:assert/strict";
import { appendRegistryEvent, sha256 } from "./experiment-trial-registry.mjs";
import { adjustPreregisteredFamilyPValues } from "./multiple-testing-correction.mjs";

const registry = {
  schemaVersion: 1,
  registryId: "egx-intelligence-prospective-experiment-trials",
  policy: {
    activationDate: "2026-12-29",
    captureMode: "prospective_only",
    previouslyViewedThrough: "2026-12-27",
    longOnlyRequired: true,
    leverageAllowed: false,
    automaticExecutionAllowed: false,
    holdoutMustBeUntouched: true
  },
  events: []
};
const hash = "a".repeat(64);
const commit = "b".repeat(40);
const familyId = "FAMILY_001";
const trials = ["TRIAL_A", "TRIAL_B", "TRIAL_C"];
let ledger = registry;
for (let index = 0; index < trials.length; index += 1) {
  const protocol = {
    development: { startDate: "2024-01-01", endDate: "2024-12-31" },
    validation: { startDate: "2025-01-01", endDate: "2025-06-30" },
    holdout: { startDate: "2027-01-01", endDate: "2027-06-30", status: "not_accessed" },
    longOnly: true, leverage: false, automaticExecution: false,
    primaryMetric: "mean_net_return", costBpsPerSide: 10,
    statisticalTest: {
      method: "paired_block_bootstrap_mean",
      definition: "Two-sided preregistered test of mean net return against zero using a dependence-aware block bootstrap.",
      alpha: 0.05,
      dependenceAssumption: "arbitrary_or_unknown"
    }
  };
  const payload = {
    trialId: trials[index], familyId, hypothesis: "A falsifiable registered test hypothesis.",
    strategyId: "strategy_" + index, codeCommit: commit, dataSnapshotSha256: hash,
    universeDefinitionSha256: hash, featureSet: ["ema20", "rsi14"], protocol,
    protocolHash: sha256(protocol)
  };
  ledger = appendRegistryEvent(ledger, "trial_registered", payload, `2026-12-29T10:0${index}:00.000Z`);
}
for (let index = 0; index < trials.length; index += 1) {
  const startedAt = `2026-12-29T11:0${index}:00.000Z`;
  const completedAt = `2026-12-29T11:0${index}:30.000Z`;
  const registration = ledger.events.find(event => event.eventType === "trial_registered" && event.payload.trialId === trials[index]);
  ledger = appendRegistryEvent(ledger, "result_attached", {
    trialId: trials[index], protocolHash: registration.payload.protocolHash,
    artifactSha256: hash, startedAt, completedAt,
    resultStatus: index === 2 ? "failed" : "complete",
    summary: { status: index === 2 ? "failed" : "complete" }
  }, `2026-12-29T11:0${index}:45.000Z`);
}
const evidence = {
  registryHeadHash: ledger.events.at(-1).eventHash,
  familyId, primaryMetric: "mean_net_return",
  testMethod: "paired_block_bootstrap_mean",
  testDefinition: "Two-sided preregistered test of mean net return against zero using a dependence-aware block bootstrap.",
  statisticalTestHash: sha256(ledger.events.find(event => event.eventType === "trial_registered").payload.protocol.statisticalTest),
  tests: [
    { trialId: "TRIAL_A", status: "complete", pValue: 0.01 },
    { trialId: "TRIAL_B", status: "complete", pValue: 0.04 },
    { trialId: "TRIAL_C", status: "failed", pValue: null }
  ]
};
const report = adjustPreregisteredFamilyPValues(ledger, evidence, { alpha: 0.05 });
assert.equal(report.status, "registered_family_multiple_testing_adjustment_research_only");
assert.equal(report.family.familySize, 3);
assert.equal(report.family.failedCount, 1);
assert.equal(report.trials.find(row => row.trialId === "TRIAL_C").pValue, 1);
assert.equal(report.trials.find(row => row.trialId === "TRIAL_A").adjustedPValues.holm, 0.03);
assert.equal(report.trials.find(row => row.trialId === "TRIAL_B").adjustedPValues.holm, 0.08);
assert.equal(report.trials.find(row => row.trialId === "TRIAL_A").adjustedPValues.bh, 0.03);
assert.equal(report.trials.find(row => row.trialId === "TRIAL_B").adjustedPValues.bh, 0.06);
assert.equal(report.trials.find(row => row.trialId === "TRIAL_A").adjustedPValues.by, 0.055);
assert.equal(report.trials.find(row => row.trialId === "TRIAL_A").decisions.bh, null);
assert.equal(report.inference.pValuesGeneratedHere, false);
assert.throws(() => adjustPreregisteredFamilyPValues(ledger, { ...evidence, registryHeadHash: "0".repeat(64) }), /stale or mismatched/);
assert.throws(() => adjustPreregisteredFamilyPValues(ledger, { ...evidence, testMethod: "post_hoc_test" }), /differs from the preregistered test/);
assert.throws(() => adjustPreregisteredFamilyPValues(ledger, evidence, { alpha: 0.1 }), /differs from the preregistered test/);
assert.throws(() => adjustPreregisteredFamilyPValues(ledger, evidence, { dependenceAssumption: "independent_or_prds" }), /differs from the preregistered test/);
assert.throws(() => adjustPreregisteredFamilyPValues(ledger, { ...evidence, tests: evidence.tests.slice(0, 2) }), /exactly every registered trial/);
assert.throws(() => adjustPreregisteredFamilyPValues(ledger, { ...evidence, tests: [...evidence.tests, evidence.tests[0]] }), /duplicate p-value row/);
assert.throws(() => adjustPreregisteredFamilyPValues(ledger, { ...evidence, tests: evidence.tests.map(row => row.trialId === "TRIAL_C" ? { ...row, pValue: 0.001 } : row) }), /failed trial/);
assert.throws(() => adjustPreregisteredFamilyPValues(ledger, { ...evidence, tests: evidence.tests.map(row => row.trialId === "TRIAL_A" ? { ...row, pValue: 1.1 } : row) }), /finite pValue/);
assert.throws(() => adjustPreregisteredFamilyPValues(ledger, evidence, { dependenceAssumption: "unknown" }), /dependenceAssumption/);
assert.throws(() => adjustPreregisteredFamilyPValues(ledger, evidence, { alpha: 1 }), /alpha/);

console.log("Multiple-testing correction PASS: exact preregistered family coverage, Holm, BH, BY and fail-closed incomplete trials.");
