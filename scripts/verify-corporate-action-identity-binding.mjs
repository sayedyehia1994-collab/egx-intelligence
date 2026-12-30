#!/usr/bin/env node
function isValidTimestamp(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(?:\.\d+)?(Z|[+-](\d{2}):([0-5]\d))$/.exec(value);
  if (!match) return false;
  const date = new Date(match[1] + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== match[1]) return false;
  if (match[5] !== "Z") {
    const hours = Number(match[6]), minutes = Number(match[7]);
    if (hours > 14 || (hours === 14 && minutes !== 0)) return false;
  }
  return Number.isFinite(Date.parse(value));
}

/**
 * Fail-closed bridge between a corporate action and the bitemporal instrument
 * identity ledger. A successful result verifies the mapping and retained bytes
 * only; event admission, source-content review, and price-basis approval remain
 * independent gates.
 */
import { resolveInstrumentIdentity } from "./validate-temporal-instrument-identity.mjs";

export function verifyCorporateActionIdentityBinding({ event, ledger, evidenceVerification }) {
  const errors = [];
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    return { status: "INVALID_EVENT", identityBindingVerified: false, eventAdmissionEligible: false, errors: ["event must be an object"] };
  }
  for (const field of ["reutersCode", "effectiveSession", "decisionAt", "instrumentId"]) {
    if (typeof event[field] !== "string" || !event[field].trim()) errors.push("missing_or_invalid_" + field);
  }
  if (errors.length) return { status: "INVALID_EVENT_BINDING_INPUT", identityBindingVerified: false, eventAdmissionEligible: false, errors };

  let resolution;
  try {
    resolution = resolveInstrumentIdentity(ledger, {
      reutersCode: event.reutersCode,
      sessionDate: event.effectiveSession,
      decisionAt: event.decisionAt
    });
  } catch (error) {
    return {
      status: "INVALID_TEMPORAL_IDENTITY_LEDGER",
      identityBindingVerified: false,
      eventAdmissionEligible: false,
      errors: [error.message]
    };
  }
  if (!resolution.identityResolved) {
    return {
      status: resolution.status,
      identityBindingVerified: false,
      eventAdmissionEligible: false,
      errors: [resolution.reason],
      resolution
    };
  }

  const expectedInstrumentId = "EGX:" + resolution.canonical_instrument_id;
  if (event.instrumentId !== expectedInstrumentId) {
    return {
      status: "CANONICAL_INSTRUMENT_MISMATCH",
      identityBindingVerified: false,
      eventAdmissionEligible: false,
      errors: ["event instrumentId does not match the bitemporal identity resolved for its effective session and decision timestamp"],
      expectedInstrumentId,
      suppliedInstrumentId: event.instrumentId,
      resolution
    };
  }

  const evidence = resolution.evidence;
  const verification = Array.isArray(evidenceVerification?.records)
    ? evidenceVerification.records.find(item => item.record_id === resolution.identity_record_id)
    : null;
  const verifiedAt = evidenceVerification?.verified_at;
  const validVerificationTimestamp = isValidTimestamp(verifiedAt);
  if (!verification || verification.verified !== true ||
      verification.source_url !== evidence.source_url ||
      typeof verification.sha256 !== "string" ||
      verification.sha256.toLowerCase() !== evidence.capture_sha256.toLowerCase() ||
      evidenceVerification.verification_method !== "sha256_of_retained_original_bytes" ||
      !validVerificationTimestamp ||
      Date.parse(verifiedAt) < Date.parse(evidence.captured_at)) {
    return {
      status: "IDENTITY_EVIDENCE_NOT_VERIFIED",
      identityBindingVerified: false,
      eventAdmissionEligible: false,
      errors: ["the resolved identity record lacks a matching successful retained-byte verification"],
      identityRecordId: resolution.identity_record_id,
      resolution
    };
  }

  return {
    status: "IDENTITY_BINDING_BYTE_VERIFIED_PENDING_EVENT_REVIEW",
    identityBindingVerified: true,
    eventAdmissionEligible: false,
    identityRecordId: resolution.identity_record_id,
    canonicalInstrumentId: resolution.canonical_instrument_id,
    reutersCode: resolution.reuters_code,
    effectiveSession: resolution.session_date,
    decisionAt: resolution.decision_at,
    identityEvidence: {
      sourceUrl: evidence.source_url,
      captureSha256: evidence.capture_sha256,
      verifiedAt
    },
    errors: [],
    reason: "Identity mapping and retained evidence bytes are verified. Corporate-event source-content review, event terms, effective-session confirmation, vendor price-basis reconciliation, and source-use permissions remain separate admission gates."
  };
}
