import assert from "node:assert/strict";
import { deriveSourceQualityEvidence } from "./source-quality-evidence.mjs";
const now = Date.parse("2026-12-31T16:00:00Z");
const record = (recordId, sourceId, retrievedAt = "2026-12-31T15:00:00Z") => ({
  recordId, sourceId, sessionDate: "2026-12-31", retrievedAt, recordedAt: "2026-12-31T15:01:00Z",
  parserVersion: "synthetic/1.0.0", rawSha256: "a".repeat(64), normalizedSha256: "b".repeat(64)
});
const batch = (sourceId, close, currency = "EGP", adjustmentBasis = "unadjusted", retrievedAt = "2026-12-31T15:00:00Z") => ({
  sourceId, sessionDate: "2026-12-31", retrievedAt, currency, adjustmentBasis,
  instruments: [{ ticker: "TEST.CA", instrumentId: "EGS000000001", bars: [{
    date: "2026-12-31", open: 10, high: 12, low: 9, close, volume: 100
  }] }]
});
const archiveRead = {
  status: "archive_verified", rejected: [],
  records: [record("archive-a", "provider-a"), record("archive-b", "provider-b")],
  batches: [
    { archiveRecordId: "archive-a", batch: batch("provider-a", 10.5) },
    { archiveRecordId: "archive-b", batch: batch("provider-b", 10.6) }
  ]
};
const result = deriveSourceQualityEvidence({ archiveRead, now, freshnessMaxAgeMs: 2 * 60 * 60 * 1000 });
assert.equal(result.status, "evidence_incomplete");
assert.equal(result.selectorEligible, false);
assert.equal(result.scoreInputsProduced, false);
assert.equal(result.dimensions.reliability.status, "unknown");
assert.equal(result.dimensions.coverage.status, "unknown");
assert.equal(result.dimensions.freshness.status, "measured_within_policy");
assert.equal(result.dimensions.provenance.status, "verified");
assert.equal(result.consistencyDiagnostics.comparisons.length, 5);
const closeComparison = result.consistencyDiagnostics.comparisons.find(item => item.key[3] === "close");
assert.equal(closeComparison.pairs[0].absoluteDifference, 0.1);
assert.ok(!Object.hasOwn(result.dimensions.reliability, "score"));
assert.ok(!Object.hasOwn(result.dimensions.consistency, "score"));

const stale = deriveSourceQualityEvidence({
  archiveRead: { ...archiveRead, records: [record("archive-a", "provider-a", "2026-12-30T12:00:00Z")], batches: [{ archiveRecordId: "archive-a", batch: batch("provider-a", 10.5, "EGP", "unadjusted", "2026-12-30T12:00:00Z") }] },
  now, freshnessMaxAgeMs: 60 * 60 * 1000
});
assert.equal(stale.dimensions.freshness.status, "measured_review_required");
assert.equal(stale.perRecord[0].freshness.status, "stale");

const incomparable = deriveSourceQualityEvidence({
  archiveRead: { ...archiveRead, batches: [
    { archiveRecordId: "archive-a", batch: batch("provider-a", 10.5, "EGP", "unadjusted") },
    { archiveRecordId: "archive-b", batch: batch("provider-b", 10.6, "USD", "split_adjusted") }
  ] }, now
});
assert.equal(incomparable.consistencyDiagnostics.comparisons.length, 0);
assert.equal(incomparable.consistencyDiagnostics.withheld.length, 5);

assert.throws(() => deriveSourceQualityEvidence({
  archiveRead: { ...archiveRead, batches: [{ archiveRecordId: "archive-a", batch: batch("wrong-provider", 10) }] }, now
}), /batch_record_binding_invalid/);
assert.throws(() => deriveSourceQualityEvidence({
  archiveRead: { ...archiveRead, records: [record("archive-a", "provider-a"), record("archive-a", "provider-b")] }, now
}), /record_evidence_invalid/);
assert.throws(() => deriveSourceQualityEvidence({ archiveRead, now, freshnessMaxAgeMs: -1 }), /freshnessMaxAgeMs/);
console.log("Source-quality evidence tests PASS: freshness measurements, archive provenance, cross-source diagnostics, missing reliability/coverage gates, no fabricated scores.");
