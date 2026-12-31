import { decide, validateRegistry } from "./source-permission-gate.mjs";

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
function finite(value) { return typeof value === "number" && Number.isFinite(value); }
function quantile(sorted, fraction) {
  if (!sorted.length) return null;
  return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)];
}
function distribution(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    count: sorted.length,
    mean: sorted.length ? Number((sorted.reduce((sum, value) => sum + value, 0) / sorted.length).toFixed(8)) : null,
    median: quantile(sorted, 0.5),
    p95: quantile(sorted, 0.95),
    max: sorted[sorted.length - 1]
  };
}

function readObservations(archiveRead, expectedSourceId, label) {
  if (!archiveRead || archiveRead.status !== "archive_verified" ||
      !Array.isArray(archiveRead.records) || !Array.isArray(archiveRead.batches) ||
      !Array.isArray(archiveRead.rejected) || archiveRead.rejected.length) {
    throw new Error(label + "_archive_not_fully_verified");
  }
  const records = new Map();
  for (const record of archiveRead.records) {
    if (!record || typeof record.recordId !== "string" || !record.recordId ||
        records.has(record.recordId) || typeof record.sourceId !== "string" ||
        !validDate(record.sessionDate) || !validTime(record.retrievedAt) ||
        !validTime(record.recordedAt) || !HASH.test(record.rawSha256 || "") ||
        !HASH.test(record.normalizedSha256 || "")) {
      throw new Error(label + "_archive_record_evidence_invalid");
    }
    if (expectedSourceId && record.sourceId !== expectedSourceId) {
      throw new Error(label + "_archive_contains_unexpected_source");
    }
    records.set(record.recordId, record);
  }
  if (!records.size) throw new Error(label + "_archive_is_empty");
  const observations = [];
  const seenBatches = new Set();
  const seenKeys = new Set();
  for (const entry of archiveRead.batches) {
    const record = records.get(entry?.archiveRecordId);
    const batch = entry?.batch;
    if (!record || seenBatches.has(entry.archiveRecordId) || !batch ||
        batch.sourceId !== record.sourceId || batch.sessionDate !== record.sessionDate ||
        batch.retrievedAt !== record.retrievedAt || !Array.isArray(batch.instruments)) {
      throw new Error(label + "_archive_batch_record_binding_invalid");
    }
    seenBatches.add(entry.archiveRecordId);
    for (const instrument of batch.instruments) {
      if (!instrument || typeof instrument.instrumentId !== "string" ||
          !instrument.instrumentId.trim() || !Array.isArray(instrument.bars)) {
        throw new Error(label + "_canonical_instrument_identity_missing");
      }
      for (const bar of instrument.bars) {
        if (!bar || !validDate(bar.date) || bar.date !== batch.sessionDate) {
          throw new Error(label + "_bar_session_binding_invalid");
        }
        for (const field of ["open", "high", "low", "close", "volume"]) {
          if (!Object.hasOwn(bar, field)) continue;
          if (!finite(bar[field])) throw new Error(label + "_non_finite_observation");
          const key = JSON.stringify([batch.sourceId, batch.sessionDate, instrument.instrumentId, bar.date, field]);
          if (seenKeys.has(key)) throw new Error(label + "_duplicate_source_observation");
          seenKeys.add(key);
          observations.push({
            sourceId: batch.sourceId, archiveRecordId: record.recordId,
            sessionDate: batch.sessionDate, date: bar.date, instrumentId: instrument.instrumentId,
            field, value: bar[field],
            currency: instrument.currency ?? batch.currency ?? null,
            adjustmentBasis: instrument.adjustmentBasis ?? batch.adjustmentBasis ?? null
          });
        }
      }
    }
  }
  if (seenBatches.size !== records.size) throw new Error(label + "_archive_record_batch_count_mismatch");
  return observations;
}

/**
 * Compare admitted source observations with one independently attested,
 * rights-approved benchmark over a frozen chronological evaluation window.
 * Emits raw error diagnostics only; it never creates selector scores.
 */
