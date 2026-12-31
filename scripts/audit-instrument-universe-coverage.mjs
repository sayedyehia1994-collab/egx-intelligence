import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { validateInstrumentMaster } from "./validate-instrument-master.mjs";

const SEGMENTS = new Map([
  ["main", new Set(["equity"])],
  ["sme", new Set(["equity"])],
  ["otc", new Set(["equity"])],
  ["debt", new Set(["treasury_bill", "government_bond", "sukuk", "corporate_bond", "securitization_tranche"])],
  ["funds", new Set(["fund_etf"])]
]);
const STATUSES = new Set(["not_established", "partial_verified", "verified_complete"]);
const ID = /^[A-Z0-9][A-Z0-9._:-]{1,63}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
function isRealDate(value) {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function verifyEvidence(list, rootDir, errors, segmentId) {
  if (!Array.isArray(list) || list.length === 0) {
    errors.push(segmentId + ": verified universe requires retained sourceEvidence");
    return;
  }
  for (const evidence of list) {
    const fail = message => errors.push(segmentId + ": " + message);
    if (typeof evidence.sourceUrl !== "string" || !evidence.sourceUrl.startsWith("https://")) fail("sourceUrl must use HTTPS");
    if (typeof evidence.documentTitle !== "string" || !evidence.documentTitle.trim()) fail("documentTitle is required");
    if (typeof evidence.publishedAt !== "string" || !isRealDate(evidence.publishedAt)) fail("publishedAt must be YYYY-MM-DD");
    if (typeof evidence.capturedAt !== "string" || !TIMESTAMP.test(evidence.capturedAt) || !Number.isFinite(Date.parse(evidence.capturedAt))) fail("capturedAt must be timezone-aware");
    if (typeof evidence.reviewedAt !== "string" || !TIMESTAMP.test(evidence.reviewedAt) || !Number.isFinite(Date.parse(evidence.reviewedAt)) || Date.parse(evidence.reviewedAt) < Date.parse(evidence.capturedAt)) fail("reviewedAt must be timezone-aware and not precede capture");
    if (typeof evidence.reviewedBy !== "string" || !evidence.reviewedBy.trim()) fail("reviewedBy is required");
    if (!/^[a-f0-9]{64}$/i.test(evidence.sha256 || "")) fail("sha256 must be a 64-character digest");
    if (!Number.isInteger(evidence.byteLength) || evidence.byteLength <= 0) fail("byteLength must be positive");
    if (typeof evidence.retainedPath !== "string" || !evidence.retainedPath || path.isAbsolute(evidence.retainedPath) || evidence.retainedPath.split(/[\\\\/]/).includes("..")) {
      fail("retainedPath must be a safe repository-relative path");
      continue;
    }
    let real;
    try { real = fs.realpathSync(path.resolve(rootDir, evidence.retainedPath)); }
    catch { fail("retained source evidence file is missing"); continue; }
    const root = fs.realpathSync(rootDir);
    if (real !== root && !real.startsWith(root + path.sep)) { fail("retained evidence resolves outside repository root"); continue; }
    const bytes = fs.readFileSync(real);
    const digest = crypto.createHash("sha256").update(bytes).digest("hex");
    if (bytes.length !== evidence.byteLength || digest !== evidence.sha256.toLowerCase()) fail("retained evidence byte length or SHA-256 mismatch");
  }
}

export function auditInstrumentUniverseCoverage(manifest, master, rootDir = process.cwd()) {
  const errors = [];
  if (!manifest || !Array.isArray(manifest.segments)) return { valid: false, errors: ["segments must be an array"], segments: [] };
  if (!Array.isArray(master?.records)) return { valid: false, errors: ["instrument master records must be an array"], segments: [] };
  const masterValidation = validateInstrumentMaster(master, rootDir);
  if (!masterValidation.valid) errors.push(...masterValidation.errors.map(x => "instrument master: " + x));
  const seenSegments = new Set();
  const masterIds = new Map();
  for (const record of master.records) {
    if (record && typeof record.instrumentId === "string") {
      if (masterIds.has(record.instrumentId)) errors.push("instrument master contains duplicate instrumentId " + record.instrumentId);
      else masterIds.set(record.instrumentId, record);
    }
  }
  const results = [];
  for (const segment of manifest.segments) {
    const id = segment?.id;
    if (!SEGMENTS.has(id)) { errors.push("unknown market segment: " + String(id)); continue; }
    if (seenSegments.has(id)) errors.push("duplicate market segment: " + id);
    seenSegments.add(id);
    if (!STATUSES.has(segment.status)) errors.push(id + ": invalid status");
    const expectedAssetClass = ["main", "sme", "otc"].includes(id) ? "equity" : id === "funds" ? "fund" : id;
    if (segment.assetClass !== expectedAssetClass) errors.push(id + ": assetClass must be " + expectedAssetClass);
    if (!Array.isArray(segment.expectedInstrumentIds)) { errors.push(id + ": expectedInstrumentIds must be an array"); continue; }
    const ids = segment.expectedInstrumentIds;
    const unique = new Set();
    for (const instrumentId of ids) {
      if (typeof instrumentId !== "string" || !ID.test(instrumentId)) errors.push(id + ": expected instrument ID is not canonical");
      if (unique.has(instrumentId)) errors.push(id + ": duplicate expected instrument ID " + instrumentId);
      unique.add(instrumentId);
    }
    if (segment.status === "not_established" && (ids.length !== 0 || (segment.sourceEvidence || []).length !== 0)) errors.push(id + ": not_established must not carry expected IDs or evidence");
    if (segment.status !== "not_established") {
      if (ids.length === 0) errors.push(id + ": verified universe cannot be empty");
      verifyEvidence(segment.sourceEvidence, rootDir, errors, id);
    }
    const allowedFamilies = SEGMENTS.get(id);
    const admitted = master.records.filter(record => record?.marketSegment === id && allowedFamilies.has(record.instrumentFamily));
    const wrongFamily = master.records.filter(record => record?.marketSegment === id && !allowedFamilies.has(record.instrumentFamily));
    if (wrongFamily.length) errors.push(id + ": contains instruments from an incompatible asset family");
    const admittedIds = new Set(admitted.map(record => record.instrumentId));
    const missing = ids.filter(instrumentId => !admittedIds.has(instrumentId));
    const unexpected = segment.status === "verified_complete" ? admitted.filter(record => !unique.has(record.instrumentId)).map(record => record.instrumentId) : [];
    const comparable = segment.status !== "not_established";
    results.push({
      segment: id,
      assetClass: segment.assetClass,
      universeStatus: segment.status,
      expectedCount: comparable ? ids.length : null,
      admittedExpectedCount: comparable ? ids.length - missing.length : null,
      missingInstrumentIds: comparable ? missing : null,
      unexpectedAdmittedInstrumentIds: segment.status === "verified_complete" ? unexpected : null,
      // A partial expected list is only a reviewed subset, never the full-segment denominator.
      coveragePct: segment.status === "verified_complete" && ids.length > 0
        ? Number(((ids.length - missing.length) / ids.length * 100).toFixed(2))
        : null,
      reviewedSubsetAdmissionPct: segment.status === "partial_verified" && ids.length > 0
        ? Number(((ids.length - missing.length) / ids.length * 100).toFixed(2))
        : null,
      admittedSegmentRecordCount: admitted.length,
      coverageMeaning: segment.status === "verified_complete"
        ? "measured_against_verified_complete_universe"
        : segment.status === "partial_verified"
          ? "admission_rate_within_reviewed_partial_subset_not_full_segment_coverage"
          : "unknown_universe_not_zero"
    });
    if (segment.status === "verified_complete" && unexpected.length) errors.push(id + ": admitted master contains records outside the declared complete expected universe");
  }
  for (const id of SEGMENTS.keys()) if (!seenSegments.has(id)) errors.push("missing required segment: " + id);
  const equitySegments = results.filter(x => ["main", "sme", "otc"].includes(x.segment));
  const debt = results.find(x => x.segment === "debt");
  return {
    valid: errors.length === 0,
    errors,
    masterValidation: { valid: masterValidation.valid, instrumentCount: masterValidation.instrumentCount, aliasCount: masterValidation.aliasCount },
    equityCoverage: {
      status: equitySegments.some(x => x.universeStatus === "not_established")
        ? "unknown"
        : equitySegments.every(x => x.universeStatus === "verified_complete")
          ? "complete"
          : "partial",
      segments: equitySegments
    },
    debtCoverage: debt || null,
    segments: results,
    note: "A segment marked not_established has unknown coverage; zero expected IDs never means 100% coverage. Debt and funds are not included in equity totals."
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const manifestPath = process.argv[2] || "data/reference/expected-instrument-universe.json";
  const masterPath = process.argv[3] || "data/reference/instrument-master.json";
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const master = JSON.parse(fs.readFileSync(masterPath, "utf8"));
  const report = auditInstrumentUniverseCoverage(manifest, master);
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (!report.valid) process.exitCode = 1;
}
