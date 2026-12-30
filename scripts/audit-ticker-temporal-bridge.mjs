import { auditTemporalInstrumentIdentity } from "./audit-temporal-instrument-identity.mjs";
import { isValidSourceVerificationRecord } from "./verify-source-document.mjs";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function validDate(value) {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function validTimestamp(value) {
  if (typeof value !== "string" || !TIMESTAMP.test(value)) return false;
  const match = /^(\\d{4}-\\d{2}-\\d{2})T([01]\\d|2[0-3]):([0-5]\\d):([0-5]\\d)(?:\\.\\d+)?(Z|[+-](\\d{2}):([0-5]\\d))$/.exec(value);
  if (!match || !validDate(match[1])) return false;
  if (match[5] !== "Z") {
    const hours = Number(match[6]), minutes = Number(match[7]);
    if (hours > 14 || (hours === 14 && minutes !== 0)) return false;
  }
  return Number.isFinite(Date.parse(value));
}
function activeAt(record, observationDate, asOf) {
  const valid = record.validFrom <= observationDate && (!record.validTo || observationDate < record.validTo);
  const known = Date.parse(record.knownFrom) <= Date.parse(asOf) &&
    (!record.knownTo || Date.parse(asOf) < Date.parse(record.knownTo));
  return valid && known;
}
function findUniqueClaim(records, type, value, observationDate, asOf) {
  const matches = records.filter(record =>
    record.identifierType === type &&
    record.identifierValue.trim().toUpperCase() === value &&
    activeAt(record, observationDate, asOf)
  );
  if (matches.length !== 1) return { ok: false, reason: matches.length ? "ambiguous_temporal_claim" : "missing_temporal_claim" };
  const record = matches[0];
  const verification = record.sourceVerification;
  const validVerification = isValidSourceVerificationRecord(verification, record.sourceUrl) &&
    verification.sha256.toLowerCase() === String(record.sourceDocumentHash || "").replace(/^sha256:/i, "").toLowerCase() &&
    Date.parse(record.knownFrom) >= Date.parse(verification.retrievedAt);
  if (record.evidenceStatus !== "byte_verified_primary" ||
      !/^sha256:[a-f0-9]{64}$/i.test(record.sourceDocumentHash || "") ||
      !validVerification) {
    return { ok: false, reason: "primary_byte_verified_evidence_record_required" };
  }
  return { ok: true, record };
}

/**
 * Binds current-snapshot exact Reuters/ISIN reconciliation to independently
 * evidenced bitemporal claims. A snapshot retrieval date is never promoted to
 * validFrom: the caller must supply an independently supported observationDate.
 */
export function auditTickerTemporalBridge(reconciliation, identityRegister, { observationDate, asOf } = {}) {
  const errors = [];
  if (!reconciliation || !Array.isArray(reconciliation.records)) errors.push("reconciliation.records must be an array");
  if (!identityRegister || !Array.isArray(identityRegister.records)) errors.push("identityRegister.records must be an array");
  if (!validDate(observationDate)) errors.push("observationDate must be an independently evidenced YYYY-MM-DD date");
  if (!validTimestamp(asOf)) errors.push("asOf must be a timezone-aware ISO timestamp");
  if (errors.length) return { ok: false, errors, records: [], summary: { productionEligible: false } };

  const temporalAudit = auditTemporalInstrumentIdentity(identityRegister);
  if (!temporalAudit.ok) {
    return {
      ok: false,
      errors: ["temporal identity register failed validation", ...temporalAudit.errors],
      records: [],
      summary: { productionEligible: false, temporalRegisterRecordCount: identityRegister.records.length }
    };
  }

  const records = reconciliation.records.map(row => {
    if (!row || typeof row !== "object" || row.status !== "verified_exact_reuters_and_isin" || typeof row.reuters_code !== "string" || !row.reuters_code.trim() || typeof row.isin !== "string" || !row.isin.trim()) {
      return { source_ticker: row && typeof row === "object" ? row.source_ticker ?? null : null, status: "blocked_current_snapshot_reconciliation", reason: row && typeof row === "object" ? row.status || "missing_reconciliation_status" : "malformed_reconciliation_row", instrument_id: null };
    }
    const ticker = findUniqueClaim(identityRegister.records, "reuters_code", row.reuters_code.trim().toUpperCase(), observationDate, asOf);
    const isin = findUniqueClaim(identityRegister.records, "isin", row.isin.trim().toUpperCase(), observationDate, asOf);
    if (!ticker.ok || !isin.ok) {
      return {
        source_ticker: row.source_ticker,
        reuters_code: row.reuters_code,
        isin: row.isin,
        status: "blocked_temporal_identity",
        reason: !ticker.ok ? "reuters_code:" + ticker.reason : "isin:" + isin.reason,
        instrument_id: null
      };
    }
    if (ticker.record.instrumentId !== isin.record.instrumentId) {
      return { source_ticker: row.source_ticker, reuters_code: row.reuters_code, isin: row.isin, status: "blocked_identifier_pair_mismatch", reason: "Reuters code and ISIN resolve to different canonical instruments", instrument_id: null };
    }
    return {
      source_ticker: row.source_ticker,
      reuters_code: row.reuters_code,
      isin: row.isin,
      status: "temporal_identity_bound_research_only",
      instrument_id: ticker.record.instrumentId,
      ticker_record_id: ticker.record.recordId,
      isin_record_id: isin.record.recordId,
      observation_date: observationDate,
      knowledge_as_of: asOf,
      production_eligible: false
    };
  });
  return {
    ok: true,
    errors: [],
    records,
    summary: {
      reconciliationRecordCount: records.length,
      temporallyBoundResearchOnly: records.filter(row => row.status === "temporal_identity_bound_research_only").length,
      blocked: records.filter(row => row.status !== "temporal_identity_bound_research_only").length,
      productionEligible: false
    }
  };
}
