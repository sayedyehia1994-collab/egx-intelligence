import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runAndPersistSourceRefresh } from "./source-refresh-persistence-runner.mjs";
import { loadContracts, validateRecord } from "./validate-data-contracts.mjs";

const permissionRegistry = JSON.parse(await readFile(new URL("../data/reference/source-permissions.json", import.meta.url), "utf8"));
const sourceId = permissionRegistry.sources[0].id;
let adapterCalls = 0;
const dir = await mkdtemp(join(tmpdir(), "egx-refresh-persist-"));
try {
  const report = await runAndPersistSourceRefresh({
    permissionRegistry,
    sourceIds: [sourceId],
    adapters: { [sourceId]: async () => { adapterCalls += 1; return { status: "succeeded", batchId: "must-not-run", asOf: "2026-12-29", recordCount: 1 }; } },
    requestedSession: "2026-12-29",
    marketSessionDecision: {
      decision: "confirmed_trading", confirmed: true, sessionDate: "2026-12-29",
      evidenceUrl: "https://www.egx.com.eg/en/calendar", reviewer: "synthetic test reviewer", reviewedAt: "2026-12-29"
    },
    now: new Date("2026-12-30T21:45:00+02:00"),
    startedAt: "2026-12-30T21:45:00+02:00",
    runIdPrefix: "end-to-end-synthetic-refresh",
    repositoryRoot: process.cwd()
  }, { ledgerDir: dir });

  assert.equal(adapterCalls, 0, "a denied source must never reach its adapter");
  assert.equal(report.status, "blocked");
  assert.equal(report.outcomeRecords.length, 1);
  assert.equal(report.outcomeRecords[0].status, "blocked");
  assert.equal(report.outcomeRecords[0].adapterInvoked, false);
  assert.equal(report.outcomeRecords[0].dataAdmission.admitted, false);
  assert.equal(report.persistence.appended, 1);

  const ledgerPath = join(dir, "source-refresh-outcomes", "2026-12.jsonl");
  const persisted = JSON.parse((await readFile(ledgerPath, "utf8")).trim());
  const contracts = await loadContracts();
  assert.deepEqual(validateRecord(contracts.get("source-refresh-outcome"), persisted), []);
  assert.equal(persisted.status, "blocked");
  assert.equal(persisted.adapterInvoked, false);
  assert.equal(persisted.dataAdmission.status, "not_evaluated");
  assert.ok(!Object.hasOwn(persisted, "rawPayload"));
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log("Refresh-to-persistence integration PASS: permission gate, outcome mapping and append-only storage remain fail-closed.");
