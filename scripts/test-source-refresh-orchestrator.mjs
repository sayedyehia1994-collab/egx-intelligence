import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runSourceRefresh, REQUIRED_REFRESH_USES, verifyFieldObservationAgainstBatch, buildUnifiedFieldBatch } from "./source-refresh-orchestrator.mjs";
import { selectBestSourcePerField } from "./field-level-source-selection.mjs";

const repositoryRoot = await mkdtemp(join(tmpdir(), "egx-source-refresh-"));
await mkdir(join(repositoryRoot, "evidence"), { recursive: true });
const permissionBytes = Buffer.from("synthetic source permission fixture; not a real approval");
await writeFile(join(repositoryRoot, "evidence/permission.txt"), permissionBytes);
const permissionHash = createHash("sha256").update(permissionBytes).digest("hex");

const approvedSource = id => ({
  id,
  name: id,
  class: "official_primary",
  reason: "Synthetic test fixture with explicit bounded internal research approval.",
  approval: {
    evidenceUrl: "https://example.com/permission-letter",
    evidenceDocumentPath: "evidence/permission.txt",
    evidenceSha256: permissionHash,
    reviewer: "test fixture",
    reviewedAt: "2026-12-28",
    scope: "bounded internal research fixture only",
    uses: ["collect", "store", "process"]
  },
  uses: { collect: "approved", store: "approved", process: "approved", display: "denied", redistribute: "denied" }
});
const marketSessionDecision = {
  decision: "confirmed_trading", confirmed: true, sessionDate: "2026-12-28",
  evidenceUrl: "https://www.egx.com.eg/en/TradingCalendar", reviewer: "synthetic reviewer", reviewedAt: "2026-12-28"
};
const refresh = options => runSourceRefresh({ requestedSession: "2026-12-28", marketSessionDecision, ...options });
const permissionRegistry = {
  schemaVersion: "1.0.0",
  policy: "fail_closed_independent_source_permission_keys",
  uses: ["collect", "store", "process", "display", "redistribute"],
  defaultDecision: "denied",
  sources: [
    approvedSource("source_ok"),
    approvedSource("source_failure"),
    approvedSource("source_partial"),
    approvedSource("source_partial_wrong_session"),
    approvedSource("source_not_configured"),
    approvedSource("source_empty_result"),
    approvedSource("source_incomplete_success"),
    { id: "source_blocked", name: "source_blocked", class: "third_party_market_data", reason: "No permission is on file for this synthetic source, so it remains closed.", approval: null, uses: { collect: "denied", store: "denied", process: "denied", display: "denied", redistribute: "denied" } }
  ]
};

assert.deepEqual(REQUIRED_REFRESH_USES, ["collect", "store", "process"]);
let blockedAdapterCalled = false;
let partialAdapterCalled = false;
const report = await refresh({
  permissionRegistry,
  repositoryRoot,
  sourceIds: ["source_ok", "source_blocked", "source_failure", "source_partial", "source_not_configured", "unknown_source", "source_empty_result", "source_incomplete_success"],
  requestedSession: "2026-12-28",
  startedAt: "2026-12-29T09:00:00+02:00",
  adapters: {
    source_ok: async () => ({ status: "succeeded", batchId: "batch-1", asOf: "2026-12-28", recordCount: 12 }),
    source_blocked: async () => { blockedAdapterCalled = true; return { status: "succeeded" }; },
    source_failure: async () => { const error = new Error("provider unavailable"); error.code = "NETWORK_TIMEOUT"; throw error; },
    source_partial: async () => { partialAdapterCalled = true; return { status: "partial", recordCount: 4 }; },
    source_empty_result: async () => undefined,
    source_incomplete_success: async () => ({ status: "succeeded", batchId: "batch-without-session-or-count" })
  }
});
assert.equal(report.status, "partial", "one successful source must survive other blocked or failed sources");
assert.equal(report.complete, false, "partial coverage must never be reported as a complete refresh");
assert.equal(report.fieldSelection.status, "not_evaluated",
  "provider responses without a successful rights-gated archive handoff cannot participate in field selection");
assert.deepEqual(report.dataAdmission, {
  status: "not_evaluated", admitted: false, attemptedCount: 0, admittedCount: 0, blockedCount: 0,
  reason: "no normalized batch was submitted to the admission/archive handoff"
}, "a successful provider refresh must never imply market-data admission");
assert.equal(report.results.find(x => x.sourceId === "source_ok").dataAdmitted, false);
assert.equal(report.results.find(x => x.sourceId === "source_ok").admissionStatus, "not_evaluated");

