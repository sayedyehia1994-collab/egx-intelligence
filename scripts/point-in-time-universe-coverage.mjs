import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { decide, validateRegistry } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistrySync } from "./audit-source-permission-evidence.mjs";
import { isValidEgyptianIsin } from "./reconcile-ticker-identities.mjs";

const HASH = /^[a-f0-9]{64}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const OFFICIAL_EGX_HOSTS = new Set(["egx.com.eg", "www.egx.com.eg", "beta.egx.com.eg"]);

function validDate(value) {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day >= 1 && day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}
function validTime(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match || !validDate(match[1])) return false;
  const [, , hour, minute, second, zone, offsetHour = "0", offsetMinute = "0"] = match;
  if (+hour > 23 || +minute > 59 || +second > 59) return false;
  if (zone !== "Z" && (+offsetHour > 14 || +offsetMinute > 59 ||
      (+offsetHour === 14 && +offsetMinute !== 0))) return false;
  return Number.isFinite(Date.parse(value));
}
function inside(root, target) {
  const rel = relative(root, target);
  return Boolean(rel) && rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel);
}

function verifyRetainedUniverseEvidence(expectedUniverse, { repositoryRoot, sessionDate, decisionAt, sourceId }) {
  if (!expectedUniverse || expectedUniverse.schemaVersion !== "1.0.0" ||
      typeof expectedUniverse.snapshotId !== "string" || !expectedUniverse.snapshotId.trim() ||
      expectedUniverse.sourceId !== sourceId || expectedUniverse.universeKind !== "listed_equity" ||
      expectedUniverse.sessionDate !== sessionDate || !validTime(expectedUniverse.knowledgeAt) ||
      Date.parse(expectedUniverse.knowledgeAt) > Date.parse(decisionAt) ||
      !Array.isArray(expectedUniverse.instrumentIds) || !expectedUniverse.instrumentIds.length) {
    throw new Error("authoritative_point_in_time_listed_equity_universe_required");
  }
  const ids = expectedUniverse.instrumentIds;
  if (ids.some(id => !isValidEgyptianIsin(id)) || new Set(ids).size !== ids.length) {
    throw new Error("expected_universe_requires_unique_checksum_valid_egyptian_isins");
  }
  const evidence = expectedUniverse.evidence;
  if (!evidence || typeof evidence !== "object" ||
      typeof evidence.sourceUrl !== "string" ||
      typeof evidence.documentPath !== "string" || !evidence.documentPath.trim() ||
      isAbsolute(evidence.documentPath) || evidence.documentPath.includes("\\") ||
      evidence.documentPath.split("/").some(part => !part || part === "." || part === "..") ||
      !HASH.test(evidence.sha256 || "") || !Number.isSafeInteger(evidence.byteLength) || evidence.byteLength <= 0 ||
      !validTime(evidence.capturedAt) || !validTime(evidence.reviewedAt) ||
      typeof evidence.reviewedBy !== "string" || !evidence.reviewedBy.trim() ||
      Date.parse(evidence.capturedAt) > Date.parse(expectedUniverse.knowledgeAt) ||
      Date.parse(evidence.reviewedAt) > Date.parse(decisionAt)) {
    throw new Error("expected_universe_retained_evidence_metadata_invalid");
  }
  let sourceUrl;
  try { sourceUrl = new URL(evidence.sourceUrl); } catch {
    throw new Error("expected_universe_source_url_invalid");
  }
  if (sourceUrl.protocol !== "https:" || !OFFICIAL_EGX_HOSTS.has(sourceUrl.hostname) ||
      sourceUrl.username || sourceUrl.password) {
    throw new Error("expected_universe_source_url_must_be_official_egx_https");
  }

  const root = realpathSync(repositoryRoot);
  let current = root;
  const parts = evidence.documentPath.split("/");
  for (let index = 0; index < parts.length; index++) {
    current = resolve(current, parts[index]);
    const stat = lstatSync(current);
    if (stat.isSymbolicLink()) throw new Error("expected_universe_evidence_symlink_blocked");
    if (index < parts.length - 1 && !stat.isDirectory()) throw new Error("expected_universe_evidence_parent_not_directory");
    if (index === parts.length - 1 && !stat.isFile()) throw new Error("expected_universe_evidence_not_regular_file");
  }
  const canonical = realpathSync(current);
  if (!inside(root, canonical)) throw new Error("expected_universe_evidence_path_escape");
  const bytes = readFileSync(canonical);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (bytes.length !== evidence.byteLength || sha256 !== evidence.sha256.toLowerCase()) {
    throw new Error("expected_universe_evidence_byte_integrity_mismatch");
  }
  return { sha256, byteLength: bytes.length, evidencePath: evidence.documentPath };
}

