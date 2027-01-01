import { decide, validateRegistry } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistry } from "./audit-source-permission-evidence.mjs";

export const REQUIRED_REFRESH_USES = ["collect", "store", "process"];

function validSessionDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}

function validTimestamp(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match) return false;
  const [, year, month, day, hour, minute, second, zone, offsetHour = "0", offsetMinute = "0"] = match;
  const y = Number(year), m = Number(month), d = Number(day);
  if (y < 1 || m < 1 || m > 12) return false;
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (d < 1 || d > days[m - 1]) return false;
  if (Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) return false;
  if (zone !== "Z" && (Number(offsetHour) > 14 || Number(offsetMinute) > 59 ||
      (Number(offsetHour) === 14 && Number(offsetMinute) !== 0))) return false;
  return Number.isFinite(Date.parse(value));
}

function validateConfirmedSessionDecision(decision, requestedSession, startedAt, now) {
  if (!decision || typeof decision !== "object" || Array.isArray(decision)) {
    throw new TypeError("marketSessionDecision must be a confirmed EGX trading-session decision");
  }
  if (decision.decision !== "confirmed_trading" || decision.confirmed !== true ||
      !validSessionDate(decision.sessionDate) || decision.sessionDate !== requestedSession) {
    throw new TypeError("marketSessionDecision must confirm the exact requested EGX session");
  }
  let evidenceUrl;
  try { evidenceUrl = new URL(decision.evidenceUrl); } catch { evidenceUrl = null; }
  const officialEvidence = evidenceUrl && evidenceUrl.protocol === "https:" &&
    ["egx.com.eg", "www.egx.com.eg", "beta.egx.com.eg"].includes(evidenceUrl.hostname) &&
    !evidenceUrl.username && !evidenceUrl.password && !evidenceUrl.port;
  if (!officialEvidence || typeof decision.reviewer !== "string" || !decision.reviewer.trim() ||
      !validSessionDate(decision.reviewedAt)) {
    throw new TypeError("marketSessionDecision requires official EGX HTTPS evidence, reviewer and valid review date");
  }
  const cairoDate = value => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(value);
    const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return fields.year + "-" + fields.month + "-" + fields.day;
  };
  const startDate = cairoDate(new Date(startedAt));
  const currentDate = cairoDate(now);
  if (Date.parse(startedAt) > now.getTime()) {
    throw new TypeError("refresh startedAt cannot be in the future relative to the execution clock");
  }
  if (decision.sessionDate > startDate || decision.sessionDate > currentDate) {
    throw new TypeError("future EGX sessions cannot be refreshed before their Cairo-local session date");
  }
  if (decision.reviewedAt > startDate || decision.reviewedAt > currentDate) {
    throw new TypeError("marketSessionDecision review date cannot be after the refresh start or current date");
  }
}

function safeErrorCode(error) {
  return typeof error?.code === "string" && /^[A-Z0-9_]{1,64}$/.test(error.code)
    ? error.code
    : "ADAPTER_FAILED";
}

/**
 * Run each configured source independently and sequentially.
 *
 * A denied source is never called. A missing adapter is reported explicitly.
 * An adapter failure is recorded for that source and never aborts later sources.
 * This orchestration layer does not fetch data itself; provider adapters must be
 * separately implemented, rights-approved, and injected by the caller.
 */
