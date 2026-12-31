import { decide, validateRegistry } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistry } from "./audit-source-permission-evidence.mjs";
import { createRightsGatedMarketSessionArchiveHandoff } from "./rights-gated-market-session-handoff.mjs";
import { validateSourceAdapterResult } from "./source-adapter-contract.mjs";
import { selectBestSourcePerField } from "./field-level-source-selection.mjs";
import { buildDailyRefreshEvidenceSummary } from "./daily-refresh-evidence-summary.mjs";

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
export function verifyFieldObservationAgainstBatch(observation, batch, sourceId, requestedSession) {
  const reject = reason => ({ ok: false, reason });
  if (!observation || typeof observation !== "object" || Array.isArray(observation)) return reject("field_observation_must_be_an_object");
  if (observation.sourceId !== sourceId) return reject("field_observation_source_mismatch");
  if (observation.sessionDate !== requestedSession) return reject("field_observation_session_mismatch");
  if (!["open", "high", "low", "close", "volume"].includes(observation.field)) return reject("unsupported_market_field");
  if ((!observation.ticker || typeof observation.ticker !== "string") &&
      (!observation.instrumentId || typeof observation.instrumentId !== "string")) {
    return reject("field_observation_instrument_identity_required");
  }
  const instruments = Array.isArray(batch?.instruments) ? batch.instruments : [];
  const instrument = instruments.find(item => {
    const tickerMatches = !observation.ticker ||
      item.ticker === observation.ticker || item.reutersCode === observation.ticker;
    const idMatches = !observation.instrumentId || item.instrumentId === observation.instrumentId;
    return tickerMatches && idMatches;
  });
  if (!instrument) return reject("field_observation_instrument_identity_mismatch");
  const bar = Array.isArray(instrument.bars)
    ? instrument.bars.find(item => item.date === requestedSession)
    : null;
  if (!bar || !Object.prototype.hasOwnProperty.call(bar, observation.field)) return reject("field_observation_session_bar_missing");
  if (typeof observation.value !== "number" || !Number.isFinite(observation.value) ||
      observation.value !== bar[observation.field]) return reject("field_observation_value_does_not_match_admitted_batch");
  if (!validTimestamp(observation.observedAt)) {
    return reject("field_observation_timestamp_must_be_valid_timezone_aware");
  }
  if (!validTimestamp(batch.retrievedAt) ||
      Date.parse(observation.observedAt) > Date.parse(batch.retrievedAt)) {
    return reject("field_observation_timestamp_after_batch_retrieval");
  }
  return {
    ok: true,
    observation: {
      ...observation,
      ticker: instrument.reutersCode ?? instrument.ticker ?? observation.ticker ?? null,
      instrumentId: instrument.instrumentId ?? observation.instrumentId ?? null,
      currency: batch.currency,
      adjustmentBasis: batch.adjustmentBasis
    }
  };

}

