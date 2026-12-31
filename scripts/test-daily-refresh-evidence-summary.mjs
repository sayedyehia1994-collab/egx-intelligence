import assert from "node:assert/strict";
import {
  buildDailyRefreshEvidenceSummary,
  DAILY_REFRESH_EVIDENCE_STATES
} from "./daily-refresh-evidence-summary.mjs";

const permissions = [
  { use: "collect", allowed: true, code: "APPROVED" },
  { use: "store", allowed: true, code: "APPROVED" },
  { use: "process", allowed: true, code: "APPROVED" }
];
const refreshReport = {
  requestedSession: "2026-12-30",
  startedAt: "2026-12-30T15:00:00Z",
  completedAt: "2026-12-30T15:01:00Z",
  dataAdmission: { status: "admitted", admitted: true },
  fieldSelection: {
    status: "evaluated",
    instruments: {
      "EGXTEST00001": {
        selections: {
          close: { sourceId: "provider_a", observedAt: "2026-12-30T14:50:00Z", conflict: false },
          volume: { sourceId: "provider_b", observedAt: "2026-12-30T14:51:00Z", conflict: true }
        }
      }
    }
  },
  results: [
    { sourceId: "provider_a", status: "succeeded", dataAdmitted: true,
      archiveRecordId: "archive-a", permissionChecks: permissions },
    { sourceId: "provider_b", status: "succeeded", dataAdmitted: true,
      archiveRecordId: "archive-b", permissionChecks: permissions },
    { sourceId: "provider_denied", status: "blocked",
      permissionChecks: [
        { use: "collect", allowed: false, code: "DENIED" },
        { use: "store", allowed: false, code: "DENIED" },
        { use: "process", allowed: false, code: "DENIED" }
      ] },
    { sourceId: "provider_unconfigured", status: "not_configured", permissionChecks: permissions }
  ]
};

const baseline = buildDailyRefreshEvidenceSummary({ refreshReport });
assert.equal(baseline.reportType, "daily_refresh_evidence_summary");
assert.equal(baseline.sessionDate, "2026-12-30");
assert.equal(baseline.status, "available_diagnostics");
assert.equal(baseline.selectedFieldCount, 2);
assert.equal(baseline.sessionCompleteness, "not_established");
assert.equal(baseline.sources.find(x => x.sourceId === "provider_a").state, "available_diagnostics");
assert.equal(baseline.sources.find(x => x.sourceId === "provider_a").archiveVerificationState, "unknown_missing_evidence");
assert.equal(baseline.sources.find(x => x.sourceId === "provider_denied").state, "blocked_rights");
assert.equal(baseline.sources.find(x => x.sourceId === "provider_unconfigured").state, "not_run");
assert.equal(baseline.safeguards.fetchesMarketData, false);
assert.equal(baseline.safeguards.grantsPermissions, false);
assert.equal(baseline.safeguards.changesSelectorEligibility, false);
assert.equal(baseline.safeguards.convertsUnknownToZero, false);

const enriched = buildDailyRefreshEvidenceSummary({
  refreshReport,
  archiveVerificationByRecordId: {
    "archive-a": { status: "archive_verified" },
    "archive-b": { status: "archive_verified" }
  },
  benchmarkDiagnostics: {
    status: "benchmark_diagnostics_complete",
    sources: [{ sourceId: "provider_a", status: "measured_diagnostic_only" }]
  },
  coverageDiagnostics: {
    status: "coverage_diagnostics_available",
    sourceCoverage: [{ sourceId: "provider_a", coverageRatio: 1 }]
  }
});
assert.equal(enriched.sources.find(x => x.sourceId === "provider_a").state, "available_diagnostics");
assert.equal(enriched.sources.find(x => x.sourceId === "provider_a").archiveVerificationState, "available_diagnostics");
assert.equal(enriched.sources.find(x => x.sourceId === "provider_a").benchmarkState, "available_diagnostics");
assert.equal(enriched.sources.find(x => x.sourceId === "provider_a").coverageState, "available_diagnostics");
assert.equal(enriched.sources.find(x => x.sourceId === "provider_b").benchmarkState, "unknown_missing_evidence");
assert.equal(enriched.sources.find(x => x.sourceId === "provider_b").coverageState, "unknown_missing_evidence");
assert.equal(enriched.sources.find(x => x.sourceId === "provider_denied").state, "blocked_rights");

const rightsBlockedCoverage = buildDailyRefreshEvidenceSummary({
  refreshReport: { ...refreshReport, results: [refreshReport.results[0]] },
  coverageDiagnostics: { status: "blocked_expected_universe_permissions", sourceCoverage: [] }
});
assert.equal(rightsBlockedCoverage.sources[0].coverageState, "blocked_rights");
assert.equal(rightsBlockedCoverage.status, "available_diagnostics",
  "a blocked benchmark/coverage lane must remain separate from an independently evidenced provider refresh");

const missingRights = buildDailyRefreshEvidenceSummary({
  refreshReport: {
    requestedSession: "2026-12-30",
    fieldSelection: { instruments: { "EGXTEST00001": { selections: {
      close: { sourceId: "provider_without_rights_evidence" }
    } } } },
    results: [{ sourceId: "provider_without_rights_evidence", status: "succeeded" }]
  }
});
assert.equal(missingRights.sources[0].state, "unknown_missing_evidence",
  "selected fields cannot override missing rights evidence");

const noRun = buildDailyRefreshEvidenceSummary({
  refreshReport: { requestedSession: "2026-12-30", results: [] }
});
assert.equal(noRun.status, "not_run");
assert.equal(noRun.sourceCount, 0);
assert.deepEqual([...DAILY_REFRESH_EVIDENCE_STATES].sort(), [
  "available_diagnostics", "blocked_rights", "not_run", "unknown_missing_evidence"
].sort());

assert.throws(() => buildDailyRefreshEvidenceSummary({ refreshReport: null }), /refresh report/);
assert.throws(() => buildDailyRefreshEvidenceSummary({
  refreshReport, archiveVerificationByRecordId: []
}), /must be an object/);

console.log("Daily refresh evidence summary tests passed.");