export async function runSourceRefresh({
  permissionRegistry,
  sourceIds,
  adapters = {},
  requestedSession = null,
  marketSessionDecision,
  now = new Date(),
  startedAt = now.toISOString(),
  repositoryRoot = process.cwd()
}) {
  validateRegistry(permissionRegistry);
  const permissionEvidence = await verifyApprovalEvidenceRegistry(permissionRegistry, { repositoryRoot });
  if (!permissionEvidence.ok) throw new Error("source_permission_evidence_invalid: " + permissionEvidence.errors.join("; "));
  if (!Array.isArray(sourceIds) || sourceIds.length === 0) {
    throw new TypeError("sourceIds must be a non-empty array");
  }
  if (new Set(sourceIds).size !== sourceIds.length) {
    throw new TypeError("sourceIds must be unique");
  }
  if (requestedSession !== null && !validSessionDate(requestedSession)) {
    throw new TypeError("requestedSession must be a real YYYY-MM-DD date or null");
  }
  if (!validTimestamp(startedAt)) {
    throw new TypeError("startedAt must be a valid timestamp");
  }
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError("now must be a valid Date execution-clock value");
  }
  if (requestedSession === null) {
    throw new TypeError("requestedSession is required for a market-data refresh");
  }
  validateConfirmedSessionDecision(marketSessionDecision, requestedSession, startedAt, now);

  const results = [];
  for (const sourceId of sourceIds) {
    if (typeof sourceId !== "string" || !sourceId.trim()) {
      results.push({ sourceId: null, status: "blocked", reason: "invalid_source_id", permissionChecks: [] });
      continue;
    }

    const permissionChecks = REQUIRED_REFRESH_USES.map(use => decide(permissionRegistry, sourceId, use));
    const denied = permissionChecks.filter(check => !check.allowed);
    if (denied.length > 0) {
      results.push({
        sourceId,
        status: "blocked",
        reason: "required_source_permissions_not_approved",
        permissionChecks
      });
      continue;
    }

    // Only own data properties explicitly containing a function are adapters.
    // Inherited names and accessor properties must not execute during adapter lookup.
    const descriptor = adapters && Object.getOwnPropertyDescriptor(adapters, sourceId);
    const adapter = descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
    if (typeof adapter !== "function") {
      results.push({ sourceId, status: "not_configured", reason: "no_adapter_registered", permissionChecks });
      continue;
    }

    try {
      const output = await adapter({ sourceId, requestedSession });
      if (!output || typeof output !== "object" || Array.isArray(output)) {
        results.push({ sourceId, status: "failed", reason: "invalid_adapter_result", errorCode: "INVALID_ADAPTER_RESULT", permissionChecks });
        continue;
      }
      const adapterStatus = output.status;
      if (!["succeeded", "partial", "failed"].includes(adapterStatus)) {
        results.push({ sourceId, status: "failed", reason: "invalid_adapter_status", errorCode: "INVALID_ADAPTER_STATUS", permissionChecks });
        continue;
      }
      if (adapterStatus === "succeeded" &&
          (typeof output.batchId !== "string" || !output.batchId.trim() ||
           !validSessionDate(output.asOf) ||
           !Number.isSafeInteger(output.recordCount) || output.recordCount <= 0)) {
        results.push({ sourceId, status: "failed", reason: "incomplete_or_empty_success_result", errorCode: "INCOMPLETE_OR_EMPTY_SUCCESS_RESULT", permissionChecks });
        continue;
      }
      if (adapterStatus === "partial" &&
          (typeof output.batchId !== "string" || !output.batchId.trim() ||
           !validSessionDate(output.asOf) ||
           !Number.isSafeInteger(output.recordCount) || output.recordCount <= 0)) {
        results.push({ sourceId, status: "failed", reason: "incomplete_or_unquantified_partial_result", errorCode: "INCOMPLETE_OR_UNQUANTIFIED_PARTIAL_RESULT", permissionChecks });
        continue;
      }
      if (adapterStatus !== "failed" && requestedSession !== null &&
          output.asOf !== undefined && output.asOf !== null && output.asOf !== requestedSession) {
        results.push({ sourceId, status: "failed", reason: "requested_session_mismatch", errorCode: "REQUESTED_SESSION_MISMATCH", permissionChecks });
        continue;
      }
      results.push({
        sourceId,
        status: adapterStatus,
        dataAdmitted: false,
        admissionStatus: "not_evaluated",
        reason: adapterStatus === "failed" ? "adapter_reported_failure" : null,
        errorCode: adapterStatus === "failed" ? safeErrorCode(output?.error) : null,
        // A provider-reported failure must never carry success-shaped batch metadata.
        batchId: adapterStatus === "failed" ? null : (typeof output?.batchId === "string" ? output.batchId : null),
        asOf: adapterStatus === "failed" ? null : (typeof output?.asOf === "string" ? output.asOf : null),
        recordCount: adapterStatus === "failed" ? null : (Number.isSafeInteger(output?.recordCount) && output.recordCount >= 0 ? output.recordCount : null),
        permissionChecks
      });
    } catch (error) {
      results.push({
        sourceId,
        status: "failed",
        reason: "adapter_threw",
        errorCode: safeErrorCode(error),
        permissionChecks
      });
    }
  }

  const count = status => results.filter(result => result.status === status).length;
  const succeededCount = count("succeeded");
  const partialCount = count("partial");
  const failedCount = count("failed");
  const blockedCount = count("blocked");
  const notConfiguredCount = count("not_configured");
  const hasSuccess = succeededCount + partialCount > 0;
  const status = hasSuccess
    ? (partialCount + failedCount + blockedCount + notConfiguredCount > 0 ? "partial" : "success")
    : failedCount > 0
      ? "failed"
      : blockedCount > 0
        ? "blocked"
        : "not_configured";

  return {
    schemaVersion: "1.0.0",
    status,
    requestedSession,
    startedAt,
    completedAt: new Date().toISOString(),
    sourceCount: results.length,
    attemptedCount: succeededCount + partialCount + failedCount,
    succeededCount,
    partialCount,
    failedCount,
    blockedCount,
    notConfiguredCount,
    complete: status === "success",
    dataAdmission: {
      status: "not_evaluated",
      admitted: false,
      reason: "source refresh orchestration does not validate or admit market-data batches"
    },
    results
  };
}
