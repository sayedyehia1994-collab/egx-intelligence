import assert from "node:assert/strict";
import { evaluatePointInTimeUniverseCoverage } from "./point-in-time-universe-coverage.mjs";

const hash = char => char.repeat(64);
const ids = ["EGS000000008", "EGS000000016", "EGS000000024"];
const record = (recordId, sourceId, sessionDate = "2026-12-30") => ({
  recordId, sourceId, sessionDate, retrievedAt: "2026-12-30T15:00:00Z",
  recordedAt: "2026-12-30T15:01:00Z", rawSha256: hash("a"), normalizedSha256: hash("b")
});
const archive = (sourceId, instruments, universeKind) => ({
  status: "archive_verified", rejected: [], records: [record(sourceId + "-record", sourceId)],
  batches: [{
    archiveRecordId: sourceId + "-record",
    batch: { sourceId, sessionDate: "2026-12-30", retrievedAt: "2026-12-30T15:00:00Z",
      ...(universeKind ? { universeKind } : {}), instruments: instruments.map(instrumentId => ({ instrumentId, bars: universeKind ? [] : [{ date: "2026-12-30", open: 10, high: 11, low: 9, close: 10.5, volume: 100 }] })) }
  }]
});
const uses = ["collect", "store", "process", "display", "redistribute"];
const permissionRegistry = {
  schemaVersion: "1.0.0", defaultDecision: "denied", uses,
  sources: [{
    id: "egx_official", name: "Synthetic official exchange universe", class: "official_primary",
    uses: { collect: "approved", store: "approved", process: "approved", display: "denied", redistribute: "denied" },
    approval: { reviewer: "test", scope: "synthetic fixtures", reviewedAt: "2026-12-01",
      evidenceUrl: "https://example.test/approval", uses: ["collect", "store", "process"] }
  }]
};
const input = {
  subjectArchiveRead: archive("subject-provider", ids.slice(0, 2)),
  expectedUniverseArchiveRead: archive("egx_official", ids, "listed_equity"),
  permissionRegistry, sessionDate: "2026-12-30", decisionAt: "2026-12-31T10:00:00Z"
};
const multiSessionExpected = {
  status: "archive_verified", rejected: [],
  records: [
    record("egx-official-record", "egx_official"),
    record("egx-official-prior-session", "egx_official", "2026-12-29")
  ],
  batches: [
    ...input.expectedUniverseArchiveRead.batches,
    {
      archiveRecordId: "egx-official-prior-session",
      batch: { sourceId: "egx_official", sessionDate: "2026-12-29", retrievedAt: "2026-12-30T15:00:00Z",
        universeKind: "listed_equity", instruments: [{ instrumentId: ids[0], bars: [] }] }
    }
  ]
};
const multiSessionResult = evaluatePointInTimeUniverseCoverage({
  ...input, expectedUniverseArchiveRead: multiSessionExpected
});
assert.equal(multiSessionResult.expectedUniverse.count, 3);

const result = evaluatePointInTimeUniverseCoverage(input);
assert.equal(result.status, "coverage_diagnostics_available");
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

const listedWithoutBar = archive("subject-provider", ids.slice(0, 2));
listedWithoutBar.batches[0].batch.instruments[0].bars = [];
const noBarResult = evaluatePointInTimeUniverseCoverage({
  ...input, subjectArchiveRead: listedWithoutBar
});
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

assert.throws(() => evaluatePointInTimeUniverseCoverage({
  ...input, expectedUniverseArchiveRead: { ...input.expectedUniverseArchiveRead, status: "partial_archive_verified" }
}), /expected_universe_archive_not_fully_verified/);
assert.throws(() => evaluatePointInTimeUniverseCoverage({
  ...input, expectedUniverseArchiveRead: archive("egx_official", ids)
}), /authoritative_listed_equity_universe_snapshot_required/);
assert.throws(() => evaluatePointInTimeUniverseCoverage({
  ...input, decisionAt: "2026-12-30T14:00:00Z"
}), /expected_universe_snapshot_not_known_by_decision_time/);
assert.throws(() => evaluatePointInTimeUniverseCoverage({
  ...input, expectedUniverseArchiveRead: archive("egx_official", ["NOT-AN-ISIN"], "listed_equity")
}), /expected_universe_requires_unique_checksum_valid_egyptian_isins/);
assert.throws(() => evaluatePointInTimeUniverseCoverage({
  ...input, subjectArchiveRead: archive("subject-provider", [ids[0], ids[0]])
}), /subject_snapshot_requires_unique_checksum_valid_egyptian_isins/);
console.log("Point-in-time universe coverage tests PASS: official expected universe, rights gate, exact session, bitemporal cutoff, canonical ISINs, missing/unexpected members and no scores.");
