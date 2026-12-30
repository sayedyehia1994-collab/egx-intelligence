import assert from "node:assert/strict";
import { toSourceRefreshOutcomeRecords, toDataAdmissionOutcome, toPublishedUpdateRun } from "./source-outcome-pipeline.mjs";
import { loadContracts, validateRecord } from "./validate-data-contracts.mjs";
import { evaluateMarketDataAdmission } from "./market-data-admission-gate.mjs";

const contracts = await loadContracts();
const report = {
  requestedSession: "2026-12-29",
  completedAt: "2026-12-30T21:45:00+02:00",
  results: [
    { sourceId: "blocked_source", status: "blocked", reason: "rights_denied", permissionChecks: [
      { use: "collect", decision: "denied", code: "DENIED" },
      { use: "store", decision: "denied", code: "DENIED" },
      { use: "process", decision: "denied", code: "DENIED" }
    ] },
    { sourceId: "missing_adapter", status: "not_configured", reason: "no_adapter_registered", permissionChecks: [] },
    { sourceId: "provider_ok", status: "succeeded", batchId: "batch-1", recordCount: 5, permissionChecks: [
      { use: "collect", decision: "approved", code: "APPROVED" },
      { use: "store", decision: "approved", code: "APPROVED" },
      { use: "process", decision: "approved", code: "APPROVED" }
    ] },
    { sourceId: "provider_failed", status: "failed", reason: "adapter_threw", errorCode: "NETWORK_TIMEOUT", permissionChecks: [] }
  ]
};
const outcomes = toSourceRefreshOutcomeRecords(report, { runIdPrefix: "cycle-001" });
assert.equal(outcomes.length, 4);
assert.deepEqual(outcomes.map(x => x.adapterInvoked), [false, false, true, true]);
for (const outcome of outcomes) {
  assert.deepEqual(validateRecord(contracts.get("source-refresh-outcome"), outcome), []);
  assert.equal(outcome.dataAdmission.admitted, false);
  assert.equal(outcome.dataAdmission.status, "not_evaluated");
}
assert.equal(outcomes[2].batchId, "batch-1");
assert.equal(outcomes[3].failureReason, "adapter_threw");

const nativePermissionShape = toSourceRefreshOutcomeRecords({
  requestedSession: "2026-12-29", completedAt: "2026-12-30T21:45:00+02:00",
  results: [{ sourceId: "native_permission_source", status: "blocked", reason: "permission_denied",
    permissionChecks: [{ use: "collect", allowed: false, code: "DENIED" }, { use: "store", allowed: false, code: "DENIED" }, { use: "process", allowed: false, code: "DENIED" }] }]
}, { runIdPrefix: "native-shape" })[0];
assert.equal(nativePermissionShape.permissionChecks[0].decision, "denied");
assert.deepEqual(validateRecord(contracts.get("source-refresh-outcome"), nativePermissionShape), []);


const gateIds = ["source_permission:collect", "raw_provenance_hash", "market_session_date", "canonical_uniqueness", "freshness", "coverage_completeness"];
const eligibleResearch = {
  sourceId: "provider_ok", status: "ELIGIBLE_FOR_BOUNDED_INTERNAL_RESEARCH",
  eligibleForResearch: true, eligibleForProduction: false, productionApprovalGranted: false,
  blockers: [], gates: gateIds.map(id => ({ id, passed: true, reason: "synthetic test only" }))
};
const researchAdmission = toDataAdmissionOutcome({
  evaluation: eligibleResearch, sourceId: "provider_ok", asOf: "2026-12-29",
  retrievedAt: "2026-12-30T21:45:00+02:00", batchId: "batch-1", runId: "admission-research-001", mode: "research"
});
assert.equal(researchAdmission.status, "accepted");
assert.equal(researchAdmission.scope, "bounded_internal_research");
assert.deepEqual(validateRecord(contracts.get("data-admission-outcome"), researchAdmission), []);
assert.throws(() => toPublishedUpdateRun({ admission: researchAdmission, publication: {
  published: true, sourceId: "provider_ok", session: "2026-12-29", batchId: "batch-1",
  runId: "publish-research", publishedAt: "2026-12-30T21:46:05+02:00", rowsWritten: 5
} }), /production-scoped/);

const reviewOnly = { ...eligibleResearch, status: "ELIGIBLE_FOR_PRODUCTION_REVIEW", eligibleForResearch: false, eligibleForProductionReview: true };
const reviewOutcome = toDataAdmissionOutcome({
  evaluation: reviewOnly, sourceId: "provider_ok", asOf: "2026-12-29",
  retrievedAt: "2026-12-30T21:45:00+02:00", batchId: "batch-1", runId: "admission-review-001", mode: "production"
});
assert.equal(reviewOutcome.status, "not_evaluated", "review eligibility is not production admission");
assert.equal(reviewOutcome.admitted, false);
assert.deepEqual(validateRecord(contracts.get("data-admission-outcome"), reviewOutcome), []);

