import assert from "node:assert/strict";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluateMarketDataAdmission } from "./market-data-admission-gate.mjs";
import { persistEvaluatedAdmission } from "./data-admission-persistence-runner.mjs";
import { loadContracts, validateRecord } from "./validate-data-contracts.mjs";

// Exercise the real fail-closed admission gate: an unregistered source is rejected.
const evaluation = evaluateMarketDataAdmission({
  registry: { sources: [] },
  sourceId: "unregistered-synthetic-source",
  mode: "production"
});
assert.equal(evaluation.status, "BLOCKED");

const dir = await mkdtemp(join(tmpdir(), "egx-admission-persist-"));
try {
  const metadata = {
    sourceId: "unregistered-synthetic-source",
    asOf: "2026-12-29",
    retrievedAt: "2026-12-30T21:45:00+02:00",
    batchId: "synthetic-denied-batch",
    runId: "synthetic-admission-denied-001",
    mode: "production"
  };
  await assert.rejects(
    persistEvaluatedAdmission(evaluation, { ...metadata, mode: "research" }, { ledgerDir: dir }),
    /evaluation mode must match/
  );
  const path = join(dir, "data-admission-outcomes", "2026-12.jsonl");
  await assert.rejects(access(path), error => error.code === "ENOENT",
    "mode mismatch must be rejected before creating or appending the outcome ledger");
  const result = await persistEvaluatedAdmission(evaluation, metadata, { ledgerDir: dir });
  assert.equal(result.outcome.status, "rejected");
  assert.equal(result.outcome.admitted, false);
  assert.equal(result.persistence.appended, 1);
  assert.ok(result.outcome.reasons.length > 0);

  const saved = JSON.parse((await readFile(path, "utf8")).trim());
  const contracts = await loadContracts();
  assert.deepEqual(validateRecord(contracts.get("data-admission-outcome"), saved), []);
  assert.equal(saved.status, "rejected");
  assert.equal(saved.admitted, false);
  assert.equal(saved.scope, "production");

  const replay = await persistEvaluatedAdmission(evaluation, metadata, { ledgerDir: dir });
  assert.equal(replay.persistence.idempotent, 1);
  assert.equal(replay.persistence.appended, 0);
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log("Admission-to-persistence integration PASS: actual denied gate outcome is schema-validated and append-only.");