const syntheticBatch = {
  sourceId: "source_ok", sessionDate: "2026-12-28", retrievedAt: "2026-12-28T15:00:00Z",
  sourceName: "Synthetic source", currency: "EGP", adjustmentBasis: "unadjusted",
  licenseStatus: "approved_for_display",
  instruments: [{ ticker: "TEST.CA", instrumentId: "EGS000000001", bars: [{ date: "2026-12-28", open: 10, high: 11, low: 9, close: 10, volume: 100 }] }]
};
const selectionNow = Date.parse("2026-12-28T15:05:00Z");
const scoreMetrics = { reliability: 1, freshness: 1, coverage: 1, consistency: 1, provenance: 1 };
const unifiedSelection = selectBestSourcePerField({
  sessionDate: "2026-12-28",
  now: selectionNow,
  observations: [
    { sourceId: "source_a", currency: "EGP", adjustmentBasis: "unadjusted", ticker: "TEST.CA", instrumentId: "EGS000000001", field: "open", value: 10, sessionDate: "2026-12-28", observedAt: "2026-12-28T15:00:00Z", metrics: scoreMetrics },
    { sourceId: "source_b", currency: "EGP", adjustmentBasis: "unadjusted", ticker: "TEST.CA", instrumentId: "EGS000000001", field: "close", value: 10.5, sessionDate: "2026-12-28", observedAt: "2026-12-28T15:01:00Z", metrics: scoreMetrics },
    { sourceId: "source_c", currency: "EGP", adjustmentBasis: "unadjusted", ticker: "OTHER.CA", instrumentId: "EGS000000002", field: "close", value: 22, sessionDate: "2026-12-28", observedAt: "2026-12-28T15:01:00Z", metrics: scoreMetrics },
    { sourceId: "source_d", currency: "EGP", adjustmentBasis: "unadjusted", ticker: "TEST.CA", instrumentId: "EGS000000001", field: "close", value: 10.6, sessionDate: "2026-12-28", observedAt: "2026-12-28T15:02:00Z", metrics: { ...scoreMetrics, reliability: 0.5 } }
  ]
});
const archiveResultsFor = sourceIds => sourceIds.map(sourceId => ({
  sourceId, dataAdmitted: true, archiveRecordId: "archive-" + sourceId
}));
const unified = buildUnifiedFieldBatch(
  { status: "evaluated", ...unifiedSelection },
  "2026-12-28",
  archiveResultsFor(["source_a", "source_b", "source_c"])
);
assert.equal(unified.status, "derived_unarchived");
assert.equal(unified.instruments.length, 2);
const unifiedTest = unified.instruments.find(item => item.ticker === "TEST.CA");
assert.equal(unifiedTest.bars[0].open, 10);
assert.equal(unifiedTest.bars[0].close, 10.5);
assert.equal(unifiedTest.fieldProvenance.open.sourceId, "source_a");
assert.equal(unifiedTest.fieldProvenance.close.sourceId, "source_b");
assert.equal(unifiedTest.fieldProvenance.close.conflict, true);
assert.deepEqual(unified.sourceIds, ["source_a", "source_b", "source_c"],
  "a duplicate-observation provider excluded from selection must not appear as a winning source");
assert.deepEqual(unified.archiveRecords, {
  source_a: "archive-source_a",
  source_b: "archive-source_b",
  source_c: "archive-source_c"
}, "each selected provider must retain its immutable archive record reference");
assert.equal(buildUnifiedFieldBatch({ status: "not_evaluated" }, "2026-12-28"), null);
const mixedBasisSelection = selectBestSourcePerField({
  sessionDate: "2026-12-28", now: selectionNow,
  observations: [
    { sourceId: "source_unadjusted", ticker: "MIXED.CA", instrumentId: "EGS000000003", field: "open", value: 10, sessionDate: "2026-12-28", observedAt: "2026-12-28T15:00:00Z", currency: "EGP", adjustmentBasis: "unadjusted", metrics: scoreMetrics },
    { sourceId: "source_adjusted", ticker: "MIXED.CA", instrumentId: "EGS000000003", field: "close", value: 10.5, sessionDate: "2026-12-28", observedAt: "2026-12-28T15:01:00Z", currency: "EGP", adjustmentBasis: "split_adjusted", metrics: scoreMetrics }
  ]
});
const mixedBasisBatch = buildUnifiedFieldBatch(
  { status: "evaluated", ...mixedBasisSelection },
  "2026-12-28",
  archiveResultsFor(["source_unadjusted", "source_adjusted"])
);
assert.equal(mixedBasisBatch.status, "blocked");
assert.equal(mixedBasisBatch.instruments.length, 0);
assert.ok(mixedBasisBatch.rejectedInstruments[0].reasons.includes("adjustment_basis_mismatch_across_selected_fields"));


