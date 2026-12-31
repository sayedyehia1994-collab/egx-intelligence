import { decide, validateRegistry } from "./source-permission-gate.mjs";
import { isValidEgyptianIsin } from "./reconcile-ticker-identities.mjs";

const HASH = /^[a-f0-9]{64}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function validDate(value) {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day >= 1 && day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}
function validTime(value) {
  return typeof value === "string" && TIME.test(value) && Number.isFinite(Date.parse(value));
}
function verifiedArchive(read, label) {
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
  if (!records.size || records.size !== read.batches.length) throw new Error(label + "_archive_record_batch_count_mismatch");
  const seenBatchIds = new Set();
  for (const entry of read.batches) {
    const record = records.get(entry?.archiveRecordId);
    const batch = entry?.batch;
    if (!record || seenBatchIds.has(entry.archiveRecordId) || !batch || batch.sourceId !== record.sourceId ||
        batch.sessionDate !== record.sessionDate || batch.retrievedAt !== record.retrievedAt ||
        !Array.isArray(batch.instruments)) {
      throw new Error(label + "_archive_batch_record_binding_invalid");
    }
    seenBatchIds.add(entry.archiveRecordId);
  }
  if (seenBatchIds.size !== records.size) throw new Error(label + "_archive_record_batch_count_mismatch");
  return records;
}

/**
 * Measure same-session source coverage only against a separately archived,
 * explicitly rights-approved official EGX listed-equity universe snapshot.
 * Observed-provider unions are never used as an expected universe.
 */
export function evaluatePointInTimeUniverseCoverage({
  subjectArchiveRead, expectedUniverseArchiveRead, permissionRegistry,
  expectedUniverseSourceId = "egx_official", sessionDate, decisionAt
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
      coverageScoreProduced: false
    };
  }
  const permissionChecks = ["collect", "store", "process"].map(use => decide(permissionRegistry, expectedUniverseSourceId, use));
  const denied = permissionChecks.filter(check => !check.allowed);
  if (denied.length) {
    return {
      schemaVersion: "1.0.0", status: "blocked_expected_universe_permissions",
      sessionDate, expectedUniverseSourceId, sourceCoverage: [],
      blockers: denied.map(check => ({ use: check.use, code: check.code, reason: check.reason })),
      coverageScoreProduced: false
    };
  }

  const expectedRecords = verifiedArchive(expectedUniverseArchiveRead, "expected_universe");
  const expectedEntries = expectedUniverseArchiveRead.batches.filter(entry =>
    entry.batch.sourceId === expectedUniverseSourceId && entry.batch.sessionDate === sessionDate
  );
  if (expectedEntries.length !== 1 || [...expectedRecords.values()].some(record => record.sourceId !== expectedUniverseSourceId) ||
      expectedUniverseArchiveRead.batches.some(entry => entry.batch.sourceId !== expectedUniverseSourceId)) {
    throw new Error("expected_universe_must_be_one_official_snapshot_for_exact_session");
  }
  const expectedEntry = expectedEntries[0];
  const expectedRecord = expectedRecords.get(expectedEntry.archiveRecordId);
  if (Date.parse(expectedRecord.retrievedAt) > Date.parse(decisionAt) ||
      Date.parse(expectedRecord.recordedAt) > Date.parse(decisionAt)) {
    throw new Error("expected_universe_snapshot_not_known_by_decision_time");
  }
  const expectedBatch = expectedEntry.batch;
  if (expectedBatch.universeKind !== "listed_equity" || !expectedBatch.instruments.length) {
    throw new Error("authoritative_listed_equity_universe_snapshot_required");
  }
  const expectedIds = expectedBatch.instruments.map(item => item?.instrumentId);
  if (expectedIds.some(id => !isValidEgyptianIsin(id)) || new Set(expectedIds).size !== expectedIds.length) {
    throw new Error("expected_universe_requires_unique_checksum_valid_egyptian_isins");
  }

  const subjectRecords = verifiedArchive(subjectArchiveRead, "subject");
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
    const reportedSet = new Set(reportedIds);
    const observedSet = new Set(observedIds);
    const matched = expectedIds.filter(id => observedSet.has(id));
    const missing = expectedIds.filter(id => !observedSet.has(id));
    const unexpected = reportedIds.filter(id => !expectedSet.has(id));
    return {
      sourceId, archiveRecordId: record.recordId,
      expectedUniverseRecordId: expectedRecord.recordId,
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
      archiveRecordId: expectedRecord.recordId,
      sourceId: expectedUniverseSourceId,
      sessionDate,
      knowledgeAt: expectedRecord.recordedAt,
      count: expectedIds.length,
      universeKind: "listed_equity"
    },
    sourceCoverage,
    coverageScoreProduced: false,
    selectorEligible: false,
    interpretation: "Coverage ratios are descriptive counts against the exact archived official universe. They are not quality scores, do not certify price accuracy, and do not promote a provider."
  };
}
