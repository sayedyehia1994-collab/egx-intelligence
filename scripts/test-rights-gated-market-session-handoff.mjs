import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRightsGatedMarketSessionArchiveHandoff } from "./rights-gated-market-session-handoff.mjs";

const repositoryRoot = process.cwd();
const archiveRoot = await mkdtemp(join(tmpdir(), "egx-rights-gated-handoff-"));
try {
  const handoff = createRightsGatedMarketSessionArchiveHandoff({
    repositoryRoot,
    archiveRoot,
    parserVersion: "synthetic-test/1.0.0",
    admissionContext: null
  });
  const result = await handoff({
    sourceId: "egx_official",
    requestedSession: "2026-12-30",
    batch: { sourceId: "egx_official", sessionDate: "2026-12-30" },
    rawPayload: Buffer.from("synthetic raw bytes")
  });
  assert.equal(result.admitted, false);
  assert.equal(result.status, "blocked");
  assert.equal(result.reason, "complete_independent_admission_context_required");

  const missingEvidence = createRightsGatedMarketSessionArchiveHandoff({
    repositoryRoot,
    archiveRoot,
    parserVersion: "synthetic-test/1.0.0",
    admissionContext: {
      reconciliationReport: {},
      snapshot: {},
      rightsReview: {},
      temporalIdentityLedger: {},
      identityByteVerification: {},
      marketSessionDecision: {},
      requestedTickers: ["TEST.CA"],
      maxStalenessDays: 1
    }
  });
  const rejected = await missingEvidence({
    sourceId: "egx_official",
    requestedSession: "2026-12-30",
    batch: { sourceId: "egx_official", sessionDate: "2026-12-30", retrievedAt: "2026-12-30T15:00:00Z", instruments: [] },
    rawPayload: Buffer.from("synthetic raw bytes")
  });
  assert.equal(rejected.admitted, false);
  assert.equal(rejected.status, "blocked");
  assert.equal(rejected.reason, "normalized_market_batch_validation_failed");

  await assert.rejects(() => readFile(join(archiveRoot, "manifest.jsonl"), "utf8"), { code: "ENOENT" },
    "A blocked handoff must not create or mutate the immutable archive.");
} finally {
  await rm(archiveRoot, { recursive: true, force: true });
}
console.log("Rights-gated market-session handoff PASS: adapter-supplied admission claims are ignored; incomplete evidence and invalid batches cannot reach the archive.");
