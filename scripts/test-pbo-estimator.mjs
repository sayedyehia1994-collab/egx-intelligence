import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { estimateProbabilityOfBacktestOverfitting } from "./pbo-estimator.mjs";
import { appendRegistryEvent, sha256 } from "./experiment-trial-registry.mjs";

const dataHash = "a".repeat(64), universeHash = "c".repeat(64);
const protocol = {
  development: { startDate: "2019-01-01", endDate: "2020-12-31" },
  validation: { startDate: "2021-01-01", endDate: "2022-12-31" },
  holdout: { startDate: "2027-01-01", endDate: "2027-12-31", status: "not_accessed" },
  longOnly: true, leverage: false, automaticExecution: false,
  primaryMetric: "mean_net_return", costBpsPerSide: 25,
  pbo: { nGroups: 4, embargoDays: 0, maxSplits: 2000 }
};
let registry = {
  schemaVersion: 1,
  registryId: "egx-intelligence-prospective-experiment-trials",
  policy: {
    activationDate: "2026-12-29", captureMode: "prospective_only",
    previouslyViewedThrough: "2026-12-27", longOnlyRequired: true,
    leverageAllowed: false, automaticExecutionAllowed: false,
    holdoutMustBeUntouched: true
  },
  events: []
};
const trialIds = ["TRIAL_A", "TRIAL_B", "TRIAL_C"];
const registrations = [];
for (let index = 0; index < trialIds.length; index += 1) {
  const trialId = trialIds[index];
  const registration = {
    trialId, familyId: "PBO_FAMILY",
    hypothesis: "Test a falsifiable preregistered return hypothesis " + trialId,
    strategyId: "long_only_candidate", codeCommit: "b".repeat(40),
    dataSnapshotSha256: dataHash, universeDefinitionSha256: universeHash,
    featureSet: ["frozen_feature_" + index], protocol: structuredClone(protocol),
    protocolHash: sha256(protocol)
  };
  registrations.push(registration);
  registry = appendRegistryEvent(registry, "trial_registered", registration, `2026-12-29T10:0${index + 1}:00.000Z`);
}
for (let index = 0; index < registrations.length; index += 1) {
  const registration = registrations[index];
  const minute = String(index + 4).padStart(2, "0");
  registry = appendRegistryEvent(registry, "result_attached", {
    trialId: registration.trialId, protocolHash: registration.protocolHash,
    artifactSha256: "d".repeat(64), startedAt: `2026-12-29T10:${minute}:10.000Z`,
    completedAt: `2026-12-29T10:${minute}:20.000Z`,
    resultStatus: "complete", summary: { netReturn: 0.01 }
  }, `2026-12-29T10:${minute}:30.000Z`);
}
function rehashRegistry(value) {
  let previousHash = "GENESIS";
  for (const event of value.events) {
    event.previousHash = previousHash;
    const unsigned = {
      sequence: event.sequence,
      eventType: event.eventType,
      occurredAt: event.occurredAt,
      payload: event.payload,
      previousHash
    };
    event.eventHash = sha256(unsigned);
    previousHash = event.eventHash;
  }
  return value;
}

function updateRegisteredProtocol(value, trialId, mutate) {
  const registration = value.events.find(event => event.eventType === "trial_registered" && event.payload.trialId === trialId);
  mutate(registration.payload.protocol);
  registration.payload.protocolHash = sha256(registration.payload.protocol);
  const result = value.events.find(event => event.eventType === "result_attached" && event.payload.trialId === trialId);
  result.payload.protocolHash = registration.payload.protocolHash;
  return rehashRegistry(value);
}

const observations = Array.from({ length: 12 }, (_, index) => {
  const day = String(index + 1).padStart(2, "0");
  return {
    observationId: "PERIOD_" + day,
    signalDate: "2021-01-" + day,
    labelEndDate: "2021-01-" + day,
    returnsByTrial: {
      TRIAL_A: index < 6 ? 0.08 : -0.08,
      TRIAL_B: 0.01,
      TRIAL_C: -0.01
    }
  };
});
const matrix = {
  schemaVersion: 1, familyId: "PBO_FAMILY",
  registryHeadHash: registry.events.at(-1).eventHash,
  dataSnapshotSha256: dataHash, universeDefinitionSha256: universeHash,
  returnBasis: "net_of_costs", primaryMetric: "mean_net_return",
  frequency: "daily", currency: "EGP", observations
};

