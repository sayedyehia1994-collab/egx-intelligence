import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runSourceRefresh, REQUIRED_REFRESH_USES } from "./source-refresh-orchestrator.mjs";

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
    approvedSource("source_reported_failure"),
    approvedSource("source_partial"),
    approvedSource("source_empty_partial"),
    approvedSource("source_partial_wrong_session"),
    approvedSource("source_not_configured"),
    approvedSource("source_empty_result"),
    approvedSource("source_zero_record_success"),
    approvedSource("source_incomplete_success"),
    approvedSource("toString"),
    { id: "source_blocked", name: "source_blocked", class: "third_party_market_data", reason: "No permission is on file for this synthetic source, so it remains closed.", approval: null, uses: { collect: "denied", store: "denied", process: "denied", display: "denied", redistribute: "denied" } }
  ]
};

assert.deepEqual(REQUIRED_REFRESH_USES, ["collect", "store", "process"]);
let blockedAdapterCalled = false;
let partialAdapterCalled = false;
const report = await refresh({
  permissionRegistry,
  repositoryRoot,
  sourceIds: ["source_ok", "source_blocked", "source_failure", "source_reported_failure", "source_partial", "source_empty_partial", "source_not_configured", "unknown_source", "source_empty_result", "source_incomplete_success", "source_zero_record_success"],
  requestedSession: "2026-12-28",
  startedAt: "2026-12-29T09:00:00+02:00",
  adapters: {
    source_ok: async () => ({ status: "succeeded", batchId: "batch-1", asOf: "2026-12-28", recordCount: 12, rawPayload: "must not be copied into the report" }),
    source_blocked: async () => { blockedAdapterCalled = true; return { status: "succeeded" }; },
    source_failure: async () => { const error = new Error("provider unavailable"); error.code = "NETWORK_TIMEOUT"; throw error; },
    source_reported_failure: async () => ({ status: "failed", batchId: "must-not-look-successful", asOf: "2026-12-28", recordCount: 99, error: { code: "REMOTE_REJECTED" } }),
    source_partial: async () => { partialAdapterCalled = true; return { status: "partial", batchId: "partial-batch", asOf: "2026-12-28", recordCount: 4 }; },
    source_empty_partial: async () => ({ status: "partial", batchId: "empty-partial", asOf: "2026-12-28", recordCount: 0 }),
    source_empty_result: async () => undefined,
    source_zero_record_success: async () => ({ status: "succeeded", batchId: "empty-batch", asOf: "2026-12-28", recordCount: 0 }),
    source_incomplete_success: async () => ({ status: "succeeded", batchId: "batch-without-session-or-count" })
  }
});
assert.equal(report.status, "partial", "one successful source must survive other blocked or failed sources");
assert.equal(report.complete, false, "partial coverage must never be reported as a complete refresh");
assert.deepEqual(report.dataAdmission, {
  status: "not_evaluated", admitted: false,
  reason: "source refresh orchestration does not validate or admit market-data batches"
}, "a successful provider refresh must never imply market-data admission");
assert.equal(report.results.find(x => x.sourceId === "source_ok").dataAdmitted, false);
assert.equal(report.results.find(x => x.sourceId === "source_ok").admissionStatus, "not_evaluated");
assert.equal(report.sourceCount, 11);
assert.equal(report.attemptedCount, 8);
assert.equal(report.succeededCount, 1);
assert.equal(report.partialCount, 1);
assert.equal(report.failedCount, 6);
assert.equal(report.blockedCount, 2);
assert.equal(report.notConfiguredCount, 1);
assert.equal(blockedAdapterCalled, false, "a denied source must never invoke its adapter");
assert.equal(partialAdapterCalled, true, "a later source must still run after an earlier source fails");
assert.equal(report.results.find(x => x.sourceId === "source_failure").errorCode, "NETWORK_TIMEOUT");
const reportedFailure = report.results.find(x => x.sourceId === "source_reported_failure");
assert.equal(reportedFailure.status, "failed");
assert.equal(reportedFailure.errorCode, "REMOTE_REJECTED");
assert.equal(reportedFailure.batchId, null, "failed provider results must not expose a success-shaped batch ID");
assert.equal(reportedFailure.asOf, null, "failed provider results must not expose a success-shaped session date");
assert.equal(reportedFailure.recordCount, null, "failed provider results must not expose a success-shaped record count");
assert.equal(report.results.find(x => x.sourceId === "source_blocked").status, "blocked");
assert.equal(report.results.find(x => x.sourceId === "unknown_source").status, "blocked");
assert.equal(report.results.find(x => x.sourceId === "source_not_configured").status, "not_configured");
assert.equal(report.results.find(x => x.sourceId === "source_empty_result").reason, "invalid_adapter_result");
assert.equal(report.results.find(x => x.sourceId === "source_empty_partial").errorCode, "INCOMPLETE_OR_UNQUANTIFIED_PARTIAL_RESULT");