const validFieldObservation = {
  sourceId: "source_ok", ticker: "TEST.CA", instrumentId: "EGS000000001",
  field: "close", value: 10, sessionDate: "2026-12-28",
  observedAt: "2026-12-28T14:59:00Z",
  metrics: { reliability: 1, freshness: 1, coverage: 1, consistency: 1, provenance: 1 }
};
const validFieldBinding = verifyFieldObservationAgainstBatch(
  validFieldObservation, syntheticBatch, "source_ok", "2026-12-28"
);
assert.equal(validFieldBinding.ok, true);
assert.equal(validFieldBinding.observation.instrumentId, "EGS000000001");
assert.equal(verifyFieldObservationAgainstBatch(
  { ...validFieldObservation, instrumentId: "EGS999999999" },
  syntheticBatch, "source_ok", "2026-12-28"
).reason, "field_observation_instrument_identity_mismatch",
"matching ticker must not override a contradictory canonical instrument ID");
assert.equal(verifyFieldObservationAgainstBatch(
  { ...validFieldObservation, ticker: "OTHER.CA" },
  syntheticBatch, "source_ok", "2026-12-28"
).reason, "field_observation_instrument_identity_mismatch");
assert.equal(verifyFieldObservationAgainstBatch(
  { ...validFieldObservation, ticker: undefined, instrumentId: undefined },
  syntheticBatch, "source_ok", "2026-12-28"
).reason, "field_observation_instrument_identity_required");
assert.equal(verifyFieldObservationAgainstBatch(
  { ...validFieldObservation, value: 10.01 },
  syntheticBatch, "source_ok", "2026-12-28"
).reason, "field_observation_value_does_not_match_admitted_batch");
assert.equal(verifyFieldObservationAgainstBatch(
  { ...validFieldObservation, observedAt: "2026-12-28T15:01:00Z" },
  syntheticBatch, "source_ok", "2026-12-28"
).reason, "field_observation_timestamp_after_batch_retrieval");
assert.equal(verifyFieldObservationAgainstBatch(
  { ...validFieldObservation, observedAt: "2026-12-28T14:59:00" },
  syntheticBatch, "source_ok", "2026-12-28"
).reason, "field_observation_timestamp_must_be_valid_timezone_aware");
assert.equal(verifyFieldObservationAgainstBatch(
  { ...validFieldObservation, sourceId: "other_source" },
  syntheticBatch, "source_ok", "2026-12-28"
).reason, "field_observation_source_mismatch");
assert.equal(verifyFieldObservationAgainstBatch(
  { ...validFieldObservation, field: "vwap" },
  syntheticBatch, "source_ok", "2026-12-28"
).reason, "unsupported_market_field");
let forgedHandoffCalls = 0;
const admittedPipeline = await refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_ok"],
  archiveHandoff: { parserVersion: "synthetic-test/1.0.0", admissionContext: null },
  // A caller-supplied legacy callback is deliberately ignored; only the
  // orchestrator-created rights-gated handoff may decide admission.
  admitAndArchive: async () => {
    forgedHandoffCalls += 1;
    return { admitted: true, status: "admitted", recordId: "forged-record-id" };
  },
  adapters: {
    source_ok: async () => ({
      status: "succeeded", batchId: "batch-admit-1", asOf: "2026-12-28",
      recordCount: 1, batch: syntheticBatch, rawPayload: Buffer.from("synthetic raw bytes"),
      fieldObservations: [{
        sourceId: "source_ok", ticker: "TEST.CA", field: "close", value: 10,
        sessionDate: "2026-12-28", observedAt: "2026-12-28T15:00:00Z",
        metrics: { reliability: 1, freshness: 1, coverage: 1, consistency: 1, provenance: 1 }
      }]
    })
  }
});
assert.equal(forgedHandoffCalls, 0, "caller-supplied admission callbacks must never execute");
assert.equal(admittedPipeline.results[0].dataAdmitted, false);
assert.equal(admittedPipeline.results[0].admissionStatus, "blocked");
assert.equal(admittedPipeline.results[0].archiveRecordId, null);
assert.equal(admittedPipeline.dataAdmission.status, "blocked");
assert.equal(admittedPipeline.fieldSelection.status, "not_evaluated",
  "field observations must not enter unified selection unless the independent admission and archive handoff succeeds");
assert.equal(admittedPipeline.unifiedBatch, null,
  "a blocked or unarchived source must never produce a derived unified analysis batch");
