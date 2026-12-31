/**
 * Provider-neutral adapter result contract.
 * Adapters normalize observations but never make admission, rights, or archive decisions.
 * This validator is deterministic and performs no I/O.
 */
const DATE = /^\\d{4}-\\d{2}-\\d{2}$/;
const TIMESTAMP = /^(\\d{4}-\\d{2}-\\d{2})T(\\d{2}):(\\d{2}):(\\d{2})(?:\\.\\d+)?(Z|([+-])(\\d{2}):(\\d{2}))$/;
function validDate(value) {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}
function validTimestamp(value) {
  if (typeof value !== "string") return false;
  const match = TIMESTAMP.exec(value);
  if (!match || !validDate(match[1])) return false;
  const [, , hour, minute, second, zone, , offsetHour, offsetMinute] = match;
  if (+hour > 23 || +minute > 59 || +second > 59) return false;
  if (zone !== "Z" && (+offsetHour > 14 || +offsetMinute > 59 || (+offsetHour === 14 && +offsetMinute !== 0))) return false;
  return Number.isFinite(Date.parse(value));
}
function hasRawBytes(value) {
  if (typeof value === "string") return value.length > 0;
  return (Buffer.isBuffer(value) || value instanceof Uint8Array) && value.byteLength > 0;
}
/**
 * Metadata-only success remains valid for discovery/health adapters, but only a
 * paired normalized batch + exact raw payload can enter the archive handoff.
 */
export function validateSourceAdapterResult({ sourceId, requestedSession, output }) {
  const errors = [];
  const fail = (code, reason) => ({ ok: false, code, reason, errors });
  if (typeof sourceId !== "string" || !sourceId.trim()) {
    errors.push("source_id_must_be_non_empty");
    return fail("INVALID_SOURCE_ID", errors[0]);
  }
  if (!validDate(requestedSession)) {
    errors.push("requested_session_must_be_a_real_gregorian_date");
    return fail("INVALID_REQUESTED_SESSION", errors[0]);
  }
  if (!output || typeof output !== "object" || Array.isArray(output)) {
    errors.push("adapter_result_must_be_an_object");
    return fail("INVALID_ADAPTER_RESULT", errors[0]);
  }
  if (!["succeeded", "partial", "failed"].includes(output.status)) {
    errors.push("adapter_status_must_be_succeeded_partial_or_failed");
    return fail("INVALID_ADAPTER_STATUS", errors[0]);
  }
  if (output.status === "succeeded") {
    if (typeof output.batchId !== "string" || !output.batchId.trim()) errors.push("successful_result_requires_batch_id");
    if (!validDate(output.asOf)) errors.push("successful_result_requires_valid_as_of_session");
    if (!Number.isSafeInteger(output.recordCount) || output.recordCount < 0) errors.push("successful_result_requires_non_negative_record_count");
  }
  if (output.status !== "failed" && output.asOf !== undefined && output.asOf !== null &&
      (!validDate(output.asOf) || output.asOf !== requestedSession)) errors.push("adapter_result_session_mismatch");
  const hasBatch = output.batch !== undefined && output.batch !== null;
  const hasPayload = output.rawPayload !== undefined && output.rawPayload !== null;
  if (hasBatch !== hasPayload) errors.push("normalized_batch_and_exact_raw_payload_must_be_supplied_together");
  if (hasBatch && hasPayload) {
    if (!output.batch || typeof output.batch !== "object" || Array.isArray(output.batch)) {
      errors.push("normalized_batch_must_be_an_object");
    } else {
      if (output.batch.sourceId !== sourceId) errors.push("normalized_batch_source_id_mismatch");
      if (output.batch.sessionDate !== requestedSession) errors.push("normalized_batch_session_date_mismatch");
      if (!validTimestamp(output.batch.retrievedAt)) errors.push("normalized_batch_retrieved_at_must_be_timezone_aware");
      if (!Array.isArray(output.batch.instruments) || output.batch.instruments.length === 0) {
        errors.push("normalized_batch_requires_non_empty_instruments");
      } else if (Number.isSafeInteger(output.recordCount) && output.recordCount !== output.batch.instruments.length) {
        errors.push("record_count_must_match_normalized_instrument_count");
      }
    }
    if (!hasRawBytes(output.rawPayload)) errors.push("raw_payload_must_contain_non_empty_original_bytes");
    if (typeof output.batchId !== "string" || !output.batchId.trim()) errors.push("normalized_batch_requires_batch_id");
    if (output.asOf !== requestedSession) errors.push("normalized_batch_as_of_must_match_requested_session");
  }
  if (errors.length) return fail("ADAPTER_RESULT_CONTRACT_VIOLATION", errors[0]);
  return {
    ok: true, code: "ADAPTER_RESULT_VALID", reason: null, errors: [],
    summary: {
      status: output.status, sourceId, requestedSession,
      batchId: typeof output.batchId === "string" ? output.batchId : null,
      asOf: typeof output.asOf === "string" ? output.asOf : null,
      recordCount: Number.isSafeInteger(output.recordCount) ? output.recordCount : null,
      normalizedBatchPresent: hasBatch, rawPayloadPresent: hasPayload
    }
  };
}
