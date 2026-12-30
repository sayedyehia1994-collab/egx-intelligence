import assert from "node:assert/strict";
import { toSourceRefreshOutcomeRecords, toPublishedUpdateRun } from "./source-outcome-pipeline.mjs";
import { loadContracts, validateRecord } from "./validate-data-contracts.mjs";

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

const admission = {
  schemaVersion: "1.0.0", sourceId: "provider_ok", asOf: "2026-12-29",
  retrievedAt: "2026-12-30T21:45:00+02:00", runId: "admission-001", batchId: "batch-1",
  status: "accepted", admitted: true,
  checks: { rights: "passed", provenance: "passed", session: "passed", identity: "passed", quality: "passed", coverage: "passed" },
  reasons: []
};
const publication = {
  published: true, sourceId: "provider_ok", session: "2026-12-29", batchId: "batch-1",
  runId: "publish-001", startedAt: "2026-12-30T21:46:00+02:00",
  publishedAt: "2026-12-30T21:46:05+02:00", rowsWritten: 5
};
const updateRun = toPublishedUpdateRun({ admission, publication });
assert.deepEqual(validateRecord(contracts.get("update-run"), updateRun), []);
assert.equal(updateRun.status, "success");
assert.equal(updateRun.session, admission.asOf);

assert.throws(() => toPublishedUpdateRun({ admission: { ...admission, status: "rejected", admitted: false }, publication }), /accepted data-admission/);
assert.throws(() => toPublishedUpdateRun({ admission, publication: { ...publication, batchId: "different-batch" } }), /must match/);
assert.throws(() => toPublishedUpdateRun({ admission, publication: { ...publication, published: false } }), /must match/);
assert.throws(() => toSourceRefreshOutcomeRecords(report, { runIdPrefix: "x" }), /runIdPrefix/);

console.log("Source outcome pipeline PASS: refresh results map to the versioned contract; publication success requires matching accepted admission and explicit publication receipt.");
