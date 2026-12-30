import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { computeDeflatedSharpeRatio, estimateTrialFamilyDsr, minimumPeriodsForFullRankTrialCorrelation } from "./dsr-estimator.mjs";
import { appendRegistryEvent, sha256 } from "./experiment-trial-registry.mjs";

const reference = computeDeflatedSharpeRatio({
  observedSharpe: 2.5 / Math.sqrt(250),
  varianceAcrossTrialSharpe: 0.5 / 250,
  independentTrialCount: 100,
  sampleSize: 1250,
  skewness: -3,
  kurtosis: 10,
  nullSharpe: 0
});
assert.ok(Math.abs(reference.expectedMaximumSharpe - 0.1132) < 0.0002);
assert.ok(Math.abs(reference.dsr - 0.9004) < 0.001);
assert.equal(minimumPeriodsForFullRankTrialCorrelation(2), 3);
assert.equal(minimumPeriodsForFullRankTrialCorrelation(9), 10);
assert.throws(() => minimumPeriodsForFullRankTrialCorrelation(0), /positive integer/);
assert.throws(() => computeDeflatedSharpeRatio({ observedSharpe: 1, varianceAcrossTrialSharpe: 0, independentTrialCount: 0.5, sampleSize: 100, skewness: 0, kurtosis: 3 }), /independentTrialCount/);
assert.throws(() => computeDeflatedSharpeRatio({ observedSharpe: 1, varianceAcrossTrialSharpe: 0, independentTrialCount: 2, sampleSize: 29, skewness: 0, kurtosis: 3 }), /at least 30/);
assert.throws(() => computeDeflatedSharpeRatio({ observedSharpe: 1, varianceAcrossTrialSharpe: 0, independentTrialCount: 2, sampleSize: 100, skewness: 0, kurtosis: 0 }), /Pearson kurtosis/);

const dataHash = "a".repeat(64), universeHash = "c".repeat(64);
function rehashRegistry(value) {
  let previousHash = "GENESIS";
  value.events.forEach((event, index) => {
    event.sequence = index + 1;
    event.previousHash = previousHash;
    const unsigned = {
      sequence: event.sequence, eventType: event.eventType,
      occurredAt: event.occurredAt, payload: event.payload,
      previousHash: event.previousHash
    };
    event.eventHash = sha256(unsigned);
    previousHash = event.eventHash;
  });
  return value;
}
const protocol = {
  development: { startDate: "2019-01-01", endDate: "2020-12-31" },
  validation: { startDate: "2021-01-01", endDate: "2022-12-31" },
  holdout: { startDate: "2027-01-01", endDate: "2027-12-31", status: "not_accessed" },
  longOnly: true, leverage: false, automaticExecution: false,
  primaryMetric: "mean_net_return", costBpsPerSide: 25,
  dsr: {
    selectionMetric: "sharpe_ratio",
    independentTrialCountMethod: "average_pairwise_correlation_eq9",
    nullSharpe: 0,
    minimumObservations: 30
  }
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
    trialId, familyId: "DSR_FAMILY",
    hypothesis: "Test a falsifiable preregistered Sharpe hypothesis " + trialId,
    strategyId: "long_only_candidate", codeCommit: "b".repeat(40),
    dataSnapshotSha256: dataHash, universeDefinitionSha256: universeHash,
    featureSet: ["frozen_feature_" + index], protocol: structuredClone(protocol),
    protocolHash: sha256(protocol)
  };
  registrations.push(registration);
  registry = appendRegistryEvent(registry, "trial_registered", registration, "2026-12-29T10:0" + (index + 1) + ":00.000Z");
}
for (let index = 0; index < registrations.length; index += 1) {
  const registration = registrations[index];
  const minute = String(index + 4).padStart(2, "0");
  registry = appendRegistryEvent(registry, "result_attached", {
    trialId: registration.trialId, protocolHash: registration.protocolHash,
    artifactSha256: "d".repeat(64), startedAt: "2026-12-29T10:" + minute + ":10.000Z",
    completedAt: "2026-12-29T10:" + minute + ":20.000Z",
    resultStatus: "complete", summary: { netReturn: 0.01 }
  }, "2026-12-29T10:" + minute + ":30.000Z");
}
const start = new Date("2021-01-01T00:00:00.000Z");
const observations = Array.from({ length: 60 }, (_, index) => {
  const day = new Date(start.getTime() + index * 86400000).toISOString().slice(0, 10);
  const x = Math.sin(index * 0.73) + Math.cos(index * 0.19);
  const y = Math.cos(index * 0.41) + Math.sin(index * 0.27);
  const z = Math.sin(index * 0.13 + 0.8) + Math.cos(index * 0.57);
  return {
    observationId: "PERIOD_" + String(index + 1).padStart(3, "0"),
    signalDate: day, labelEndDate: day,
    returnsByTrial: {
      TRIAL_A: 0.0005 + 0.002 * x,
      TRIAL_B: 0.0003 + 0.0018 * y,
      TRIAL_C: 0.0002 + 0.002 * z
    }
  };
});
const matrix = {
  schemaVersion: 1, familyId: "DSR_FAMILY",
  registryHeadHash: registry.events.at(-1).eventHash,
  dataSnapshotSha256: dataHash, universeDefinitionSha256: universeHash,
  returnBasis: "net_of_costs", primaryMetric: "mean_net_return",
  frequency: "daily", currency: "EGP", observations
};
const yearZeroMatrix = structuredClone(matrix);
yearZeroMatrix.observations[0].signalDate = "0000-01-01";
assert.throws(() => estimateTrialFamilyDsr(registry, yearZeroMatrix), /invalid dates/);
const report = estimateTrialFamilyDsr(registry, matrix);
assert.equal(report.status, "deflated_sharpe_ratio_research_only");
assert.equal(report.family.trialCount, 3);
assert.equal(report.family.observationCount, 60);
assert.ok(report.multiplicity.effectiveIndependentTrialCount >= 1 && report.multiplicity.effectiveIndependentTrialCount <= 3);
assert.ok(report.estimand.dsr >= 0 && report.estimand.dsr <= 1);
assert.ok(trialIds.includes(report.selection.selectedTrialId));
assert.equal(report.protocol.sharpeBasis, "Non-annualized per-period Sharpe ratio; all return observations are common-period, portfolio-level and net of costs.");
assert.match(report.protocol.temporalDependence, /do not establish independent observations/);