assert.equal(report.results.find(x => x.sourceId === "source_incomplete_success").reason, "incomplete_or_empty_success_result");
const untraceablePartial = await refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_partial"],
  adapters: { source_partial: async () => ({ status: "partial", recordCount: 4 }) }
});
assert.equal(untraceablePartial.status, "failed");
assert.equal(untraceablePartial.results[0].errorCode, "INCOMPLETE_OR_UNQUANTIFIED_PARTIAL_RESULT",
  "partial batches require a batch ID, exact session date and positive record count");
assert.equal(report.results.find(x => x.sourceId === "source_zero_record_success").reason, "incomplete_or_empty_success_result",
  "A provider cannot report a successful refresh with zero market-data records.");
assert.equal(report.results.find(x => x.sourceId === "source_empty_partial").reason, "incomplete_or_unquantified_partial_result",
  "A partial refresh must report a positive, measurable number of received records.");

// An adapter cannot silently substitute a different session for the one requested.
const wrongSession = await refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_ok"],
  requestedSession: "2026-12-28",
  adapters: { source_ok: async () => ({ status: "succeeded", batchId: "wrong-session", asOf: "2026-12-27", recordCount: 12 }) }
});
assert.equal(wrongSession.status, "failed");
assert.equal(wrongSession.succeededCount, 0);
assert.equal(wrongSession.failedCount, 1);
assert.equal(wrongSession.results[0].errorCode, "REQUESTED_SESSION_MISMATCH");

const wrongPartialSession = await refresh({
  permissionRegistry, repositoryRoot, sourceIds: ["source_partial_wrong_session"],
  requestedSession: "2026-12-28",
  adapters: { source_partial_wrong_session: async () => ({ status: "partial", batchId: "wrong-partial", asOf: "2026-12-27", recordCount: 4 }) }
});
assert.equal(wrongPartialSession.status, "failed");
assert.equal(wrongPartialSession.partialCount, 0);
assert.equal(wrongPartialSession.failedCount, 1);
assert.equal(wrongPartialSession.results[0].errorCode, "REQUESTED_SESSION_MISMATCH");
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

// Inherited object properties are not registered provider adapters.
let inheritedAdapterCalled = false;
const inheritedAdapters = Object.create({ toString: async () => { inheritedAdapterCalled = true; return { status: "succeeded", batchId: "implicit", asOf: "2026-12-28", recordCount: 1 }; } });
const inheritedAdapter = await refresh({ permissionRegistry, repositoryRoot, sourceIds: ["toString"], adapters: inheritedAdapters });
assert.equal(inheritedAdapter.status, "not_configured");
assert.equal(inheritedAdapter.results[0].reason, "no_adapter_registered");
assert.equal(inheritedAdapterCalled, false, "prototype methods must never be invoked as registered adapters");

// Accessor properties are not adapter registrations; resolving one must not execute its getter.
let adapterGetterCalled = false;
const accessorAdapters = {};
Object.defineProperty(accessorAdapters, "toString", { enumerable: true, get() { adapterGetterCalled = true; return async () => ({ status: "succeeded", batchId: "getter", asOf: "2026-12-28", recordCount: 1 }); } });
const accessorAdapter = await refresh({ permissionRegistry, repositoryRoot, sourceIds: ["toString"], adapters: accessorAdapters });
assert.equal(accessorAdapter.status, "not_configured");
assert.equal(accessorAdapter.results[0].reason, "no_adapter_registered");
assert.equal(adapterGetterCalled, false, "adapter lookup must not execute accessor getters");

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

console.log("Source refresh orchestration PASS: exact requested-session binding, strict timestamp validation, byte-verified permission isolation, partial status and failure isolation.");
await rm(repositoryRoot, { recursive: true, force: true });
