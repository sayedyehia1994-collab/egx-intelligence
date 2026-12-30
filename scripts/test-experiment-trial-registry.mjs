import assert from "node:assert/strict";
import {
  appendRegistryEvent,
  auditExperimentRegistry,
  auditRegistryAppendOnly,
  sha256
} from "./experiment-trial-registry.mjs";

const empty = {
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

const protocol = {
  development: { startDate: "2020-01-01", endDate: "2023-12-31" },
  validation: { startDate: "2024-01-01", endDate: "2024-12-31" },
  holdout: { startDate: "2027-01-01", endDate: "2027-12-31", status: "not_accessed" },
  primaryMetric: "net_return_after_registered_costs",
  costBpsPerSide: 25,
  longOnly: true,
  leverage: false,
  automaticExecution: false
};
const registration = {
  trialId: "EGX-MOMENTUM-001",
  familyId: "EGX-MOMENTUM-FAMILY",
  hypothesis: "A predeclared momentum rule improves net risk-adjusted return.",
  strategyId: "long_only_momentum_v1",
  codeCommit: "a".repeat(40),
  dataSnapshotSha256: "b".repeat(64),
  universeDefinitionSha256: "c".repeat(64),
  featureSet: ["momentum20", "relativeVolume30"],
  protocol,
  protocolHash: sha256(protocol)
};

const emptyAudit = auditExperimentRegistry(empty);
assert.equal(emptyAudit.status, "empty_registry_no_bias_estimate");
assert.equal(emptyAudit.integrity.valid, true);
assert.equal(emptyAudit.trialCounts.registered, 0);
assert.equal(emptyAudit.biasAssessment.pbo, null);
assert.equal(emptyAudit.biasAssessment.dsr, null);
assert.equal(emptyAudit.biasAssessment.status, "not_estimable");

const registered = appendRegistryEvent(empty, "trial_registered", registration, "2026-12-29T10:00:00.000Z");
const registeredAudit = auditExperimentRegistry(registered);
assert.equal(registeredAudit.integrity.valid, true);
assert.equal(registeredAudit.status, "registered_trials_pending_results");
assert.equal(registeredAudit.trialCounts.registered, 1);
assert.equal(registeredAudit.trialCounts.pending, 1);
assert.throws(
  () => appendRegistryEvent(empty, "trial_registered", registration, "2025-12-29T10:00:00.000Z"),
  /predates registry activation date/
);
const appendOnlyNext = appendRegistryEvent(registered, "trial_invalidated", {
  trialId: registration.trialId, reason: "append-only fixture"
}, "2026-12-29T10:01:00.000Z");
assert.equal(auditRegistryAppendOnly(registered, appendOnlyNext).valid, true);
assert.equal(auditRegistryAppendOnly(registered, empty).valid, false);
const alteredHistory = structuredClone(registered);
alteredHistory.events[0].payload.hypothesis = "rewritten historical event";
assert.equal(auditRegistryAppendOnly(registered, alteredHistory).valid, false);
const alteredPolicy = structuredClone(registered);
alteredPolicy.policy.activationDate = "2026-12-30";
assert.equal(auditRegistryAppendOnly(registered, alteredPolicy).valid, false);
const invalidatedHoldout = appendRegistryEvent(appendOnlyNext, "holdout_accessed", {
  familyId: registration.familyId,
  artifactSha256: "f".repeat(64),
  reason: "Holdout disclosed after invalidating the trial."
}, "2028-01-01T00:00:00.000Z");
assert.equal(auditExperimentRegistry(invalidatedHoldout).integrity.valid, true);
assert.throws(
  () => appendRegistryEvent(invalidatedHoldout, "result_attached", {
    trialId: registration.trialId,
    startedAt: "2026-12-29T10:05:00.000Z",
    completedAt: "2026-12-29T10:10:00.000Z",
    protocolHash: registration.protocolHash,
    artifactSha256: "d".repeat(64),
    resultStatus: "complete",
    summary: { netReturnPct: 1 }
  }, "2028-01-02T00:00:00.000Z"),
  /invalidated trial cannot receive a result/
);

assert.throws(
  () => appendRegistryEvent(appendOnlyNext, "result_attached", {
    trialId: registration.trialId,
    startedAt: "2026-12-29T10:05:00.000Z",
    completedAt: "2026-12-29T10:10:00.000Z",
    protocolHash: registration.protocolHash,
    artifactSha256: "d".repeat(64),
    resultStatus: "complete",
    summary: { netReturnPct: 1 }
  }, "2026-12-29T10:11:00.000Z"),
  /invalidated trial cannot receive a result/
);


const result = {
  trialId: registration.trialId,
  startedAt: "2026-12-29T10:05:00.000Z",
  completedAt: "2026-12-29T10:10:00.000Z",
  protocolHash: registration.protocolHash,
  artifactSha256: "d".repeat(64),
  resultStatus: "complete",
  summary: { netReturnPct: 4.2, maxDrawdownPct: -3.1 }
};
const completed = appendRegistryEvent(registered, "result_attached", result, "2026-12-29T10:11:00.000Z");

const secondFamilyTrial = {
  ...registration,
  trialId: "EGX-MOMENTUM-006",
  protocol: structuredClone(protocol),
  protocolHash: sha256(protocol)
};
const familyWithTwoTrials = appendRegistryEvent(registered, "trial_registered", secondFamilyTrial, "2026-12-29T10:01:00.000Z");
const firstFamilyResult = appendRegistryEvent(familyWithTwoTrials, "result_attached", {
  ...result,
  startedAt: "2026-12-29T10:05:00.000Z",
  completedAt: "2026-12-29T10:10:00.000Z"
}, "2026-12-29T10:11:00.000Z");
assert.equal(auditExperimentRegistry(firstFamilyResult).trialCounts.sealedFamilies, 1);
assert.throws(
  () => appendRegistryEvent(firstFamilyResult, "trial_registered", {
    ...registration, trialId: "EGX-MOMENTUM-007",
    protocol: structuredClone(protocol), protocolHash: sha256(protocol)
  }, "2026-12-29T10:12:00.000Z"),
  /trial family is sealed after its first result or invalidation/
);
assert.throws(
  () => appendRegistryEvent(appendOnlyNext, "trial_registered", {
    ...registration, trialId: "EGX-MOMENTUM-008",
    protocol: structuredClone(protocol), protocolHash: sha256(protocol)
  }, "2026-12-29T10:02:00.000Z"),
  /trial family is sealed after its first result or invalidation/
);

const completedAudit = auditExperimentRegistry(completed);
assert.equal(completedAudit.integrity.valid, true);
assert.equal(completedAudit.trialCounts.completed, 1);
assert.equal(completedAudit.trialCounts.pending, 0);
assert.equal(completedAudit.status, "registered_trials_recorded_bias_estimation_blocked");
assert.equal(completedAudit.biasAssessment.pbo, null);
assert.throws(
  () => appendRegistryEvent(registered, "result_attached", {
    ...result, completedAt: "2026-12-29T10:12:00.000Z"
  }, "2026-12-29T10:11:00.000Z"),
  /completion follows attachment/
);
assert.throws(
  () => appendRegistryEvent(empty, "trial_registered", registration, "2026-12-29T10:00:00"),
  /occurredAt must be an ISO timestamp/
);

assert.equal(completedAudit.biasAssessment.dsr, null);
assert.ok(completedAudit.biasAssessment.reasons.some(x => x.includes("common-sample trial-return matrix")));

const accessed = appendRegistryEvent(completed, "holdout_accessed", {
  familyId: registration.familyId,
  artifactSha256: "f".repeat(64),
  reason: "Final untouched holdout evaluation after all family trials completed."
}, "2028-01-01T00:00:00.000Z");
assert.equal(auditExperimentRegistry(accessed).integrity.valid, true);
assert.equal(auditExperimentRegistry(accessed).trialCounts.holdoutAccessEvents, 1);
assert.throws(
  () => appendRegistryEvent(accessed, "holdout_accessed", {
    familyId: registration.familyId, artifactSha256: "f".repeat(64), reason: "duplicate reveal"
  }, "2028-01-02T00:00:00.000Z"),
  /already consumed/
);
assert.throws(
  () => appendRegistryEvent(accessed, "trial_registered", {
    ...registration, trialId: "EGX-MOMENTUM-005"
  }, "2028-01-03T00:00:00.000Z"),
  /reuse a consumed holdout/
);
assert.throws(
  () => appendRegistryEvent(registered, "holdout_accessed", {
    familyId: registration.familyId, artifactSha256: "f".repeat(64), reason: "too early"
  }, "2027-06-01T00:00:00.000Z"),
  /all trials in family/
);

const tampered = structuredClone(completed);
tampered.events[0].payload.hypothesis = "silently edited after registration";
assert.equal(auditExperimentRegistry(tampered).integrity.valid, false);
assert.ok(auditExperimentRegistry(tampered).integrity.errors.some(x => x.includes("hash mismatch")));

assert.throws(
  () => appendRegistryEvent(registered, "trial_registered", registration, "2026-12-29T10:12:00.000Z"),
  /duplicate trial registration/
);

const wrongProtocol = structuredClone(result);
wrongProtocol.protocolHash = "e".repeat(64);
assert.throws(
  () => appendRegistryEvent(registered, "result_attached", wrongProtocol, "2026-12-29T10:11:00.000Z"),
  /protocolHash differs/
);

const preRegistrationRun = { ...result, startedAt: "2026-12-29T09:59:00.000Z" };
assert.throws(
  () => appendRegistryEvent(registered, "result_attached", preRegistrationRun, "2026-12-29T10:11:00.000Z"),
  /execution predates preregistration/
);

const previouslyViewedProtocol = structuredClone(protocol);
previouslyViewedProtocol.holdout = { startDate: "2026-01-01", endDate: "2026-12-27", status: "not_accessed" };
const previouslyViewedRegistration = { ...registration, trialId: "EGX-MOMENTUM-002", protocol: previouslyViewedProtocol, protocolHash: sha256(previouslyViewedProtocol) };
assert.throws(
  () => appendRegistryEvent(empty, "trial_registered", previouslyViewedRegistration, "2026-12-29T10:00:00.000Z"),
  /previously viewed data/
);

const shortProtocol = structuredClone(protocol);
shortProtocol.longOnly = false;
const shortRegistration = { ...registration, trialId: "EGX-MOMENTUM-003", protocol: shortProtocol, protocolHash: sha256(shortProtocol) };
assert.throws(
  () => appendRegistryEvent(empty, "trial_registered", shortRegistration, "2026-12-29T10:00:00.000Z"),
  /only long-only/
);

const invalidDateProtocol = structuredClone(protocol);
invalidDateProtocol.validation.startDate = "2024-02-30";
const invalidDateRegistration = { ...registration, trialId: "EGX-MOMENTUM-004", protocol: invalidDateProtocol, protocolHash: sha256(invalidDateProtocol) };
assert.throws(
  () => appendRegistryEvent(empty, "trial_registered", invalidDateRegistration, "2026-12-29T10:00:00.000Z"),
  /valid startDate\/endDate/
);
const yearZeroProtocol = structuredClone(protocol);
yearZeroProtocol.validation.startDate = "0000-01-01";
const yearZeroRegistration = { ...registration, trialId: "EGX-MOMENTUM-005", protocol: yearZeroProtocol, protocolHash: sha256(yearZeroProtocol) };
assert.throws(
  () => appendRegistryEvent(empty, "trial_registered", yearZeroRegistration, "2026-12-29T10:00:00.000Z"),
  /valid startDate\/endDate/
);

const backwards = appendRegistryEvent(registered, "trial_invalidated", { trialId: registration.trialId, reason: "fixture invalidation" }, "2026-12-29T10:01:00.000Z");
assert.equal(auditExperimentRegistry(backwards).integrity.valid, true);
const backwardsTime = structuredClone(backwards);
backwardsTime.events[1].occurredAt = "2026-12-29T09:59:00.000Z";
backwardsTime.events[1].eventHash = sha256({ sequence: 2, eventType: backwardsTime.events[1].eventType, occurredAt: backwardsTime.events[1].occurredAt, payload: backwardsTime.events[1].payload, previousHash: backwardsTime.events[1].previousHash });
assert.equal(auditExperimentRegistry(backwardsTime).integrity.valid, false);
assert.ok(auditExperimentRegistry(backwardsTime).integrity.errors.some(x => x.includes("timestamp moves backwards")));

console.log("Prospective experiment trial registry integrity tests passed.");