const report = estimateProbabilityOfBacktestOverfitting(registry, matrix, {
  nGroups: 4, embargoDays: 0
});
assert.equal(report.status, "probability_of_backtest_overfitting_research_only");
assert.equal(report.estimand.totalSymmetricSplits, 6);
assert.equal(report.estimand.overfitSplits, 1);
assert.equal(report.estimand.pbo, 1 / 6);
assert.equal(report.biasAssessment.dsr, null);
assert.equal(report.diagnostics.leakageViolations, 0);
assert.equal(report.diagnostics.eligibleSplits, 6);
assert.ok(report.splits.every(split => split.trainObservationCount === 6 && split.testObservationCount === 6));
assert.equal(report.splits.find(split => split.overfitEvent).selectedInSampleWinner, "TRIAL_A");
assert.equal(report.splits.find(split => split.overfitEvent).outOfSampleRelativeRank, 0.25);

assert.throws(() => estimateProbabilityOfBacktestOverfitting(registry, matrix, { nGroups: 6 }), /must match the preregistered/);
assert.throws(() => estimateProbabilityOfBacktestOverfitting(registry, matrix, { embargoDays: 1 }), /must match the preregistered/);
assert.deepEqual(report.protocol.preregisteredSplitConfiguration, protocol.pbo);
const missingPboProtocol = structuredClone(registry);
updateRegisteredProtocol(missingPboProtocol, "TRIAL_A", value => { delete value.pbo; });
assert.throws(() => estimateProbabilityOfBacktestOverfitting(missingPboProtocol, {
  ...matrix, registryHeadHash: missingPboProtocol.events.at(-1).eventHash
}), /must preregister protocol.pbo/);

const inconsistentPboProtocol = structuredClone(registry);
updateRegisteredProtocol(inconsistentPboProtocol, "TRIAL_B", value => { value.pbo.nGroups = 6; });
assert.throws(() => estimateProbabilityOfBacktestOverfitting(inconsistentPboProtocol, {
  ...matrix, registryHeadHash: inconsistentPboProtocol.events.at(-1).eventHash
}), /identical preregistered PBO split configuration/);

assert.throws(() => estimateProbabilityOfBacktestOverfitting(registry, { ...matrix, primaryMetric: "total_return" }, { nGroups: 4 }), /primaryMetric/);
const duplicateDate = structuredClone(matrix);
duplicateDate.observations[1].signalDate = duplicateDate.observations[0].signalDate;
assert.throws(() => estimateProbabilityOfBacktestOverfitting(registry, duplicateDate, { nGroups: 4 }), /duplicate signalDate/);
const overlapping = structuredClone(matrix);
overlapping.observations[0].labelEndDate = overlapping.observations[1].signalDate;
assert.throws(() => estimateProbabilityOfBacktestOverfitting(registry, overlapping, { nGroups: 4 }), /strictly non-overlapping/);
const yearZeroMatrix = structuredClone(matrix);
yearZeroMatrix.observations[0].signalDate = "0000-01-01";
assert.throws(() => estimateProbabilityOfBacktestOverfitting(registry, yearZeroMatrix, { nGroups: 4 }), /invalid dates/);
const invalidated = appendRegistryEvent(registry, "trial_invalidated", {
  trialId: "TRIAL_C", reason: "synthetic invalidation test"
}, "2026-12-29T10:10:00.000Z");
assert.throws(() => estimateProbabilityOfBacktestOverfitting(invalidated, {
  ...matrix, registryHeadHash: invalidated.events.at(-1).eventHash
}, { nGroups: 4 }), /invalidated/);
assert.throws(() => estimateProbabilityOfBacktestOverfitting(registry, {
  ...matrix, registryHeadHash: "e".repeat(64)
}, { nGroups: 4 }), /registry-bound/);

const temp = mkdtempSync(join(tmpdir(), "egx-pbo-cli-"));
try {
  const registryPath = join(temp, "registry.json");
  const matrixPath = join(temp, "matrix.json");
  const outputPath = join(temp, "pbo.json");
  writeFileSync(registryPath, JSON.stringify(registry));
  writeFileSync(matrixPath, JSON.stringify(matrix));
  const cli = spawnSync(process.execPath, [
    resolve("scripts/pbo-estimator.mjs"), "--registry", registryPath,
    "--matrix", matrixPath, "--out", outputPath
  ], { encoding: "utf8" });
  assert.equal(cli.status, 0, cli.stderr || cli.stdout);
  const cliReport = JSON.parse(readFileSync(outputPath, "utf8"));
  assert.equal(cliReport.estimand.pbo, 1 / 6);
} finally {
  rmSync(temp, { recursive: true, force: true });
}

console.log("PBO estimator PASS: registry-bound CSCV, exact family, periodic returns, purging, ranking and fail-closed cases.");