function verifiedMarketArchive(read, label) {
  if (!read || read.status !== "archive_verified" || !Array.isArray(read.records) ||
      !Array.isArray(read.batches) || !Array.isArray(read.rejected) || read.rejected.length) {
    throw new Error(label + "_archive_not_fully_verified");
  }
  const records = new Map();
  for (const record of read.records) {
    if (!record || typeof record.recordId !== "string" || !record.recordId ||
        records.has(record.recordId) || typeof record.sourceId !== "string" ||
        !validDate(record.sessionDate) || !validTime(record.retrievedAt) ||
        !validTime(record.recordedAt) || !HASH.test(record.rawSha256 || "") ||
        !HASH.test(record.normalizedSha256 || "")) {
      throw new Error(label + "_archive_record_evidence_invalid");
    }
    records.set(record.recordId, record);
  }
  if (!records.size || records.size !== read.batches.length) {
    throw new Error(label + "_archive_record_batch_count_mismatch");
  }
  const seen = new Set();
  for (const entry of read.batches) {
    const record = records.get(entry?.archiveRecordId);
    const batch = entry?.batch;
    if (!record || seen.has(entry.archiveRecordId) || !batch ||
        batch.sourceId !== record.sourceId || batch.sessionDate !== record.sessionDate ||
        batch.retrievedAt !== record.retrievedAt || !Array.isArray(batch.instruments)) {
      throw new Error(label + "_archive_batch_record_binding_invalid");
    }
    seen.add(entry.archiveRecordId);
  }
  if (seen.size !== records.size) throw new Error(label + "_archive_record_batch_count_mismatch");
  return records;
}

/**
 * Compare provider daily-bar presence against a separate, byte-verified,
 * point-in-time official EGX listed-equity universe snapshot.
 */
