import assert from "node:assert/strict";
import { evaluateIndependentBenchmarkReliability } from "./independent-benchmark-reliability.mjs";

const hash = char => char.repeat(64);
const record = (recordId, sourceId) => ({
  recordId, sourceId, sessionDate: "2026-12-30",
  retrievedAt: "2026-12-30T15:00:00Z", recordedAt: "2026-12-30T15:01:00Z",
  rawSha256: hash("a"), normalizedSha256: hash("b"), parserVersion: "synthetic/1"
});
const archive = (sourceId, close, currency = "EGP", adjustmentBasis = "unadjusted") => ({
  status: "archive_verified", rejected: [], records: [record(sourceId + "-record", sourceId)],
  batches: [{
    archiveRecordId: sourceId + "-record",
    batch: { sourceId, sessionDate: "2026-12-30", retrievedAt: "2026-12-30T15:00:00Z", currency, adjustmentBasis,
      instruments: [{ instrumentId: "EGS000000001", currency, adjustmentBasis, bars: [{
        date: "2026-12-30", open: 10, high: 12, low: 9, close, volume: 100
      }] }]
    }
  }]
});
const uses = { collect: "approved", store: "approved", process: "approved", display: "denied", redistribute: "denied" };
const permissionRegistry = {
  schemaVersion: "1.0.0", defaultDecision: "denied",
  uses: ["collect", "store", "process", "display", "redistribute"],
  sources: [{
    id: "benchmark-provider", name: "Synthetic independent benchmark", class: "synthetic",
    uses, approval: {
      reviewer: "test reviewer", scope: "synthetic fixtures only",
      reviewedAt: "2026-12-01", evidenceUrl: "https://example.test/approval",
      uses: ["collect", "store", "process"]
    }
  }]
};
const policy = {
  schemaVersion: "1.0.0", policyId: "synthetic-policy-v1",
  benchmarkSourceId: "benchmark-provider",
  frozenAt: "2026-12-10", calibrationEndDate: "2026-12-20",
  evaluationStartDate: "2026-12-21", evaluationEndDate: "2026-12-31",
  minimumMatchedObservations: 5,
  independence: {
    operator: "separate benchmark operator", reviewer: "independent reviewer",
    reviewedAt: "2026-12-10", evidenceUrl: "https://example.test/independence",
    independentFromSourceIds: ["subject-provider"]
  }
};
const result = evaluateIndependentBenchmarkReliability({
  subjectArchiveRead: archive("subject-provider", 10.5),
  benchmarkArchiveRead: archive("benchmark-provider", 10),
  permissionRegistry, policy
});
assert.equal(result.status, "benchmark_diagnostics_complete");
assert.equal(result.selectorEligible, false);
assert.equal(result.reliabilityScoreProduced, false);
assert.equal(result.sources[0].matchedObservationCount, 5);
assert.equal(result.sources[0].absoluteError.median, 0);
assert.equal(result.sources[0].absoluteError.max, 0.5);
assert.equal(result.sources[0].relativeError.max, 0.04761905);
assert.equal(result.sources[0].status, "measured_diagnostic_only");

const incomparable = evaluateIndependentBenchmarkReliability({
  subjectArchiveRead: archive("subject-provider", 10.5),
  benchmarkArchiveRead: archive("benchmark-provider", 10, "USD", "split_adjusted"),
  permissionRegistry, policy
});
assert.equal(incomparable.sources[0].matchedObservationCount, 0);
assert.equal(incomparable.withheldComparisonCount, 5);
assert.ok(incomparable.withheldComparisons.every(item => item.reason === "currency_or_adjustment_basis_not_comparable"));

assert.throws(() => evaluateIndependentBenchmarkReliability({
  subjectArchiveRead: archive("subject-provider", 10.5),
  benchmarkArchiveRead: archive("benchmark-provider", 10),
  permissionRegistry: { ...permissionRegistry, sources: [{ ...permissionRegistry.sources[0], uses: { ...uses, process: "denied" }, approval: { ...permissionRegistry.sources[0].approval, uses: ["collect", "store"] } }] },
  policy
}), /benchmark_source_use_not_approved:process/);
assert.throws(() => evaluateIndependentBenchmarkReliability({
  subjectArchiveRead: archive("subject-provider", 10.5),
  benchmarkArchiveRead: archive("benchmark-provider", 10),
  permissionRegistry, policy: { ...policy, frozenAt: "2026-12-22" }
}), /frozen, independently attested/);
assert.throws(() => evaluateIndependentBenchmarkReliability({
  subjectArchiveRead: archive("subject-provider", 10.5),
  benchmarkArchiveRead: archive("benchmark-provider", 10),
  permissionRegistry, policy: { ...policy, independence: { ...policy.independence, independentFromSourceIds: [] } }
}), /frozen, independently attested/);
assert.throws(() => evaluateIndependentBenchmarkReliability({
  subjectArchiveRead: { ...archive("subject-provider", 10.5), rejected: [{ reasons: ["fixture"] }] },
  benchmarkArchiveRead: archive("benchmark-provider", 10),
  permissionRegistry, policy
}), /subject_archive_not_fully_verified/);
console.log("Independent benchmark reliability tests PASS: rights gate, frozen chronological holdout, independence attestation, exact instrument/session/field matching, comparability, error distributions and no scores.");