export function buildUnifiedFieldBatch(fieldSelection, sessionDate, sourceResults = []) {
  if (!fieldSelection || fieldSelection.status !== "evaluated" ||
      !fieldSelection.instruments || typeof fieldSelection.instruments !== "object") return null;
  const instruments = [];
  const rejectedInstruments = [];
  const sourceIds = new Set();
  const archiveRecords = Object.fromEntries(sourceResults
    .filter(result => result?.dataAdmitted === true && typeof result.sourceId === "string" &&
      typeof result.archiveRecordId === "string" && result.archiveRecordId.trim())
    .map(result => [result.sourceId, result.archiveRecordId]));
  for (const [instrumentKey, group] of Object.entries(fieldSelection.instruments)) {
    const selections = group?.selections;
    if (!selections || typeof selections !== "object") continue;
    const fields = Object.entries(selections);
    if (fields.length === 0) continue;
    const bar = { date: sessionDate };
    const fieldProvenance = {};
    let ticker = null;
    let instrumentId = null;
    let currency = null;
    let adjustmentBasis = null;
    const instrumentSourceIds = new Set();
    const basisErrors = [];
    const archiveErrors = [];
    for (const [field, selected] of fields) {
      if (!["open", "high", "low", "close", "volume"].includes(field)) continue;
      if (ticker && selected.ticker && ticker !== selected.ticker) {
        throw new TypeError("selected fields disagree on canonical ticker identity");
      }
      if (instrumentId && selected.instrumentId && instrumentId !== selected.instrumentId) {
        throw new TypeError("selected fields disagree on canonical instrument identity");
      }
      if (currency && currency !== selected.currency) basisErrors.push("currency_mismatch_across_selected_fields");
      if (adjustmentBasis && adjustmentBasis !== selected.adjustmentBasis) basisErrors.push("adjustment_basis_mismatch_across_selected_fields");
      ticker ??= selected.ticker ?? null;
      instrumentId ??= selected.instrumentId ?? null;
      currency ??= selected.currency ?? null;
      adjustmentBasis ??= selected.adjustmentBasis ?? null;
      bar[field] = selected.value;
      instrumentSourceIds.add(selected.sourceId);
      if (typeof archiveRecords[selected.sourceId] !== "string" || !archiveRecords[selected.sourceId].trim()) {
        archiveErrors.push("archive_record_missing_for_selected_source:" + selected.sourceId);
      }
      fieldProvenance[field] = {
        sourceId: selected.sourceId,
        score: selected.score,
        scoreComponents: selected.scoreComponents,
        observedAt: selected.observedAt,
        conflict: selected.conflict,
        conflictingSourceIds: selected.conflictingSourceIds,
        candidates: selected.candidates
      };
    }
    if (basisErrors.length > 0 || archiveErrors.length > 0) {
      rejectedInstruments.push({ instrumentKey, reasons: [...new Set([...basisErrors, ...archiveErrors])] });
      continue;
    }
    if (Object.keys(fieldProvenance).length > 0) {
      for (const sourceId of instrumentSourceIds) sourceIds.add(sourceId);
      instruments.push({
        instrumentKey,
        ticker,
        instrumentId: instrumentId ?? instrumentKey,
        currency,
        adjustmentBasis,
        bars: [bar],
        fieldProvenance
      });
    }
  }
  instruments.sort((a, b) => {
    const left = String(a.ticker ?? a.instrumentId);
    const right = String(b.ticker ?? b.instrumentId);
    return left === right ? 0 : left < right ? -1 : 1;
  });
  return {
    schemaVersion: "1.0.0",
    sessionDate,
    status: instruments.length > 0 ? "derived_unarchived" : "blocked",
    rejectedInstruments,
    sourceIds: [...sourceIds].sort(),
    archiveRecords,
    instruments
  };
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
  archiveHandoff = null,
  requestedSession = null,
  marketSessionDecision,
  now = new Date(),
  startedAt = now.toISOString(),
  repositoryRoot = process.cwd()
}) {
  validateRegistry(permissionRegistry);
  if (archiveHandoff !== null && (!archiveHandoff || typeof archiveHandoff !== "object" || Array.isArray(archiveHandoff))) throw new TypeError("archiveHandoff must be an independently configured object");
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
  // The orchestrator owns the admission/archive implementation. Callers and
  // provider adapters cannot inject a callback that simply claims "admitted".
  const admitAndArchive = archiveHandoff === null ? null : createRightsGatedMarketSessionArchiveHandoff({
    ...archiveHandoff,
    repositoryRoot,
    now: () => now
  });

  const results = [];
  const admittedFieldObservations = [];
  const fieldObservationRejections = [];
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

    const adapter = adapters[sourceId];
    if (typeof adapter !== "function") {
      results.push({ sourceId, status: "not_configured", reason: "no_adapter_registered", permissionChecks });
      continue;
    }

    try {
      const output = await adapter({ sourceId, requestedSession });
      const contract = validateSourceAdapterResult({ sourceId, requestedSession, output });
      if (!contract.ok) {
        results.push({
          sourceId,
          status: "failed",
          reason: contract.reason,
          errorCode: contract.code,
          contractErrors: contract.errors,
          permissionChecks
        });
        continue;
      }
      const adapterStatus = output.status;
      let dataAdmitted = false;
      let admissionStatus = "not_evaluated";
      let admissionReason = adapterStatus === "failed" ? "adapter_reported_failure" : null;
      let archiveRecordId = null;
      if (adapterStatus === "succeeded" && output.batch !== undefined && output.rawPayload !== undefined && admitAndArchive) {
        try {
          const admissionResult = await admitAndArchive({
            sourceId,
            requestedSession,
            batch: output.batch,
            rawPayload: output.rawPayload,
            marketSessionDecision,
            permissionRegistry,
            permissionChecks
          });
          if (admissionResult?.admitted === true && typeof admissionResult.recordId === "string" && admissionResult.recordId.trim()) {
            dataAdmitted = true;
            admissionStatus = "admitted";
            archiveRecordId = admissionResult.recordId;
            if (Array.isArray(output.fieldObservations)) {
              for (const observation of output.fieldObservations) {
                const verification = verifyFieldObservationAgainstBatch(observation, output.batch, sourceId, requestedSession);
                if (!verification.ok) {
                  fieldObservationRejections.push({
                    sourceId,
                    ticker: observation?.ticker ?? null,
                    instrumentId: observation?.instrumentId ?? null,
                    field: observation?.field ?? null,
                    reasons: [verification.reason]
                  });
                } else {
                  admittedFieldObservations.push(verification.observation);
                }
              }
            }
          } else {
            admissionStatus = typeof admissionResult?.status === "string" ? admissionResult.status : "blocked";
            admissionReason = typeof admissionResult?.reason === "string" ? admissionResult.reason : "market_batch_not_admitted_or_archived";
          }
        } catch (error) {
          admissionStatus = "failed";
          admissionReason = "admission_or_archive_failed";
        }
      } else if (adapterStatus === "succeeded" && output.batch !== undefined && output.rawPayload !== undefined) {
        admissionReason = "admission_archive_handoff_not_configured";
      }
      results.push({
        sourceId,
        status: adapterStatus,
        dataAdmitted,
        admissionStatus,
        admissionReason,
        archiveRecordId,
        reason: adapterStatus === "failed" ? "adapter_reported_failure" : null,
        errorCode: adapterStatus === "failed" ? safeErrorCode(output?.error) : null,
        batchId: typeof output?.batchId === "string" ? output.batchId : null,
        asOf: typeof output?.asOf === "string" ? output.asOf : null,
        recordCount: Number.isSafeInteger(output?.recordCount) && output.recordCount >= 0 ? output.recordCount : null,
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

  let fieldSelection = {
    status: "not_evaluated",
    reason: "no admitted source supplied eligible field observations",
    selectedFieldCount: 0,
    selectedInstrumentCount: 0,
    selections: {},
    instruments: {},
    rejected: [...fieldObservationRejections]
  };
  if (admittedFieldObservations.length > 0) {
    try {
      const selected = selectBestSourcePerField({
        observations: admittedFieldObservations,
        sessionDate: requestedSession,
        now: now.getTime()
      });
      fieldSelection = { status: "evaluated", ...selected, rejected: [...selected.rejected, ...fieldObservationRejections] };
    } catch (error) {
      fieldSelection = { ...fieldSelection, status: "failed", reason: "field_selection_failed" };
    }
  }

  const unifiedBatch = buildUnifiedFieldBatch(fieldSelection, requestedSession, results);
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

  const admissionAttempts = results.filter(result => result.admissionStatus && result.admissionStatus !== "not_evaluated");
  const admittedCount = admissionAttempts.filter(result => result.dataAdmitted === true).length;
  const dataAdmission = {
    status: admissionAttempts.length === 0 ? "not_evaluated" :
      admittedCount === admissionAttempts.length ? "admitted" :
      admittedCount > 0 ? "partial" : "blocked",
    admitted: admissionAttempts.length > 0 && admittedCount === admissionAttempts.length,
    attemptedCount: admissionAttempts.length,
    admittedCount,
    blockedCount: admissionAttempts.length - admittedCount,
    reason: admissionAttempts.length === 0 ? "no normalized batch was submitted to the admission/archive handoff" : null
  };

  const completedAt = new Date().toISOString();
  const refreshReport = {
    schemaVersion: "1.0.0",
    status,
    requestedSession,
    startedAt,
    completedAt,
    sourceCount: results.length,
    attemptedCount: succeededCount + partialCount + failedCount,
    succeededCount,
    partialCount,
    failedCount,
    blockedCount,
    notConfiguredCount,
    complete: status === "success",
    dataAdmission,
    fieldSelection,
    unifiedBatch,
    results
  };
  return {
    ...refreshReport,
    evidenceSummary: buildDailyRefreshEvidenceSummary({ refreshReport })
  };
}