export function evaluatePointInTimeUniverseCoverage({
  subjectArchiveRead, expectedUniverse, permissionRegistry,
  expectedUniverseSourceId = "egx_official", sessionDate, decisionAt,
  repositoryRoot = process.cwd()
} = {}) {
  validateRegistry(permissionRegistry);
  if (!validDate(sessionDate) || !validTime(decisionAt)) {
    throw new TypeError("valid sessionDate and timezone-aware decisionAt are required");
  }
  if (typeof expectedUniverseSourceId !== "string" || !expectedUniverseSourceId.trim()) {
    throw new TypeError("expectedUniverseSourceId is required");
  }
  const universeSource = permissionRegistry.sources.find(source => source.id === expectedUniverseSourceId);
  if (!universeSource || universeSource.class !== "official_primary") {
    return {
      schemaVersion: "1.0.0", status: "blocked_expected_universe_source_not_authoritative",
      sessionDate, expectedUniverseSourceId, sourceCoverage: [],
      blockers: ["expected_universe_must_be_registered_as_official_primary"],
      coverageScoreProduced: false, selectorEligible: false
    };
  }
  const permissionEvidence = verifyApprovalEvidenceRegistrySync(permissionRegistry, { repositoryRoot });
  if (!permissionEvidence.ok) {
    return {
      schemaVersion: "1.0.0", status: "blocked_expected_universe_permission_evidence",
      sessionDate, expectedUniverseSourceId, sourceCoverage: [],
      blockers: permissionEvidence.errors, coverageScoreProduced: false, selectorEligible: false
    };
  }
  const permissionChecks = ["collect", "store", "process"].map(use => decide(permissionRegistry, expectedUniverseSourceId, use));
  const denied = permissionChecks.filter(check => !check.allowed);
  if (denied.length) {
    return {
      schemaVersion: "1.0.0", status: "blocked_expected_universe_permissions",
      sessionDate, expectedUniverseSourceId, sourceCoverage: [],
      blockers: denied.map(check => ({ use: check.use, code: check.code, reason: check.reason })),
      coverageScoreProduced: false, selectorEligible: false
    };
  }

  const expectedEvidence = verifyRetainedUniverseEvidence(expectedUniverse, {
    repositoryRoot, sessionDate, decisionAt, sourceId: expectedUniverseSourceId
  });
  const expectedIds = expectedUniverse.instrumentIds;
  const subjectRecords = verifiedMarketArchive(subjectArchiveRead, "subject");
  const observedEntries = subjectArchiveRead.batches.filter(entry =>
    entry.batch.sessionDate === sessionDate && entry.batch.sourceId !== expectedUniverseSourceId
  );
  const sourceIds = [...new Set(observedEntries.map(entry => entry.batch.sourceId))].sort();
  const expectedSet = new Set(expectedIds);
  const sourceCoverage = sourceIds.map(sourceId => {
    const entries = observedEntries.filter(entry => entry.batch.sourceId === sourceId);
    if (entries.length !== 1) throw new Error("subject_source_must_have_one_terminal_record_for_session:" + sourceId);
    const entry = entries[0];
    const record = subjectRecords.get(entry.archiveRecordId);
    if (!record || Date.parse(record.retrievedAt) > Date.parse(decisionAt) ||
        Date.parse(record.recordedAt) > Date.parse(decisionAt)) {
      throw new Error("subject_snapshot_not_known_by_decision_time:" + sourceId);
    }
    const reportedIds = entry.batch.instruments.map(item => item?.instrumentId);
    if (reportedIds.some(id => !isValidEgyptianIsin(id)) || new Set(reportedIds).size !== reportedIds.length) {
      throw new Error("subject_snapshot_requires_unique_checksum_valid_egyptian_isins:" + sourceId);
    }
    const observedIds = [];
    const noBarIds = [];
    for (const instrument of entry.batch.instruments) {
      if (!Array.isArray(instrument.bars)) throw new Error("subject_instrument_bars_must_be_an_array:" + sourceId);
      if (instrument.bars.length === 0) {
        noBarIds.push(instrument.instrumentId);
        continue;
      }
      if (instrument.bars.length !== 1) throw new Error("subject_instrument_must_have_one_daily_bar_per_session:" + sourceId);
      const bar = instrument.bars[0];
      if (!bar || bar.date !== sessionDate ||
          !["open", "high", "low", "close", "volume"].every(field => Number.isFinite(bar[field])) ||
          [bar.open, bar.high, bar.low, bar.close].some(value => value <= 0) ||
          bar.volume < 0 || bar.high < Math.max(bar.open, bar.close, bar.low) ||
          bar.low > Math.min(bar.open, bar.close, bar.high)) {
        throw new Error("subject_daily_bar_invalid_or_wrong_session:" + sourceId);
      }
      observedIds.push(instrument.instrumentId);
    }
    const observedSet = new Set(observedIds);
    const matched = expectedIds.filter(id => observedSet.has(id));
    const missing = expectedIds.filter(id => !observedSet.has(id));
    const unexpected = reportedIds.filter(id => !expectedSet.has(id));
    return {
      sourceId, archiveRecordId: record.recordId,
      expectedUniverseSnapshotId: expectedUniverse.snapshotId,
      expectedCount: expectedIds.length, reportedCount: reportedIds.length,
      observedCount: observedIds.length, noBarCount: noBarIds.length,
      matchedCount: matched.length, missingCount: missing.length, unexpectedCount: unexpected.length,
      coverageRatio: Number((matched.length / expectedIds.length).toFixed(8)),
      status: missing.length === 0 && unexpected.length === 0 ? "complete_exact_universe_match" : "incomplete_or_unexpected_membership",
      missingInstrumentIds: missing, noBarInstrumentIds: noBarIds,
      unexpectedInstrumentIds: unexpected
    };
  });
  return {
    schemaVersion: "1.0.0",
    status: sourceCoverage.length ? "coverage_diagnostics_available" : "unknown_no_same_session_subject_sources",
    sessionDate, decisionAt, expectedUniverseSourceId,
    expectedUniverse: {
      snapshotId: expectedUniverse.snapshotId, sourceId: expectedUniverseSourceId,
      sessionDate, knowledgeAt: expectedUniverse.knowledgeAt,
      evidence: {
        sourceUrl: expectedUniverse.evidence.sourceUrl,
        documentPath: expectedEvidence.evidencePath,
        sha256: expectedEvidence.sha256,
        byteLength: expectedEvidence.byteLength,
        reviewedAt: expectedUniverse.evidence.reviewedAt,
        reviewedBy: expectedUniverse.evidence.reviewedBy
      },
      count: expectedIds.length, universeKind: "listed_equity"
    },
    sourceCoverage,
    coverageScoreProduced: false,
    selectorEligible: false,
    interpretation: "Coverage ratios are descriptive price-bar counts against a separately retained, byte-verified official point-in-time universe. They are not quality scores, do not certify price accuracy, and do not promote a provider."
  };
}
