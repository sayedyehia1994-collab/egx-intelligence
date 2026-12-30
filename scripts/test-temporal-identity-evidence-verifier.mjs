import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile, symlink } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { verifyTemporalIdentityEvidence, reverifyTemporalIdentityEvidenceReport } from "./verify-temporal-identity-evidence.mjs";

const dir = await mkdtemp(join(tmpdir(), "egx-identity-bytes-"));
try {
  const bytes = Buffer.from("retained official EGX directory fixture");
  const path = join(dir, "egx-directory.bin");
  await writeFile(path, bytes);
  const sha = createHash("sha256").update(bytes).digest("hex");
  const sourceUrl = "https://beta.egx.com.eg/en/listed/stocks";
  const record = {
    record_id: "ABUK-v1", reuters_code: "ABUK.CA", isin: "EGS38191C010", canonical_instrument_id: "EGS38191C010",
    valid_from: "2000-01-01", valid_to_exclusive: null,
    known_from: "2026-12-28T09:00:00+02:00", known_to_exclusive: null,
    evidence: { source_url: sourceUrl, captured_at: "2026-12-28T09:00:00+02:00", capture_sha256: sha }
  };
  const ledger = { schema_version: "1.0.0", records: [record] };
  const captures = { "ABUK-v1": { path: "egx-directory.bin", source_url: sourceUrl } };
  const good = await verifyTemporalIdentityEvidence({ ledger, captures, verifiedAt: "2026-12-29T09:00:00+02:00", repositoryRoot: dir });
  assert.equal(good.verified, true);
  assert.equal(good.verified_count, 1);
  const freshRecheck = await reverifyTemporalIdentityEvidenceReport({ ledger, verification: good, repositoryRoot: dir });
  assert.equal(freshRecheck.verified, true, "Downstream admission must freshly re-read and hash the retained evidence.");

  const forgedEarlyReport = structuredClone(good);
  forgedEarlyReport.verified_at = "2026-12-27T09:00:00+02:00";
  forgedEarlyReport.records[0].verified_at = forgedEarlyReport.verified_at;
  const earlyRecheck = await reverifyTemporalIdentityEvidenceReport({ ledger, verification: forgedEarlyReport, repositoryRoot: dir });
  assert.equal(earlyRecheck.verified, false, "A re-verification report dated before source capture must never be admitted.");
  assert.ok(earlyRecheck.report_errors.includes("verification_report_precedes_source_capture"));
  assert.ok(earlyRecheck.records[0].errors.includes("verification_precedes_source_capture"));

  const mismatchedRecordTimestamp = structuredClone(good);
  mismatchedRecordTimestamp.records[0].verified_at = "2026-12-28T08:59:59+02:00";
  const mismatchedTimestampRecheck = await reverifyTemporalIdentityEvidenceReport({ ledger, verification: mismatchedRecordTimestamp, repositoryRoot: dir });
  assert.equal(mismatchedTimestampRecheck.verified, false);
  assert.ok(mismatchedTimestampRecheck.records[0].errors.includes("verification_record_timestamp_mismatch"));

  const duplicateReportRecord = structuredClone(good);
  duplicateReportRecord.records.push(structuredClone(duplicateReportRecord.records[0]));
  duplicateReportRecord.record_count += 1;
  duplicateReportRecord.verified_count += 1;
  const duplicateRecheck = await reverifyTemporalIdentityEvidenceReport({ ledger, verification: duplicateReportRecord, repositoryRoot: dir });
  assert.equal(duplicateRecheck.verified, false, "Duplicate report rows must not be silently ignored.");
  assert.ok(duplicateRecheck.report_errors.includes("verification_record_count_mismatch"));
  assert.ok(duplicateRecheck.report_errors.includes("duplicate_verification_record_id"));

  const extraReportRecord = structuredClone(good);
  extraReportRecord.records.push({ ...structuredClone(extraReportRecord.records[0]), record_id: "UNEXPECTED-v1" });
  extraReportRecord.record_count += 1;
  extraReportRecord.verified_count += 1;
  const extraRecheck = await reverifyTemporalIdentityEvidenceReport({ ledger, verification: extraReportRecord, repositoryRoot: dir });
  assert.equal(extraRecheck.verified, false);
  assert.ok(extraRecheck.report_errors.includes("unexpected_verification_record_id"));
  await writeFile(path, Buffer.from("tampered after initial verification"));
  const tamperedRecheck = await reverifyTemporalIdentityEvidenceReport({ ledger, verification: good, repositoryRoot: dir });
  assert.equal(tamperedRecheck.verified, false, "A previously verified report must not survive later retained-byte tampering.");
  assert.ok(tamperedRecheck.records[0].errors.includes("current_retained_bytes_sha256_mismatch"));
  await writeFile(path, bytes);
  for (const invalidTimestamp of ["2026-12-29T25:00:00+02:00", "2026-12-29T09:00:60+02:00", "2026-12-29T09:00:00+14:01", "2026-12-29T09:00:00+02:99", "0000-12-29T09:00:00Z"]) {
    await assert.rejects(
      () => verifyTemporalIdentityEvidence({ ledger, captures, verifiedAt: invalidTimestamp, repositoryRoot: dir }),
      /verifiedAt must be a timezone-aware ISO timestamp/
    );
  }
  const yearOneLedger = { ...ledger, records: [{ ...record, valid_from: "0001-01-01" }] };
  const yearOneValid = await verifyTemporalIdentityEvidence({ ledger: yearOneLedger, captures, verifiedAt: "2026-12-29T09:00:00+02:00", repositoryRoot: dir });
  assert.equal(yearOneValid.verified, true, "Gregorian year 0001 must remain valid across verifier and ledger.");
  assert.equal(good.records[0].source_document_path, "egx-directory.bin");
  await assert.rejects(
    () => verifyTemporalIdentityEvidence({ ledger, captures, verifiedAt: "2026-02-30T09:00:00+02:00", repositoryRoot: dir }),
    /verifiedAt must be a timezone-aware ISO timestamp/
  );

  const beforeCapture = await verifyTemporalIdentityEvidence({ ledger, captures, verifiedAt: "2026-12-27T09:00:00+02:00", repositoryRoot: dir });
  assert.equal(beforeCapture.verified, false);
  assert.ok(beforeCapture.records[0].errors.includes("verification_precedes_source_capture"));

  const wrongHashLedger = { ...ledger, records: [{ ...record, evidence: { ...record.evidence, capture_sha256: "f".repeat(64) } }] };
  const bad = await verifyTemporalIdentityEvidence({ ledger: wrongHashLedger, captures, verifiedAt: "2026-12-29T09:00:00+02:00", repositoryRoot: dir });
  assert.equal(bad.verified, false);
  assert.ok(bad.records[0].errors.includes("retained_original_bytes_sha256_mismatch"));
  const wrongUrl = await verifyTemporalIdentityEvidence({ ledger, captures: { "ABUK-v1": { path: "egx-directory.bin", source_url: "https://example.com/file" } }, verifiedAt: "2026-12-29T09:00:00+02:00", repositoryRoot: dir });
  assert.equal(wrongUrl.verified, false);
  assert.ok(wrongUrl.records[0].errors.includes("capture_source_url_does_not_match_ledger"));
  const missing = await verifyTemporalIdentityEvidence({ ledger, captures: {}, verifiedAt: "2026-12-29T09:00:00+02:00", repositoryRoot: dir });
  assert.equal(missing.verified, false);
  assert.ok(missing.records[0].errors.includes("retained_original_bytes_path_missing"));

  const outside = dir + "-outside.bin";
  await writeFile(outside, bytes);
  await symlink(outside, join(dir, "escape.bin"));
  const escaped = await verifyTemporalIdentityEvidence({
    ledger, captures: { "ABUK-v1": { path: "escape.bin", source_url: sourceUrl } },
    verifiedAt: "2026-12-29T09:00:00+02:00", repositoryRoot: dir
  });
  assert.equal(escaped.verified, false);
  assert.ok(escaped.records[0].errors.some(error => error.includes("escapes repository root")));
  const traversal = await verifyTemporalIdentityEvidence({
    ledger, captures: { "ABUK-v1": { path: "../outside.bin", source_url: sourceUrl } },
    verifiedAt: "2026-12-29T09:00:00+02:00", repositoryRoot: dir
  });
  assert.equal(traversal.verified, false);
  assert.ok(traversal.records[0].errors.some(error => error.includes("unsafe path segments")));
  await rm(outside, { force: true });
} finally {
  await rm(dir, { recursive: true, force: true });
}
const verifierPath = fileURLToPath(new URL("./verify-temporal-identity-evidence.mjs", import.meta.url));
const cliDir = await mkdtemp(join(tmpdir(), "identity verifier cli "));
const cliAlias = join(cliDir, "verifier alias.mjs");
await symlink(verifierPath, cliAlias);
let cliExit = 0;
try { execFileSync(process.execPath, [cliAlias], { stdio: "pipe" }); }
catch (error) { cliExit = error.status; }
assert.equal(cliExit, 1, "missing verifier arguments must fail rather than silently succeeding through a symlink alias");
await rm(cliDir, { recursive: true, force: true });

console.log("Temporal identity retained-byte verifier tests passed: actual bytes, SHA-256, source URL and missing-capture fail-closed behavior.");