const blocked = { ...eligibleResearch, status: "BLOCKED", eligibleForResearch: false, gates: eligibleResearch.gates.map(gate => gate.id === "source_permission:collect" ? { ...gate, passed: false } : gate), blockers: [{ gate: "source_permission:collect", reason: "permission_denied" }] };
const rejectedOutcome = toDataAdmissionOutcome({
  evaluation: blocked, sourceId: "provider_ok", asOf: "2026-12-29",
  retrievedAt: "2026-12-30T21:45:00+02:00", batchId: "batch-1", runId: "admission-rejected-001", mode: "research"
});
assert.equal(rejectedOutcome.status, "rejected");
assert.equal(rejectedOutcome.checks.rights, "failed");
assert.deepEqual(validateRecord(contracts.get("data-admission-outcome"), rejectedOutcome), []);

const actualGateBlocked = evaluateMarketDataAdmission({
  registry: { sources: [] },
  sourceId: "unregistered_synthetic_source",
  decisionAt: "2026-12-30T21:45:00+02:00",
  marketSessionDate: "2026-12-29",
  mode: "research",
  maxStalenessDays: 1
});
assert.equal(actualGateBlocked.status, "BLOCKED", "the real admission gate must fail closed for an unregistered source");
const actualGateOutcome = toDataAdmissionOutcome({
  evaluation: actualGateBlocked, sourceId: "unregistered_synthetic_source", asOf: "2026-12-29",
  retrievedAt: "2026-12-30T21:45:00+02:00", batchId: "synthetic-batch-gate-blocked",
  runId: "admission-real-gate-blocked-001", mode: "research"
});
assert.equal(actualGateOutcome.status, "rejected");
assert.equal(actualGateOutcome.admitted, false);
assert.equal(actualGateOutcome.checks.rights, "failed");
assert.ok(actualGateOutcome.reasons.length > 0);
assert.deepEqual(validateRecord(contracts.get("data-admission-outcome"), actualGateOutcome), []);

assert.throws(() => toDataAdmissionOutcome({
  evaluation: { ...actualGateBlocked, blockers: [{ gate: "source_registry" }] },
  sourceId: "unregistered_synthetic_source", asOf: "2026-12-29",
  retrievedAt: "2026-12-30T21:45:00+02:00", batchId: "synthetic-batch-malformed",
  runId: "admission-malformed-blocker-001", mode: "research"
}), /malformed blocker|blocker reason/);
assert.throws(() => toPublishedUpdateRun({
  admission: { ...productionAdmission, batchId: "" }, publication
}), /admission batchId/);


const eligibleProduction = { ...eligibleResearch, status: "ELIGIBLE_FOR_PRODUCTION", eligibleForResearch: false, eligibleForProduction: true, productionApprovalGranted: true };
const productionAdmission = toDataAdmissionOutcome({
  evaluation: eligibleProduction, sourceId: "provider_ok", asOf: "2026-12-29",
  retrievedAt: "2026-12-30T21:45:00+02:00", batchId: "batch-1", runId: "admission-production-001", mode: "production"
});
assert.equal(productionAdmission.status, "accepted");
assert.equal(productionAdmission.scope, "production");
assert.deepEqual(validateRecord(contracts.get("data-admission-outcome"), productionAdmission), []);
assert.throws(() => toDataAdmissionOutcome({
  evaluation: { ...eligibleResearch, gates: [...eligibleResearch.gates, { id: "unknown_gate", passed: true }] },
  sourceId: "provider_ok", asOf: "2026-12-29", retrievedAt: "2026-12-30T21:45:00+02:00",
  batchId: "batch-1", runId: "admission-unknown-001", mode: "research"
}), /unmapped admission gate/);

const publication = {
  published: true, sourceId: "provider_ok", session: "2026-12-29", batchId: "batch-1",
  runId: "publish-001", startedAt: "2026-12-30T21:46:00+02:00",
  publishedAt: "2026-12-30T21:46:05+02:00", rowsWritten: 5
};
const updateRun = toPublishedUpdateRun({ admission: productionAdmission, publication });
assert.deepEqual(validateRecord(contracts.get("update-run"), updateRun), []);
assert.equal(updateRun.status, "success");
assert.equal(updateRun.session, productionAdmission.asOf);

assert.throws(() => toPublishedUpdateRun({ admission: { ...productionAdmission, status: "rejected", admitted: false }, publication }), /accepted production-scoped data-admission/);
assert.throws(() => toPublishedUpdateRun({ admission: { ...productionAdmission, checks: { ...productionAdmission.checks, coverage: "failed" } }, publication }), /fully checked/);
assert.throws(() => toPublishedUpdateRun({ admission: { ...productionAdmission, reasons: ["unresolved"] }, publication }), /fully checked/);
assert.throws(() => toPublishedUpdateRun({ admission: productionAdmission, publication: { ...publication, batchId: "different-batch" } }), /must match/);
assert.throws(() => toPublishedUpdateRun({ admission: productionAdmission, publication: { ...publication, published: false } }), /must match/);
assert.throws(() => toSourceRefreshOutcomeRecords(report, { runIdPrefix: "" }), /runIdPrefix/);

console.log("Source outcome pipeline PASS: refresh results map to the versioned contract; publication success requires matching accepted admission and explicit publication receipt.");
