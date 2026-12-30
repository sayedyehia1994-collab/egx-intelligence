/**
 * Research-only bitemporal instrument identity audit.
 * valid-time describes when an identifier applied in the market.
 * knowledge-time describes when the platform held an evidenced version.
 * Both intervals are half-open: [from, to). This never changes trading eligibility.
 */
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const IDENTIFIER_TYPES = new Set(["reuters_code", "isin", "exchange_code", "ticker_alias"]);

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
function intervalOverlaps(aFrom, aTo, bFrom, bTo) {
  const aEnd = aTo ?? "9999-12-31";
  const bEnd = bTo ?? "9999-12-31";
  return aFrom < bEnd && bFrom < aEnd;
}
function knowledgeOverlaps(aFrom, aTo, bFrom, bTo) {
  const aEnd = aTo ? Date.parse(aTo) : Infinity;
  const bEnd = bTo ? Date.parse(bTo) : Infinity;
  return Date.parse(aFrom) < bEnd && Date.parse(bFrom) < aEnd;
}

export function auditTemporalInstrumentIdentity(register) {
  const errors = [], warnings = [], conflicts = [];
  if (!register || !Array.isArray(register.records)) {
    return { ok: false, errors: ["records must be an array"], warnings, summary: null, conflicts };
  }
  const ids = new Set(), normalized = [];
  for (const [index, record] of register.records.entries()) {
    const label = record?.recordId || "record#" + index;
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      errors.push(label + ": record must be an object");
      continue;
    }
    for (const field of ["recordId", "instrumentId", "identifierType", "identifierValue", "validFrom", "knownFrom", "sourceId", "sourceUrl"]) {
      if (typeof record[field] !== "string" || !record[field].trim()) errors.push(label + ": missing " + field);
    }
    if (typeof record.recordId === "string") {
      if (ids.has(record.recordId)) errors.push(label + ": duplicate recordId");
      ids.add(record.recordId);
    }
    if (!/^EGX:[A-Z0-9._:-]+$/.test(record.instrumentId || "")) errors.push(label + ": instrumentId must be a canonical EGX identifier");
    if (!IDENTIFIER_TYPES.has(record.identifierType)) errors.push(label + ": unsupported identifierType");
    if (!validDate(record.validFrom)) errors.push(label + ": validFrom must be a real YYYY-MM-DD date");
    if (record.validTo !== undefined && record.validTo !== null && (!validDate(record.validTo) || record.validTo <= record.validFrom)) {
      errors.push(label + ": validTo must be after validFrom (half-open interval)");
    }
    if (!validTimestamp(record.knownFrom)) errors.push(label + ": knownFrom must be a timezone-aware ISO timestamp");
    if (record.knownTo !== undefined && record.knownTo !== null &&
        (!validTimestamp(record.knownTo) || !validTimestamp(record.knownFrom) || Date.parse(record.knownTo) <= Date.parse(record.knownFrom))) {
      errors.push(label + ": knownTo must be after knownFrom");
    }
    if (record.sourceUrl) {
      try {
        const url = new URL(record.sourceUrl);
        if (url.protocol !== "https:") errors.push(label + ": sourceUrl must use HTTPS");
      } catch { errors.push(label + ": sourceUrl must be a valid URL"); }
    }
    if (record.evidenceStatus !== "byte_verified_primary") {
      warnings.push(label + ": identity evidence is not byte-verified primary evidence; production identity remains blocked");
    }
    if (!/^sha256:[a-f0-9]{64}$/i.test(record.sourceDocumentHash || "")) {
      warnings.push(label + ": source document hash is absent; evidence bytes have not been independently bound");
    }
    normalized.push(record);
  }

  for (let i = 0; i < normalized.length; i++) {
    for (let j = i + 1; j < normalized.length; j++) {
      const a = normalized[i], b = normalized[j];
      if (a.identifierType !== b.identifierType || a.identifierValue !== b.identifierValue || a.instrumentId === b.instrumentId) continue;
      if (validDate(a.validFrom) && validDate(b.validFrom) &&
          intervalOverlaps(a.validFrom, a.validTo, b.validFrom, b.validTo) &&
          validTimestamp(a.knownFrom) && validTimestamp(b.knownFrom) &&
          knowledgeOverlaps(a.knownFrom, a.knownTo, b.knownFrom, b.knownTo)) {
        conflicts.push({
          identifierType: a.identifierType,
          identifierValue: a.identifierValue,
          instrumentIds: [a.instrumentId, b.instrumentId],
          recordIds: [a.recordId, b.recordId],
          reason: "same_identifier_claimed_by_different_instruments_overlapping_in_valid_and_knowledge_time"
        });
      }
    }
  }
  if (conflicts.length) errors.push("conflicting instrument identity claims exist");
  return {
    ok: errors.length === 0, errors, warnings, conflicts,
    summary: {
      recordCount: register.records.length,
      uniqueInstruments: new Set(normalized.map(x => x.instrumentId).filter(Boolean)).size,
      unverifiedEvidenceRecords: warnings.filter(x => x.includes("not byte-verified primary evidence")).length,
      missingDocumentHashes: warnings.filter(x => x.includes("source document hash is absent")).length,
      identityConflicts: conflicts.length,
      productionEligible: false
    }
  };
}