export function evaluateIndependentBenchmarkReliability({
  subjectArchiveRead, benchmarkArchiveRead, permissionRegistry, policy
} = {}) {
  validateRegistry(permissionRegistry);
  if (!policy || policy.schemaVersion !== "1.0.0" ||
      typeof policy.policyId !== "string" || !policy.policyId.trim() ||
      typeof policy.benchmarkSourceId !== "string" || !policy.benchmarkSourceId.trim() ||
      !validDate(policy.frozenAt) || !validDate(policy.calibrationEndDate) ||
      !validDate(policy.evaluationStartDate) || !validDate(policy.evaluationEndDate) ||
      policy.calibrationEndDate >= policy.frozenAt ||
      policy.frozenAt >= policy.evaluationStartDate ||
      policy.independence?.reviewedAt > policy.frozenAt ||
      policy.evaluationStartDate > policy.evaluationEndDate ||
      !Number.isInteger(policy.minimumMatchedObservations) || policy.minimumMatchedObservations < 1 ||
      !policy.independence || typeof policy.independence.operator !== "string" ||
      !policy.independence.operator.trim() || typeof policy.independence.reviewer !== "string" ||
      !policy.independence.reviewer.trim() || !validDate(policy.independence.reviewedAt) ||
      typeof policy.independence.evidenceUrl !== "string" ||
      !/^https:\/\/[^\s]+$/.test(policy.independence.evidenceUrl) ||
      !Array.isArray(policy.independence.independentFromSourceIds) ||
      !policy.independence.independentFromSourceIds.length ||
      policy.independence.independentFromSourceIds.some(id => typeof id !== "string" || !id.trim()) ||
      new Set(policy.independence.independentFromSourceIds).size !== policy.independence.independentFromSourceIds.length) {
    throw new TypeError("a frozen, independently attested chronological benchmark policy is required");
  }

  const benchmarkSource = permissionRegistry.sources.find(source => source.id === policy.benchmarkSourceId);
  if (!benchmarkSource) throw new Error("benchmark_source_not_registered");
  for (const use of ["collect", "store", "process"]) {
    if (!decide(permissionRegistry, policy.benchmarkSourceId, use).allowed) {
      throw new Error("benchmark_source_use_not_approved:" + use);
    }
  }

  const subject = readObservations(subjectArchiveRead, null, "subject");
  const subjectSources = [...new Set(subject.map(item => item.sourceId))].sort();
  if (!subjectSources.length || subjectSources.includes(policy.benchmarkSourceId)) {
    throw new Error("benchmark_source_must_be_distinct_from_subject_sources");
  }
  const independenceSet = new Set(policy.independence.independentFromSourceIds);
  if (subjectSources.some(sourceId => !independenceSet.has(sourceId))) {
    throw new Error("benchmark_independence_attestation_does_not_cover_all_subject_sources");
  }
  const benchmark = readObservations(benchmarkArchiveRead, policy.benchmarkSourceId, "benchmark");
  const inWindow = item => item.sessionDate >= policy.evaluationStartDate && item.sessionDate <= policy.evaluationEndDate;
  const benchmarkByKey = new Map();
  for (const item of benchmark.filter(inWindow)) {
    const key = JSON.stringify([item.sessionDate, item.instrumentId, item.date, item.field]);
    if (benchmarkByKey.has(key)) throw new Error("benchmark_duplicate_comparison_key");
    benchmarkByKey.set(key, item);
  }

  const grouped = new Map();
  const withheld = [];
  for (const item of subject.filter(inWindow)) {
    const key = JSON.stringify([item.sessionDate, item.instrumentId, item.date, item.field]);
    const reference = benchmarkByKey.get(key);
    if (!reference) {
      withheld.push({ sourceId: item.sourceId, key: JSON.parse(key), reason: "benchmark_observation_missing" });
      continue;
    }
    if (!item.currency || !item.adjustmentBasis || item.currency !== reference.currency ||
        item.adjustmentBasis !== reference.adjustmentBasis) {
      withheld.push({ sourceId: item.sourceId, key: JSON.parse(key), reason: "currency_or_adjustment_basis_not_comparable" });
      continue;
    }
    const absoluteError = Math.abs(item.value - reference.value);
    const denominator = Math.max(Math.abs(item.value), Math.abs(reference.value));
    const relativeError = denominator === 0 ? 0 : absoluteError / denominator;
    if (!grouped.has(item.sourceId)) grouped.set(item.sourceId, []);
    grouped.get(item.sourceId).push({
      key: JSON.parse(key),
      subject: { archiveRecordId: item.archiveRecordId, value: item.value },
      benchmark: { archiveRecordId: reference.archiveRecordId, value: reference.value },
      absoluteError: Number(absoluteError.toFixed(8)),
      relativeError: Number(relativeError.toFixed(8))
    });
  }

  const sources = subjectSources.map(sourceId => {
    const matches = grouped.get(sourceId) || [];
    const absolute = matches.map(item => item.absoluteError);
    const relative = matches.map(item => item.relativeError);
    return {
      sourceId,
      status: matches.length >= policy.minimumMatchedObservations ? "measured_diagnostic_only" : "insufficient_holdout_matches",
      matchedObservationCount: matches.length,
      minimumRequired: policy.minimumMatchedObservations,
      absoluteError: distribution(absolute),
      relativeError: distribution(relative),
      evidence: matches.map(item => ({
        key: item.key, subjectArchiveRecordId: item.subject.archiveRecordId,
        benchmarkArchiveRecordId: item.benchmark.archiveRecordId,
        absoluteError: item.absoluteError, relativeError: item.relativeError
      }))
    };
  });
  return {
    schemaVersion: "1.0.0",
    status: sources.length && sources.every(item => item.status === "measured_diagnostic_only")
      ? "benchmark_diagnostics_complete" : "benchmark_diagnostics_incomplete",
    policyId: policy.policyId,
    benchmarkSourceId: policy.benchmarkSourceId,
    calibrationEndDate: policy.calibrationEndDate,
    evaluationWindow: { startDate: policy.evaluationStartDate, endDate: policy.evaluationEndDate },
    frozenAt: policy.frozenAt,
    sources,
    withheldComparisonCount: withheld.length,
    withheldComparisons: withheld,
    selectorEligible: false,
    reliabilityScoreProduced: false,
    interpretation: "Raw benchmark error distributions only. Agreement with one benchmark is not proof of truth, and no numeric reliability score, ranking or selector eligibility is produced."
  };
}
