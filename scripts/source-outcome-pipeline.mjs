/**
 * Bridges orchestration results to versioned outcome contracts.
 * This module does not persist data, grant permissions, evaluate admission,
 * or publish a market session. Publication records require an explicit receipt.
 */
const REFRESH_STATUSES = new Set(["blocked", "not_configured", "succeeded", "partial", "failed"]);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function requiredString(value, label) {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(label + " must be a non-empty string");
  return value;
}
function validDate(value) {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const [y,m,d] = value.split("-").map(Number);
  if (y < 1 || m < 1 || m > 12) return false;
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  return d >= 1 && d <= [31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
}
function validTimestamp(value) {
  if (typeof value !== "string" || !TIMESTAMP.test(value) || !validDate(value.slice(0,10))) return false;
  return Number.isFinite(Date.parse(value));
}

/** Convert each source result into the exact source-refresh-outcome contract. */
export function toSourceRefreshOutcomeRecords(report, { runIdPrefix, retrievedAt = report?.completedAt } = {}) {
  requiredString(runIdPrefix, "runIdPrefix");
  if (!report || typeof report !== "object" || !Array.isArray(report.results) ||
      !validDate(report.requestedSession) || !validTimestamp(retrievedAt)) {
    throw new TypeError("a valid refresh report, requested session and retrieval timestamp are required");
  }
  return report.results.map((result, index) => {
    const sourceId = requiredString(result.sourceId, "refresh result sourceId");
    if (!REFRESH_STATUSES.has(result.status)) throw new TypeError("unknown refresh status for " + sourceId);
    const permissionChecks = Array.isArray(result.permissionChecks) ? result.permissionChecks.map(check => {
      const decision = check.decision ?? (check.allowed === true ? "approved" : check.allowed === false ? "denied" : null);
      if (!["collect", "store", "process"].includes(check.use) ||
          !["approved", "denied", "prohibited"].includes(decision) ||
          typeof check.code !== "string" || !check.code) {
        throw new TypeError("invalid permission check for " + sourceId);
      }
      return { use: check.use, decision, code: check.code };
    }) : [];
    const adapterInvoked = !["blocked", "not_configured"].includes(result.status);
    const batchId = typeof result.batchId === "string" && result.batchId.trim() ? result.batchId : null;
    const recordCount = Number.isSafeInteger(result.recordCount) && result.recordCount >= 0 ? result.recordCount : null;
    const failureReason = result.status === "failed"
      ? requiredString(result.reason || result.errorCode || "adapter_failed", "failure reason")
      : result.status === "blocked" || result.status === "not_configured"
        ? requiredString(result.reason || "refresh_not_attempted", "blocked refresh reason")
        : null;
    return {
      schemaVersion: "1.0.0",
      sourceId,
      asOf: report.requestedSession,
      retrievedAt,
      runId: runIdPrefix + "-" + String(index + 1).padStart(3, "0"),
      status: result.status,
      adapterInvoked,
      batchId: result.status === "succeeded" ? requiredString(batchId, "successful refresh batchId") : batchId,
      recordCount: result.status === "succeeded" && recordCount === null
        ? (() => { throw new TypeError("successful refresh recordCount must be a non-negative safe integer"); })()
        : recordCount,
      failureReason,
      permissionChecks,
      dataAdmission: { status: "not_evaluated", admitted: false }
    };
  });
}


const GATE_GROUPS = [
  ["coverage", /coverage|same_session/],
  ["session", /market_session|session_date|observation_cutoff|decision_timestamp/],
  ["identity", /identity|canonical|requested_instruments|temporal/],
  ["quality", /freshness|quality|snapshot_contract/],
  ["provenance", /provenance|snapshot_|raw_|access_method|source_identity|point_in_time/],
  ["rights", /permission|rights|terms_review|storage|display|redistribution|production_source_approval|research_scope|bounded_query|non_redistribution|source_registry/]
];

function admissionCheckStates(evaluation) {
  const states = { rights: "not_evaluated", provenance: "not_evaluated", session: "not_evaluated", identity: "not_evaluated", quality: "not_evaluated", coverage: "not_assessed" };
  for (const gate of evaluation.gates || []) {
    if (!gate || typeof gate.id !== "string" || typeof gate.passed !== "boolean") throw new TypeError("admission evaluation contains a malformed gate");
    const group = GATE_GROUPS.find(([, pattern]) => pattern.test(gate.id))?.[0];
    if (!group) throw new TypeError("unmapped admission gate: " + gate.id);
    if (!gate.passed) states[group] = "failed";
    else if (states[group] !== "failed") states[group] = "passed";
  }
  return states;
}

/** Translate an admission-gate report without confusing review eligibility with production approval. */
export function toDataAdmissionOutcome({ evaluation, sourceId, asOf, retrievedAt, batchId, runId, mode }) {
  requiredString(sourceId, "sourceId");
  requiredString(batchId, "batchId");
  requiredString(runId, "runId");
  if (!evaluation || typeof evaluation !== "object" || !Array.isArray(evaluation.gates) || !Array.isArray(evaluation.blockers) ||
      !validDate(asOf) || !validTimestamp(retrievedAt) || !["research", "production"].includes(mode)) {
    throw new TypeError("a complete admission evaluation and source/session/batch metadata are required");
  }
  if (evaluation.sourceId !== sourceId) throw new TypeError("admission evaluation sourceId mismatch");
  for (const blocker of evaluation.blockers) {
    if (!blocker || typeof blocker !== "object" || Array.isArray(blocker)) throw new TypeError("admission evaluation contains a malformed blocker");
    requiredString(blocker.gate, "admission blocker gate");
    requiredString(blocker.reason, "admission blocker reason");
  }
  const eligibleResearch = mode === "research" && evaluation.eligibleForResearch === true &&
    evaluation.status === "ELIGIBLE_FOR_BOUNDED_INTERNAL_RESEARCH";
  const eligibleProduction = mode === "production" && evaluation.eligibleForProduction === true &&
    evaluation.productionApprovalGranted === true && evaluation.status === "ELIGIBLE_FOR_PRODUCTION";
  const checks = admissionCheckStates(evaluation);
  const accepted = (eligibleResearch || eligibleProduction) &&
    Object.values(checks).every(value => value === "passed") && evaluation.blockers.length === 0;
  const rejected = evaluation.status === "BLOCKED" || evaluation.blockers.length > 0;
  const status = accepted ? "accepted" : rejected ? "rejected" : "not_evaluated";
  return {
    schemaVersion: "1.0.0", sourceId, asOf, retrievedAt, runId, batchId,
    scope: mode === "research" ? "bounded_internal_research" : "production",
    status, admitted: accepted, checks,
    reasons: rejected ? evaluation.blockers.map(item => String(item.gate) + ":" + String(item.reason)) : []
  };
}

/**
 * A successful publication record can only be built from an accepted admission
 * for the same source/session/batch and an explicit persistence receipt.
 */
export function toPublishedUpdateRun({ admission, publication }) {
  const requiredChecks = ["rights", "provenance", "session", "identity", "quality", "coverage"];
  if (!admission || admission.status !== "accepted" || admission.admitted !== true || admission.scope !== "production" ||
      !admission.checks || requiredChecks.some(key => admission.checks[key] !== "passed") ||
      !Array.isArray(admission.reasons) || admission.reasons.length !== 0 ||
      !validDate(admission.asOf) || !validTimestamp(admission.retrievedAt)) {
    throw new TypeError("publication requires a fully checked, accepted production-scoped data-admission outcome");
  }
  requiredString(admission.sourceId, "admission sourceId");
  requiredString(admission.batchId, "admission batchId");
  requiredString(admission.runId, "admission runId");
  if (!publication || publication.published !== true ||
      publication.sourceId !== admission.sourceId ||
      publication.session !== admission.asOf ||
      publication.batchId !== admission.batchId ||
      !validTimestamp(publication.publishedAt) ||
      (publication.startedAt !== undefined && !validTimestamp(publication.startedAt)) ||
      !Number.isSafeInteger(publication.rowsWritten) || publication.rowsWritten < 0) {
    throw new TypeError("publication receipt must match the accepted source, session and batch");
  }
  return {
    schemaVersion: "1.0.0",
    sourceId: admission.sourceId,
    asOf: admission.asOf,
    retrievedAt: admission.retrievedAt,
    runId: requiredString(publication.runId, "publication runId"),
    status: "success",
    startedAt: publication.startedAt || publication.publishedAt,
    finishedAt: publication.publishedAt,
    session: admission.asOf,
    rowsWritten: publication.rowsWritten,
    failureReason: null
  };
}
