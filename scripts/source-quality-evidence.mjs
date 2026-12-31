const FIELDS = Object.freeze(["open", "high", "low", "close", "volume"]);
const DIMENSIONS = Object.freeze(["reliability", "freshness", "coverage", "consistency", "provenance"]);
const HASH = /^[a-f0-9]{64}$/i;
function validTimestamp(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match) return false;
  const [, year, month, day, hour, minute, second, zone, offsetHour = "0", offsetMinute = "0"] = match;
  const y = Number(year), m = Number(month), d = Number(day);
  if (y < 1 || m < 1 || m > 12 || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) return false;
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (d < 1 || d > days[m - 1]) return false;
  if (zone !== "Z" && (Number(offsetHour) > 14 || Number(offsetMinute) > 59 ||
      (Number(offsetHour) === 14 && Number(offsetMinute) !== 0))) return false;
  return Number.isFinite(Date.parse(value));
}
function safeNumber(value) { return typeof value === "number" && Number.isFinite(value); }
function compareValues(left, right) {
  const absoluteDifference = Math.abs(left - right);
  const denominator = Math.max(Math.abs(left), Math.abs(right));
  return {
    absoluteDifference: Number(absoluteDifference.toFixed(8)),
    relativeDifference: denominator === 0 ? 0 : Number((absoluteDifference / denominator).toFixed(8))
  };
}
function extractObservations(batches) {
  const observations = [];
  for (const entry of batches) {
    const { archiveRecordId, batch } = entry;
    for (const instrument of batch.instruments) {
      const instrumentId = instrument.instrumentId;
      for (const bar of instrument.bars) {
        for (const field of FIELDS) {
          if (!Object.hasOwn(bar, field)) continue;
          if (!safeNumber(bar[field])) continue;
          observations.push({
            archiveRecordId, sourceId: batch.sourceId, sessionDate: batch.sessionDate,
            instrumentId, ticker: instrument.ticker ?? null, date: bar.date, field,
            value: bar[field], currency: instrument.currency ?? batch.currency ?? null,
            adjustmentBasis: instrument.adjustmentBasis ?? batch.adjustmentBasis ?? null
          });
        }
      }
    }
  }
  return observations;
}
function buildConsistencyDiagnostics(observations) {
  const groups = new Map();
  for (const item of observations) {
    const key = JSON.stringify([item.sessionDate, item.instrumentId, item.date, item.field]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const comparisons = [], withheld = [];
  for (const [key, candidates] of groups) {
    const sources = new Set(candidates.map(item => item.sourceId));
    if (sources.size < 2) continue;
    const currencies = new Set(candidates.map(item => item.currency));
    const bases = new Set(candidates.map(item => item.adjustmentBasis));
    if (currencies.size !== 1 || bases.size !== 1 || candidates.some(item => !item.currency || !item.adjustmentBasis)) {
      withheld.push({
        key: JSON.parse(key), sourceIds: [...sources].sort(),
        reason: "currency_or_adjustment_basis_not_comparable"
      });
      continue;
    }
    const pairs = [];
    for (let i = 0; i < candidates.length; i++) for (let j = i + 1; j < candidates.length; j++) {
      if (candidates[i].sourceId === candidates[j].sourceId) continue;
      pairs.push({
        left: { sourceId: candidates[i].sourceId, archiveRecordId: candidates[i].archiveRecordId, value: candidates[i].value },
        right: { sourceId: candidates[j].sourceId, archiveRecordId: candidates[j].archiveRecordId, value: candidates[j].value },
        ...compareValues(candidates[i].value, candidates[j].value)
      });
    }
    comparisons.push({
      key: JSON.parse(key), currency: candidates[0].currency,
      adjustmentBasis: candidates[0].adjustmentBasis, pairCount: pairs.length, pairs
    });
  }
  return { status: comparisons.length ? "diagnostic_only" : "insufficient_independent_comparisons", comparisons, withheld };
}

/**
 * Derive auditable source-quality evidence from a successful archive-reader result.
 * This deliberately emits measurements/diagnostics, never selector score inputs.
 */
export function deriveSourceQualityEvidence({
  archiveRead, now = Date.now(), freshnessMaxAgeMs = 24 * 60 * 60 * 1000
} = {}) {
  if (!archiveRead || typeof archiveRead !== "object" ||
      !["archive_verified", "partial_archive_verified", "empty"].includes(archiveRead.status) ||
      !Array.isArray(archiveRead.records) || !Array.isArray(archiveRead.batches) ||
      !Array.isArray(archiveRead.rejected)) {
    throw new TypeError("a validated market-session archive reader result is required");
  }
  if (!Number.isFinite(now)) throw new TypeError("now must be a finite epoch timestamp");
  if (!Number.isFinite(freshnessMaxAgeMs) || freshnessMaxAgeMs < 0) throw new TypeError("freshnessMaxAgeMs must be non-negative");
  const recordById = new Map();
  for (const record of archiveRead.records) {
    if (!record || typeof record.recordId !== "string" || recordById.has(record.recordId) ||
        typeof record.sourceId !== "string" || typeof record.sessionDate !== "string" ||
        !validTimestamp(record.retrievedAt) || !validTimestamp(record.recordedAt) ||
        !HASH.test(record.rawSha256 || "") || !HASH.test(record.normalizedSha256 || "")) {
      throw new Error("archive_reader_record_evidence_invalid");
    }
    recordById.set(record.recordId, record);
  }
  const seenBatches = new Set();
  for (const entry of archiveRead.batches) {
    const record = recordById.get(entry?.archiveRecordId);
    const batch = entry?.batch;
    if (!record || seenBatches.has(entry.archiveRecordId) || !batch ||
        batch.sourceId !== record.sourceId || batch.sessionDate !== record.sessionDate ||
        batch.retrievedAt !== record.retrievedAt || !Array.isArray(batch.instruments)) {
      throw new Error("archive_reader_batch_record_binding_invalid");
    }
    seenBatches.add(entry.archiveRecordId);
    if (batch.instruments.some(instrument => !instrument || typeof instrument.instrumentId !== "string" ||
        !instrument.instrumentId.trim() || !Array.isArray(instrument.bars))) {
      throw new Error("archive_reader_canonical_instrument_identity_missing");
    }
  }
  if (seenBatches.size !== recordById.size) throw new Error("archive_reader_record_batch_count_mismatch");

  const perRecord = archiveRead.records.map(record => {
    const ageMs = now - Date.parse(record.retrievedAt);
    return {
      archiveRecordId: record.recordId, sourceId: record.sourceId, sessionDate: record.sessionDate,
      retrievedAt: record.retrievedAt, ageMs,
      freshness: {
        status: ageMs < 0 ? "invalid_future_timestamp" : ageMs <= freshnessMaxAgeMs ? "within_policy_window" : "stale",
        measuredAgeMs: ageMs,
        policyMaxAgeMs: freshnessMaxAgeMs
      },
      provenance: {
        status: "archive_integrity_verified",
        rawSha256: record.rawSha256, normalizedSha256: record.normalizedSha256,
        parserVersion: record.parserVersion
      }
    };
  });
  const observations = extractObservations(archiveRead.batches);
  const consistency = buildConsistencyDiagnostics(observations);
  const freshnessStatuses = perRecord.map(item => item.freshness.status);
  const provenanceOk = perRecord.every(item => item.provenance.status === "archive_integrity_verified");
  const freshnessOk = freshnessStatuses.length > 0 && freshnessStatuses.every(status => status === "within_policy_window");
  const dimensions = {
    reliability: { status: "unknown", reason: "independent_benchmark_truth_and_holdout_evidence_not_available" },
    freshness: {
      status: freshnessOk ? "measured_within_policy" : "measured_review_required",
      policyMaxAgeMs: freshnessMaxAgeMs, records: perRecord.map(item => ({ archiveRecordId: item.archiveRecordId, sourceId: item.sourceId, measuredAgeMs: item.ageMs, status: item.freshness.status }))
    },
    coverage: { status: "unknown", reason: "authoritative_point_in_time_expected_instrument_universe_not_supplied" },
    consistency: {
      status: consistency.status, comparisons: consistency.comparisons.length,
      withheldComparisons: consistency.withheld.length,
      note: "Pairwise differences are diagnostics only; no agreement score or tolerance-derived ranking is assigned."
    },
    provenance: { status: provenanceOk && perRecord.length ? "verified" : "unknown", verifiedRecordCount: perRecord.length }
  };
  const missingDimensions = DIMENSIONS.filter(dimension =>
    dimensions[dimension].status === "unknown" ||
    ["measured_review_required", "insufficient_independent_comparisons", "diagnostic_only"].includes(dimensions[dimension].status)
  );
  return {
    schemaVersion: "1.0.0",
    status: archiveRead.status === "empty" ? "no_archive_evidence" : (missingDimensions.length ? "evidence_incomplete" : "evidence_diagnostic_complete"),
    selectorEligible: false,
    scoreInputsProduced: false,
    dimensions,
    perRecord,
    consistencyDiagnostics: consistency,
    missingDimensions,
    blockers: [
      "reliability_requires_independent_benchmark_and_chronological_holdout",
      "coverage_requires_authoritative_point_in_time_expected_universe",
      "consistency_is_diagnostic_until_an_empirically_calibrated_policy_exists",
      "freshness_and_provenance_evidence_are_not_selector_scores"
    ]
  };
}
