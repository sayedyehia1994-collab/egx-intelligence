import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { auditInstrumentUniverseCoverage } from "./audit-instrument-universe-coverage.mjs";
import { isValidIsin } from "./validate-instrument-master.mjs";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "egx-universe-coverage-"));
try {
  fs.mkdirSync(path.join(root, "evidence"));
  const bytes = Buffer.from("synthetic expected universe capture; not real EGX data");
  fs.writeFileSync(path.join(root, "evidence", "universe.txt"), bytes);
  const evidence = [{
    sourceUrl: "https://example.invalid/official-directory",
    documentTitle: "Synthetic complete directory fixture",
    publishedAt: "2026-12-30",
    capturedAt: "2026-12-30T10:00:00Z",
    sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
    byteLength: bytes.length,
    retainedPath: "evidence/universe.txt",
    reviewedBy: "test",
    reviewedAt: "2026-12-30T11:00:00Z"
  }];
  const emptySegments = ["main", "sme", "otc", "debt", "funds"].map(id => ({
    id,
    assetClass: ["main", "sme", "otc"].includes(id) ? "equity" : id === "funds" ? "fund" : id,
    status: "not_established",
    expectedInstrumentIds: [],
    sourceEvidence: [],
    reason: "No verified complete universe fixture."
  }));
  const empty = auditInstrumentUniverseCoverage({ segments: emptySegments }, { records: [] }, root);
  assert.equal(empty.valid, true, empty.errors.join("; "));
  assert.equal(empty.equityCoverage.status, "unknown");
  assert.equal(empty.segments.find(x => x.segment === "main").coveragePct, null);
  assert.equal(empty.debtCoverage.coveragePct, null);

  const isin = prefix => {
    const base = prefix + "000000001";
    for (let n = 0; n <= 9; n++) if (isValidIsin(base + n)) return base + n;
    throw new Error("synthetic ISIN generation failed");
  };
  const mainIsinBase = "EGS00000000";
  let mainIsin = null;
  for (let digit = 0; digit <= 9; digit++) if (isValidIsin(mainIsinBase + digit)) { mainIsin = mainIsinBase + digit; break; }
  assert.ok(mainIsin);
  const master = { records: [
    { instrumentId: "EQ-MAIN-1", instrumentFamily: "equity", isin: "EGS38191C010", issuerId: "ISSUER-1", exchangeCode: "EGX", marketSegment: "main", currency: "EGP", status: "active", validFrom: "2026-01-01", knownFrom: "2026-01-01T00:00:00Z", sourceEvidence: evidence },
    { instrumentId: "DEBT-1", instrumentFamily: "government_bond", isin: isin("ZY"), issuerId: "ISSUER-2", exchangeCode: "EGX", marketSegment: "debt", currency: "EGP", status: "active", validFrom: "2026-01-01", knownFrom: "2026-01-01T00:00:00Z", sourceEvidence: evidence }
  ] };
  const partialSegments = emptySegments.map(s => s.id === "main" ? {
    ...s, status: "partial_verified", expectedInstrumentIds: ["EQ-MAIN-1", "EQ-MAIN-2"], sourceEvidence: evidence
  } : s);
  const partial = auditInstrumentUniverseCoverage({ segments: partialSegments }, master, root);
  assert.equal(partial.valid, true, partial.errors.join("; "));
  assert.equal(partial.segments.find(x => x.segment === "main").coveragePct, null,
    "a partial expected subset must never be reported as full-segment coverage");
  assert.equal(partial.segments.find(x => x.segment === "main").reviewedSubsetAdmissionPct, 50);
  assert.equal(partial.segments.find(x => x.segment === "main").coverageMeaning,
    "admission_rate_within_reviewed_partial_subset_not_full_segment_coverage");
  assert.equal(partial.equityCoverage.status, "unknown",
    "aggregate equity coverage stays unknown while SME and OTC universes are unestablished");
  assert.deepEqual(partial.segments.find(x => x.segment === "main").missingInstrumentIds, ["EQ-MAIN-2"]);
  assert.equal(partial.debtCoverage.admittedSegmentRecordCount, 1);
  assert.equal(partial.equityCoverage.segments.some(x => x.segment === "debt"), false);

  const completeMaster = { records: [
    ...master.records,
    { ...master.records[0], instrumentId: "EQ-SME-1", isin: isin("AA"), marketSegment: "sme", aliases: [] },
    { ...master.records[0], instrumentId: "EQ-OTC-1", isin: isin("AB"), marketSegment: "otc", aliases: [] }
  ] };
  const completeSegments = partialSegments.map(s => {
    if (s.id === "main") return { ...s, status: "verified_complete", expectedInstrumentIds: ["EQ-MAIN-1"] };
    if (s.id === "sme") return { ...s, status: "verified_complete", expectedInstrumentIds: ["EQ-SME-1"], sourceEvidence: evidence };
    if (s.id === "otc") return { ...s, status: "verified_complete", expectedInstrumentIds: ["EQ-OTC-1"], sourceEvidence: evidence };
    return s;
  });
  const masterWithUnexpected = { records: [...completeMaster.records, { ...master.records[0], instrumentId: "EQ-MAIN-UNEXPECTED", isin: mainIsin, aliases: [] }] };
  const completeClean = auditInstrumentUniverseCoverage({ segments: completeSegments }, completeMaster, root);
  assert.equal(completeClean.valid, true, completeClean.errors.join("; "));
  assert.equal(completeClean.equityCoverage.status, "complete");
  assert.equal(completeClean.segments.find(x => x.segment === "main").coveragePct, 100);
  assert.equal(completeClean.segments.find(x => x.segment === "main").reviewedSubsetAdmissionPct, null);

  const complete = auditInstrumentUniverseCoverage({ segments: completeSegments }, masterWithUnexpected, root);
  assert.equal(complete.valid, false);
  assert.ok(complete.errors.some(x => x.includes("outside the declared complete expected universe")));

  const duplicateSegments = partialSegments.map(s => s.id === "main" ? {
    ...s, expectedInstrumentIds: ["EQ-MAIN-1", "EQ-MAIN-1"]
  } : s);
  const duplicate = auditInstrumentUniverseCoverage({ segments: duplicateSegments }, master, root);
  assert.equal(duplicate.valid, false);
  assert.ok(duplicate.errors.some(x => x.includes("duplicate expected instrument ID")));

  const tamperedSegments = partialSegments.map(s => s.id === "main" ? {
    ...s, sourceEvidence: [{ ...evidence[0], sha256: "0".repeat(64) }]
  } : s);
  const tampered = auditInstrumentUniverseCoverage({ segments: tamperedSegments }, master, root);
  assert.equal(tampered.valid, false);
  assert.ok(tampered.errors.some(x => x.includes("SHA-256 mismatch")));

  const wrongFamilyMaster = { records: [{ ...master.records[0], instrumentId: "EQUITY-MISCLASSIFIED-AS-DEBT", isin: mainIsin, marketSegment: "debt", aliases: [] }] };
  const wrongFamilySegments = partialSegments.map(s => s.id === "debt" ? {
    ...s, status: "partial_verified", expectedInstrumentIds: ["EQUITY-MISCLASSIFIED-AS-DEBT"], sourceEvidence: evidence
  } : s);
  const wrongFamily = auditInstrumentUniverseCoverage({ segments: wrongFamilySegments }, wrongFamilyMaster, root);
  assert.equal(wrongFamily.valid, false);
  assert.ok(wrongFamily.errors.some(x => x.includes("incompatible asset family")));

  console.log("Segmented expected-universe coverage audit tests passed.");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