const invalidated = appendRegistryEvent(registry, "trial_invalidated", {
  trialId: "TRIAL_C", reason: "synthetic invalidation test"
}, "2026-12-29T10:10:00.000Z");
assert.throws(() => estimateTrialFamilyDsr(invalidated, {
  ...matrix, registryHeadHash: invalidated.events.at(-1).eventHash
}), /invalidated/);
const stale = { ...matrix, registryHeadHash: "e".repeat(64) };
assert.throws(() => estimateTrialFamilyDsr(registry, stale), /registry-bound/);
const duplicated = structuredClone(matrix);
duplicated.observations[1].signalDate = duplicated.observations[0].signalDate;
assert.throws(() => estimateTrialFamilyDsr(registry, duplicated), /duplicate signalDate/);
const singular = structuredClone(matrix);
for (const row of singular.observations) row.returnsByTrial.TRIAL_B = row.returnsByTrial.TRIAL_A;
assert.throws(() => estimateTrialFamilyDsr(registry, singular), /not positive definite/);
const noProtocol = structuredClone(registry);
for (const event of noProtocol.events) {
  if (event.eventType === "trial_registered") {
    delete event.payload.protocol.dsr;
    event.payload.protocolHash = sha256(event.payload.protocol);
  }
  if (event.eventType === "result_attached") {
    const registration = noProtocol.events.find(item => item.eventType === "trial_registered" && item.payload.trialId === event.payload.trialId);
    event.payload.protocolHash = registration.payload.protocolHash;
  }
}
rehashRegistry(noProtocol);
assert.throws(() => estimateTrialFamilyDsr(noProtocol, {
  ...matrix, registryHeadHash: noProtocol.events.at(-1).eventHash
}), /preregister protocol.dsr/);

const changedProtocol = structuredClone(registry);
for (const event of changedProtocol.events) {
  if (event.eventType === "trial_registered" && event.payload.trialId === "TRIAL_B") {
    event.payload.protocol.dsr.nullSharpe = 0.01;
    event.payload.protocolHash = sha256(event.payload.protocol);
  }
  if (event.eventType === "result_attached" && event.payload.trialId === "TRIAL_B") {
    const registration = changedProtocol.events.find(item => item.eventType === "trial_registered" && item.payload.trialId === "TRIAL_B");
    event.payload.protocolHash = registration.payload.protocolHash;
  }
}
rehashRegistry(changedProtocol);
assert.throws(() => estimateTrialFamilyDsr(changedProtocol, {
  ...matrix, registryHeadHash: changedProtocol.events.at(-1).eventHash
}), /identical preregistered DSR protocol/);

const higherMinimum = structuredClone(registry);
for (const event of higherMinimum.events) {
  if (event.eventType === "trial_registered") {
    event.payload.protocol.dsr.minimumObservations = 90;
    event.payload.protocolHash = sha256(event.payload.protocol);
  }
  if (event.eventType === "result_attached") {
    const registration = higherMinimum.events.find(item => item.eventType === "trial_registered" && item.payload.trialId === event.payload.trialId);
    event.payload.protocolHash = registration.payload.protocolHash;
  }
}
rehashRegistry(higherMinimum);
assert.throws(() => estimateTrialFamilyDsr(higherMinimum, {
  ...matrix, registryHeadHash: higherMinimum.events.at(-1).eventHash
}), /shorter than the preregistered/);

const temp = mkdtempSync(join(tmpdir(), "egx-dsr-cli-"));
try {
  const registryPath = join(temp, "registry.json");
  const matrixPath = join(temp, "matrix.json");
  const outputPath = join(temp, "dsr.json");
  writeFileSync(registryPath, JSON.stringify(registry));
  writeFileSync(matrixPath, JSON.stringify(matrix));
  const cli = spawnSync(process.execPath, [
    resolve("scripts/dsr-estimator.mjs"), "--registry", registryPath,
    "--matrix", matrixPath, "--out", outputPath
  ], { encoding: "utf8" });
  assert.equal(cli.status, 0, cli.stderr || cli.stdout);
  const cliReport = JSON.parse(readFileSync(outputPath, "utf8"));
  assert.equal(cliReport.status, "deflated_sharpe_ratio_research_only");
  assert.ok(Number.isFinite(cliReport.estimand.dsr));
} finally {
  rmSync(temp, { recursive: true, force: true });
}

console.log("DSR estimator PASS: reference equation, preregistered protocol, effective trials, non-normal moments and fail-closed cases.");
