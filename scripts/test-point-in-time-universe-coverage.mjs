import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluatePointInTimeUniverseCoverage } from "./point-in-time-universe-coverage.mjs";

const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const root = mkdtempSync(join(tmpdir(), "egx-universe-coverage-"));
const outside = mkdtempSync(join(tmpdir(), "egx-universe-outside-"));
try {
  mkdirSync(join(root, "evidence"));
  const permissionBytes = Buffer.from("synthetic permission evidence; not a real approval");
  writeFileSync(join(root, "evidence", "permission.txt"), permissionBytes);
  const permissionHash = hash(permissionBytes);
  const universeBytes = Buffer.from("synthetic official EGX listed-equity universe capture");
  writeFileSync(join(root, "evidence", "universe.txt"), universeBytes);
  const universeHash = hash(universeBytes);
  const ids = ["EGS000000008", "EGS000000016", "EGS000000024"];
  const record = (recordId, sourceId) => ({
    recordId, sourceId, sessionDate: "2026-12-30",
    retrievedAt: "2026-12-30T15:00:00Z", recordedAt: "2026-12-30T15:01:00Z",
    rawSha256: "a".repeat(64), normalizedSha256: "b".repeat(64)
  });
  const archive = (sourceId, instrumentIds, noBarIds = []) => ({
    status: "archive_verified", rejected: [], records: [record(sourceId + "-record", sourceId)],
    batches: [{
      archiveRecordId: sourceId + "-record",
      batch: {
        sourceId, sessionDate: "2026-12-30", retrievedAt: "2026-12-30T15:00:00Z",
        instruments: instrumentIds.map(instrumentId => ({
          instrumentId,
          bars: noBarIds.includes(instrumentId) ? [] : [{
            date: "2026-12-30", open: 10, high: 11, low: 9, close: 10.5, volume: 100
          }]
        }))
      }
    }]
  });
  const permissionRegistry = {
    schemaVersion: "1.0.0", defaultDecision: "denied",
    uses: ["collect", "store", "process", "display", "redistribute"],
    sources: [{
      id: "egx_official", name: "Synthetic official exchange universe", class: "official_primary",
      uses: { collect: "approved", store: "approved", process: "approved", display: "denied", redistribute: "denied" },
      approval: {
        reviewer: "synthetic test", scope: "synthetic fixtures only",
        reviewedAt: "2026-12-01", evidenceUrl: "https://example.test/permission",
        evidenceDocumentPath: "evidence/permission.txt", evidenceSha256: permissionHash,
        uses: ["collect", "store", "process"]
      }
    }]
  };
  const expectedUniverse = {
    schemaVersion: "1.0.0", snapshotId: "synthetic-egx-universe-2026-12-30",
    sourceId: "egx_official", universeKind: "listed_equity",
    sessionDate: "2026-12-30", knowledgeAt: "2026-12-30T15:00:00Z",
    instrumentIds: ids,
    evidence: {
      sourceUrl: "https://www.egx.com.eg/en/ListedCompanies.aspx",
      documentPath: "evidence/universe.txt", sha256: universeHash, byteLength: universeBytes.length,
      capturedAt: "2026-12-30T15:00:00Z", reviewedAt: "2026-12-30T16:00:00Z",
      reviewedBy: "synthetic independent reviewer"
    }
  };
  const input = {
    subjectArchiveRead: archive("subject-provider", ids.slice(0, 2)),
    expectedUniverse, permissionRegistry,
    sessionDate: "2026-12-30", decisionAt: "2026-12-31T10:00:00Z",
    repositoryRoot: root
  };

  const result = evaluatePointInTimeUniverseCoverage(input);
  assert.equal(result.status, "coverage_diagnostics_available");
  assert.equal(result.expectedUniverse.count, 3);
  assert.equal(result.sourceCoverage[0].expectedCount, 3);
  assert.equal(result.sourceCoverage[0].reportedCount, 2);
  assert.equal(result.sourceCoverage[0].observedCount, 2);
  assert.equal(result.sourceCoverage[0].noBarCount, 0);
  assert.equal(result.sourceCoverage[0].matchedCount, 2);
  assert.equal(result.sourceCoverage[0].missingCount, 1);
  assert.equal(result.sourceCoverage[0].coverageRatio, 0.66666667);
  assert.equal(result.coverageScoreProduced, false);
  assert.equal(result.selectorEligible, false);

  const complete = evaluatePointInTimeUniverseCoverage({
    ...input, subjectArchiveRead: archive("subject-provider", ids)
  });
  assert.equal(complete.sourceCoverage[0].status, "complete_exact_universe_match");
  assert.equal(complete.sourceCoverage[0].coverageRatio, 1);

  const listedWithoutBar = archive("subject-provider", ids.slice(0, 2), [ids[0]]);
  const noBarResult = evaluatePointInTimeUniverseCoverage({ ...input, subjectArchiveRead: listedWithoutBar });
  assert.equal(noBarResult.sourceCoverage[0].reportedCount, 2);
  assert.equal(noBarResult.sourceCoverage[0].observedCount, 1);
  assert.equal(noBarResult.sourceCoverage[0].noBarCount, 1);
  assert.equal(noBarResult.sourceCoverage[0].missingCount, 2);
  assert.ok(noBarResult.sourceCoverage[0].noBarInstrumentIds.includes(ids[0]));

  const unexpected = evaluatePointInTimeUniverseCoverage({
    ...input, subjectArchiveRead: archive("subject-provider", [ids[0], ids[1], "EGS000000040"])
  });
  assert.equal(unexpected.sourceCoverage[0].unexpectedCount, 1);
  assert.equal(unexpected.sourceCoverage[0].status, "incomplete_or_unexpected_membership");

  const blockedRegistry = {
    ...permissionRegistry,
    sources: [{ ...permissionRegistry.sources[0], uses: {
      collect: "denied", store: "approved", process: "approved", display: "denied", redistribute: "denied"
    }, approval: { ...permissionRegistry.sources[0].approval, uses: ["store", "process"] } }]
  };
  const blocked = evaluatePointInTimeUniverseCoverage({ ...input, permissionRegistry: blockedRegistry });
  assert.equal(blocked.status, "blocked_expected_universe_permissions");

  const tamperedPermission = {
    ...permissionRegistry,
    sources: [{ ...permissionRegistry.sources[0], approval: {
      ...permissionRegistry.sources[0].approval, evidenceSha256: "0".repeat(64)
    } }]
  };
  assert.equal(evaluatePointInTimeUniverseCoverage({ ...input, permissionRegistry: tamperedPermission }).status,
    "blocked_expected_universe_permission_evidence");

  assert.throws(() => evaluatePointInTimeUniverseCoverage({
    ...input, subjectArchiveRead: { ...input.subjectArchiveRead, status: "partial_archive_verified" }
  }), /subject_archive_not_fully_verified/);
  assert.throws(() => evaluatePointInTimeUniverseCoverage({
    ...input, expectedUniverse: { ...expectedUniverse, knowledgeAt: "2026-12-31T11:00:00Z" }
  }), /authoritative_point_in_time_listed_equity_universe_required/);
  assert.throws(() => evaluatePointInTimeUniverseCoverage({
    ...input, expectedUniverse: { ...expectedUniverse, sessionDate: "2026-12-29" }
  }), /authoritative_point_in_time_listed_equity_universe_required/);
  assert.throws(() => evaluatePointInTimeUniverseCoverage({
    ...input, expectedUniverse: { ...expectedUniverse, knowledgeAt: "2026-02-31T15:00:00Z" }
  }), /authoritative_point_in_time_listed_equity_universe_required/);
  assert.throws(() => evaluatePointInTimeUniverseCoverage({
    ...input, expectedUniverse: { ...expectedUniverse, instrumentIds: ["NOT-AN-ISIN"] }
  }), /expected_universe_requires_unique_checksum_valid_egyptian_isins/);
  assert.throws(() => evaluatePointInTimeUniverseCoverage({
    ...input, subjectArchiveRead: archive("subject-provider", [ids[0], ids[0]])
  }), /subject_snapshot_requires_unique_checksum_valid_egyptian_isins/);

  writeFileSync(join(outside, "escape.txt"), "outside evidence");
  symlinkSync(join(outside, "escape.txt"), join(root, "evidence", "escape.txt"));
  assert.throws(() => evaluatePointInTimeUniverseCoverage({
    ...input, expectedUniverse: { ...expectedUniverse, evidence: {
      ...expectedUniverse.evidence, documentPath: "evidence/escape.txt",
      sha256: hash(Buffer.from("outside evidence")), byteLength: Buffer.byteLength("outside evidence")
    } }
  }), /expected_universe_evidence_symlink_blocked/);

  console.log("Point-in-time universe coverage tests PASS: official source rights and retained evidence, exact session, decision-time cutoff, canonical ISINs, missing/unexpected membership, valid OHLCV bars and no fabricated scores.");
} finally {
  rmSync(root, { recursive: true, force: true });
  rmSync(outside, { recursive: true, force: true });
}
