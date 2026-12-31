import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRightsGatedMarketSessionArchiveHandoff, resolveMarketSessionDecision, validateRequestedBatchUniverse } from "./rights-gated-market-session-handoff.mjs";


const orchestratorDecision = { decision: "confirmed_trading", confirmed: true, sessionDate: "2026-12-30", evidenceUrl: "https://www.egx.com.eg/en/TradingCalendar", reviewer: "orchestrator", reviewedAt: "2026-12-30" };
const staleContextDecision = { ...orchestratorDecision, sessionDate: "2026-12-29", reviewer: "stale archive context" };
assert.equal(
  resolveMarketSessionDecision({ marketSessionDecision: orchestratorDecision }, { marketSessionDecision: staleContextDecision }),
  orchestratorDecision,
  "the orchestrator-confirmed decision must take precedence over stale admission-context metadata"
);
assert.equal(
  resolveMarketSessionDecision({}, { marketSessionDecision: staleContextDecision }),
  staleContextDecision,
  "the admission-context decision remains a fallback when no orchestrator decision is supplied"
);

const requestedUniverse = ["ABUK.CA", "COMI.CA", "FWRY.CA"];
assert.deepEqual(
  validateRequestedBatchUniverse({ instruments: requestedUniverse.map(ticker => ({ ticker })) }, requestedUniverse).ok,
  true,
  "an exact normalized requested universe is eligible"
);
const missingTicker = validateRequestedBatchUniverse(
  { instruments: [{ ticker: "ABUK.CA" }, { ticker: "COMI.CA" }] },
  requestedUniverse
);
assert.equal(missingTicker.ok, false);
assert.ok(missingTicker.errors.some(error => error.includes("batch_missing_requested_tickers:FWRY.CA")));
const unexpectedTicker = validateRequestedBatchUniverse(
  { instruments: [{ ticker: "ABUK.CA" }, { ticker: "COMI.CA" }, { ticker: "SWDY.CA" }] },
  requestedUniverse
);
assert.equal(unexpectedTicker.ok, false);
assert.ok(unexpectedTicker.errors.some(error => error.includes("batch_contains_unrequested_tickers:SWDY.CA")));
assert.equal(validateRequestedBatchUniverse(
  { instruments: [{ ticker: "ABUK.CA" }, { ticker: "ABUK.CA" }, { ticker: "FWRY.CA" }] },
  requestedUniverse
).ok, false, "duplicate batch tickers must be rejected");
assert.equal(validateRequestedBatchUniverse(
  { instruments: [{ ticker: "ABUK.CA" }] },
  ["ABUK.CA", "ABUK.CA"]
).ok, false, "duplicate requested tickers must be rejected");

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
      requestedTickers: ["TEST.CA"],
      maxStalenessDays: 1
    }
  });
  const rejected = await missingEvidence({
    sourceId: "egx_official",
    requestedSession: "2026-12-30",
    marketSessionDecision: orchestratorDecision,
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