assert.equal(JSON.stringify(admittedPipeline).includes("synthetic raw bytes"), false,
  "raw source bytes must never be copied into refresh status reports");

const blockedHandoff = await refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_blocked"],
  adapters: { source_blocked: async () => ({ status: "succeeded", batchId: "must-not-run" }) },
  admitAndArchive: async () => { throw new Error("blocked source must never reach archive"); }
});
assert.equal(blockedHandoff.results[0].status, "blocked");
assert.equal(blockedHandoff.dataAdmission.status, "not_evaluated");
assert.equal(report.evidenceSummary.reportType, "daily_refresh_evidence_summary");
assert.equal(report.evidenceSummary.sessionDate, "2026-12-28");
assert.equal(report.evidenceSummary.sources.find(x => x.sourceId === "source_blocked").state, "blocked_rights");
assert.equal(report.evidenceSummary.sessionCompleteness, "not_established");
assert.equal(report.sourceCount, 8);
assert.equal(report.attemptedCount, 5);
assert.equal(report.succeededCount, 1);
assert.equal(report.partialCount, 1);
assert.equal(report.failedCount, 3);
assert.equal(report.blockedCount, 2);
assert.equal(report.notConfiguredCount, 1);
assert.equal(blockedAdapterCalled, false, "a denied source must never invoke its adapter");
assert.equal(partialAdapterCalled, true, "a later source must still run after an earlier source fails");
assert.equal(report.results.find(x => x.sourceId === "source_failure").errorCode, "NETWORK_TIMEOUT");
assert.equal(report.results.find(x => x.sourceId === "source_blocked").status, "blocked");
assert.equal(report.results.find(x => x.sourceId === "unknown_source").status, "blocked");
assert.equal(report.results.find(x => x.sourceId === "source_not_configured").status, "not_configured");
assert.equal(report.results.find(x => x.sourceId === "source_empty_result").errorCode, "INVALID_ADAPTER_RESULT");
assert.equal(report.results.find(x => x.sourceId === "source_incomplete_success").errorCode, "ADAPTER_RESULT_CONTRACT_VIOLATION");
assert.ok(report.results.find(x => x.sourceId === "source_incomplete_success").contractErrors.includes("successful_result_requires_valid_as_of_session"));

// An adapter cannot silently substitute a different session for the one requested.
const wrongSession = await refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_ok"],
  requestedSession: "2026-12-28",
  adapters: { source_ok: async () => ({ status: "succeeded", batchId: "wrong-session", asOf: "2026-12-27", recordCount: 12 }) }
});
assert.equal(wrongSession.status, "failed");
assert.equal(wrongSession.succeededCount, 0);
assert.equal(wrongSession.failedCount, 1);
assert.equal(wrongSession.results[0].errorCode, "ADAPTER_RESULT_CONTRACT_VIOLATION");
assert.ok(wrongSession.results[0].contractErrors.includes("adapter_result_session_mismatch"));

const wrongPartialSession = await refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_partial_wrong_session"],
  requestedSession: "2026-12-28",
  adapters: { source_partial_wrong_session: async () => ({ status: "partial", asOf: "2026-12-27", recordCount: 4 }) }
});
assert.equal(wrongPartialSession.status, "failed");
assert.equal(wrongPartialSession.partialCount, 0);
assert.equal(wrongPartialSession.failedCount, 1);
assert.equal(wrongPartialSession.results[0].errorCode, "ADAPTER_RESULT_CONTRACT_VIOLATION");
assert.ok(wrongPartialSession.results[0].contractErrors.includes("adapter_result_session_mismatch"));
assert.equal(JSON.stringify(report).includes("rawPayload"), false, "raw provider payloads must not leak into the status report");

const allBlocked = await refresh({
  permissionRegistry,
  repositoryRoot,
  sourceIds: ["source_blocked"],
  adapters: { source_blocked: async () => { throw new Error("must not run"); } }
});
assert.equal(allBlocked.status, "blocked");
assert.equal(allBlocked.attemptedCount, 0);

const noneConfigured = await refresh({ permissionRegistry, repositoryRoot, sourceIds: ["source_not_configured"] });
assert.equal(noneConfigured.status, "not_configured");

// The repository's real registry currently grants no refresh permission to any source.
const forgedPermissions = structuredClone(permissionRegistry);
forgedPermissions.sources[0].approval.evidenceSha256 = "0".repeat(64);
let forgedAdapterCalled = false;
await assert.rejects(
  refresh({
    permissionRegistry: forgedPermissions,
    repositoryRoot,
    sourceIds: ["source_ok"],
    adapters: { source_ok: async () => { forgedAdapterCalled = true; return { status: "succeeded", batchId: "must-not-run", asOf: "2026-12-28", recordCount: 1 }; } }
  }),
  /source_permission_evidence_invalid.*sha256_mismatch/
);
assert.equal(forgedAdapterCalled, false, "an unverified permission must block every adapter before invocation");

