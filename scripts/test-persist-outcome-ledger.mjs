import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { persistOutcomeRecords } from "./persist-outcome-ledger.mjs";
import { toSourceRefreshOutcomeRecords, toDataAdmissionOutcome } from "./source-outcome-pipeline.mjs";
import { loadContracts } from "./validate-data-contracts.mjs";

const contracts = await loadContracts();
const refresh = toSourceRefreshOutcomeRecords({
  requestedSession: "2026-12-29", completedAt: "2026-12-30T21:45:00+02:00",
  results: [{ sourceId: "synthetic_provider", status: "blocked", reason: "rights_not_approved",
    permissionChecks: [{ use: "collect", decision: "denied", code: "DENIED" }] }]
}, { runIdPrefix: "persist-test-refresh" });

const admissionEvaluation = {
  sourceId: "synthetic_provider", status: "BLOCKED", eligibleForResearch: false,
  eligibleForProduction: false, productionApprovalGranted: false,
  gates: [{ id: "source_permission:collect", passed: false, reason: "denied" }],
  blockers: [{ gate: "source_permission:collect", reason: "rights_not_approved" }]
};
const admission = toDataAdmissionOutcome({
  evaluation: admissionEvaluation, sourceId: "synthetic_provider", asOf: "2026-12-29",
  retrievedAt: "2026-12-30T21:45:00+02:00", batchId: "synthetic-batch-1",
  runId: "persist-test-admission-001", mode: "research"
});

const dir = await mkdtemp(join(tmpdir(), "egx-outcome-ledger-"));
try {
  const first = await persistOutcomeRecords(refresh, {
    contractName: "source-refresh-outcome", ledgerDir: dir, contracts
  });
  assert.equal(first.appended, 1);
  assert.equal(first.idempotent, 0);

  const refreshPath = join(dir, "source-refresh-outcomes", "2026-12.jsonl");
  const original = await readFile(refreshPath, "utf8");
  const replay = await persistOutcomeRecords(refresh, {
    contractName: "source-refresh-outcome", ledgerDir: dir, contracts
  });
  assert.equal(replay.appended, 0);
  assert.equal(replay.idempotent, 1);
  assert.equal(await readFile(refreshPath, "utf8"), original);

  await assert.rejects(() => persistOutcomeRecords([{
    ...refresh[0], recordCount: 999, rawPayload: { price: 123 }
  }], { contractName: "source-refresh-outcome", ledgerDir: dir, contracts }), /violates source-refresh-outcome/);
  await assert.rejects(() => persistOutcomeRecords([
    refresh[0], { ...refresh[0], runId: refresh[0].runId }
  ], { contractName: "source-refresh-outcome", ledgerDir: dir, contracts }), /duplicate_run_id_in_append_batch/);

  await assert.rejects(() => persistOutcomeRecords([{
    ...refresh[0], failureReason: "changed reason"
  }], { contractName: "source-refresh-outcome", ledgerDir: dir, contracts }), /outcome_ledger_run_id_conflict/);
  assert.equal(await readFile(refreshPath, "utf8"), original, "conflicting replay must not mutate the ledger");

  const admissionResult = await persistOutcomeRecords([admission], {
    contractName: "data-admission-outcome", ledgerDir: dir, contracts
  });
  assert.equal(admissionResult.appended, 1);
  const admissionPath = join(dir, "data-admission-outcomes", "2026-12.jsonl");
  const persistedAdmission = JSON.parse((await readFile(admissionPath, "utf8")).trim());
  assert.equal(persistedAdmission.status, "rejected");
  assert.equal(persistedAdmission.admitted, false);

  await assert.rejects(() => persistOutcomeRecords([refresh[0], {
    ...refresh[0], asOf: "2027-01-01", runId: "other-month-run"
  }], { contractName: "source-refresh-outcome", ledgerDir: dir, contracts }), /cannot span multiple asOf months/);
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log("Outcome persistence PASS: separate append-only contract ledgers, schema validation, idempotent replay and conflict rejection.");
