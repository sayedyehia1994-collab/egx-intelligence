import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { appendMarketSessionArchive } from "./market-session-archive.mjs";
import { readAdmittedMarketSessionArchive } from "./market-session-archive-reader.mjs";
const root = await mkdtemp(join("/tmp", "egx-archive-reader-"));
const evidence = Buffer.from("synthetic archive-reader permission evidence");
await writeFile(join(root, "permission-evidence.txt"), evidence);
const registry = {
  schemaVersion: "1.0.0", uses: ["collect", "store", "process", "display", "redistribute"], defaultDecision: "denied",
  sources: [{
    id: "synthetic-replay-source", name: "Synthetic replay source", class: "synthetic_test",
    uses: { collect: "approved", store: "approved", process: "approved", display: "denied", redistribute: "denied" },
    approval: {
      reviewer: "synthetic-test", scope: "Synthetic fixtures only", reviewedAt: "2026-12-28",
      evidenceUrl: "https://example.com/synthetic-permission", evidenceDocumentPath: "permission-evidence.txt",
      evidenceSha256: createHash("sha256").update(evidence).digest("hex"), uses: ["collect", "store", "process"]
    }
  }]
};
const batch = {
  sourceId: "synthetic-replay-source", retrievedAt: "2026-12-28T15:10:00Z", sessionDate: "2026-12-28",
  currency: "EGP", adjustmentBasis: "unadjusted",
  instruments: [{ ticker: "TEST.CA", instrumentId: "EGS000000001", bars: [{ date: "2026-12-28", open: 10, high: 11, low: 9, close: 10.5, volume: 100 }] }]
};
const common = {
  root: join(root, "archive"), batch,
  admission: { status: "ELIGIBLE_FOR_PRODUCTION_REVIEW", eligibleForProductionReview: true, productionApprovalGranted: false },
  permissionRegistry: registry, repositoryRoot: root,
  marketSessionDecision: { decision: "confirmed_trading", confirmed: true, sessionDate: "2026-12-28", reviewedAt: "2026-12-28", evidenceUrl: "https://www.egx.com.eg/en" },
  parserVersion: "synthetic-parser/1.0.0"
};
try {
  const first = await appendMarketSessionArchive({ ...common, rawPayload: Buffer.from("synthetic original bytes v1"), now: new Date("2026-12-28T16:00:00Z") });
  const second = await appendMarketSessionArchive({ ...common, rawPayload: Buffer.from("synthetic original bytes v2"), parserVersion: "synthetic-parser/1.0.1", now: new Date("2026-12-28T17:00:00Z") });
  assert.equal(second.supersedesRecordId, first.recordId);
  const loaded = await readAdmittedMarketSessionArchive({ root: common.root, permissionRegistry: registry, repositoryRoot: root });
  assert.equal(loaded.status, "archive_verified", JSON.stringify(loaded));
  assert.equal(loaded.recordCount, 1);
  assert.equal(loaded.records[0].recordId, second.recordId);
  assert.equal(loaded.batches[0].batch.instruments[0].bars[0].close, 10.5);
  assert.equal(loaded.replayReady, false);
  assert.deepEqual(loaded.replayBlockers, ["quality_metrics_not_archived_or_independently_reconstructable"]);
  const denied = structuredClone(registry);
  denied.sources[0].uses.process = "denied";
  denied.sources[0].approval.uses = ["collect", "store"];
  const blocked = await readAdmittedMarketSessionArchive({ root: common.root, permissionRegistry: denied, repositoryRoot: root });
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.recordCount, 0);
  assert.match(blocked.rejected[0].reasons[0], /current_permission_process_denied/);
  const manifest = (await readFile(join(common.root, "manifest.jsonl"), "utf8")).trim().split("\n").map(JSON.parse);
  await writeFile(join(common.root, manifest[1].normalizedPath), Buffer.from("{tampered"));
  const tampered = await readAdmittedMarketSessionArchive({ root: common.root, permissionRegistry: registry, repositoryRoot: root });
  assert.equal(tampered.status, "blocked");
  assert.match(tampered.rejected[0].reasons[0], /hash_mismatch/);

  const symlinkArchive = join(root, "archive-symlink");
  await appendMarketSessionArchive({
    ...common, root: symlinkArchive, rawPayload: Buffer.from("synthetic symlink boundary bytes"),
    now: new Date("2026-12-28T18:00:00Z")
  });
  const symlinkManifest = (await readFile(join(symlinkArchive, "manifest.jsonl"), "utf8")).trim().split("\\n").map(JSON.parse);
  const normalizedTarget = join(symlinkArchive, symlinkManifest[0].normalizedPath);
  const outsideTarget = join(root, "outside-normalized.json");
  await writeFile(outsideTarget, await readFile(normalizedTarget));
  await rm(normalizedTarget);
  await symlink(outsideTarget, normalizedTarget);
  const symlinkResult = await readAdmittedMarketSessionArchive({
    root: symlinkArchive, permissionRegistry: registry, repositoryRoot: root
  });
  assert.equal(symlinkResult.status, "blocked");
  assert.match(symlinkResult.rejected[0].reasons[0], /symlink_path/);
} finally { await rm(root, { recursive: true, force: true }); }
console.log("Market-session archive reader tests PASS: current rights, immutable hashes, normalized bindings, supersession, symlink containment and explicit quality-evidence replay block.");