const actualRegistry = JSON.parse(await readFile(new URL("../data/reference/source-permissions.json", import.meta.url), "utf8"));
let actualAdapterCalls = 0;
const actualAdapters = Object.fromEntries(actualRegistry.sources.map(source => [source.id, async () => { actualAdapterCalls += 1; return { status: "succeeded" }; }]));
const actualState = await refresh({ permissionRegistry: actualRegistry, sourceIds: actualRegistry.sources.map(source => source.id), adapters: actualAdapters });
assert.equal(actualState.status, "blocked");
assert.equal(actualState.blockedCount, actualRegistry.sources.length);
assert.equal(actualState.attemptedCount, 0);
assert.equal(actualAdapterCalls, 0, "the current all-denied registry must prevent every real adapter invocation");

await assert.rejects(() => runSourceRefresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], requestedSession: "2026-12-28",
  startedAt: "2026-12-28T09:00:00+02:00", adapters: { source_ok: async () => { throw new Error("must not run"); } }
}), /marketSessionDecision/);
await assert.rejects(() => refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], requestedSession: "2026-12-28",
  marketSessionDecision: { ...marketSessionDecision, sessionDate: "2026-12-27" }
}), /exact requested EGX session/);
await assert.rejects(() => refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], requestedSession: "2026-12-28",
  marketSessionDecision: { ...marketSessionDecision, confirmed: false }
}), /exact requested EGX session/);
await assert.rejects(() => refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], requestedSession: "2026-12-28",
  marketSessionDecision: { ...marketSessionDecision, evidenceUrl: "https://example.com/calendar" }
}), /official EGX HTTPS evidence/);
await assert.rejects(() => refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], requestedSession: "2026-12-28",
  startedAt: "2026-12-28T09:00:00+02:00",
  marketSessionDecision: { ...marketSessionDecision, reviewedAt: "2026-12-29" }
}), /review date cannot be after the refresh start or current date/);
await assert.rejects(() => refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], requestedSession: "2027-01-01",
  marketSessionDecision: { ...marketSessionDecision, sessionDate: "2027-01-01", reviewedAt: "2027-01-01" },
  startedAt: "2027-01-02T09:00:00+02:00"
}), /startedAt cannot be in the future/);
await assert.rejects(() => refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], requestedSession: "2026-12-30",
  startedAt: "2026-12-28T09:00:00+02:00",
  marketSessionDecision: { ...marketSessionDecision, sessionDate: "2026-12-30" }
}), /future EGX sessions/);
await assert.rejects(() => refresh({ permissionRegistry, repositoryRoot, sourceIds: ["source_ok", "source_ok"] }), /must be unique/);
await assert.rejects(() => refresh({ permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], requestedSession: "0000-01-01" }), /real YYYY-MM-DD/);
await assert.rejects(() => refresh({ permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], requestedSession: "2026-02-30" }), /real YYYY-MM-DD/);
await assert.rejects(() => refresh({ permissionRegistry: null, sourceIds: ["source_ok"] }));
await assert.rejects(() => refresh({ permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], startedAt: "0000-01-01T09:00:00Z" }), /valid timestamp/);
await assert.rejects(() => refresh({ permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], startedAt: "2026-02-31T09:00:00Z" }), /valid timestamp/);
await assert.rejects(() => refresh({ permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], startedAt: "2026-12-30T24:00:00Z" }), /valid timestamp/);
await assert.rejects(() => refresh({ permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], startedAt: "2026-12-30T09:00:00+15:00" }), /valid timestamp/);
await assert.rejects(() => refresh({ permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], startedAt: "2026-12-30T09:00:00+14:01" }), /valid timestamp/);
const leapDayStart = await refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_ok"], requestedSession: "2024-02-29",
  marketSessionDecision: { ...marketSessionDecision, sessionDate: "2024-02-29", reviewedAt: "2024-02-29" },
  startedAt: "2024-02-29T23:59:59+14:00",
  adapters: { source_ok: async () => ({ status: "succeeded", batchId: "leap-day", asOf: "2024-02-29", recordCount: 1 }) }
});
assert.equal(leapDayStart.status, "success");

console.log("Source refresh orchestration PASS: exact session binding, byte-verified permissions, failure isolation, and explicit admitted-batch archive handoff.");
await rm(repositoryRoot, { recursive: true, force: true });
