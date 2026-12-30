import fs from "node:fs";
import path from "node:path";

const DATE_FIELDS = {
  cash_dividend: ["recordDate", "exDate", "paymentDate"],
  stock_dividend: ["recordDate", "exDate", "effectiveDate"],
  rights_issue: ["recordDate", "exDate", "effectiveDate"],
  split_or_reverse_split: ["effectiveDate"],
  capital_change: ["effectiveDate"],
  merger_or_acquisition: ["announcementDate", "effectiveDate"]
};

const isDate = value => {
  if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 31, 30, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
};

const isTimestamp = value => {
  if (typeof value !== "string") return false;
  const match = /^(\\d{4}-\\d{2}-\\d{2})T(\\d{2}):(\\d{2}):(\\d{2})(?:\\.\\d+)?(Z|([+-])(\\d{2}):(\\d{2}))$/.exec(value);
  if (!match || !isDate(match[1])) return false;
  const [, , hour, minute, second, zone, , offsetHour, offsetMinute] = match;
  if (+hour > 23 || +minute > 59 || +second > 59) return false;
  if (zone !== "Z" && (+offsetHour > 14 || +offsetMinute > 59 || (+offsetHour === 14 && +offsetMinute !== 0))) return false;
  return Number.isFinite(Date.parse(value));
};

const firstDate = (...values) => values.find(isDate) || null;

function canonicalDates(sourceKind, event, canonicalType) {
  const terms = event.terms || event.eventTerms || {};
  const result = {};
  if (canonicalType === "cash_dividend") {
    result.recordDate = firstDate(terms.recordDate);
    result.exDate = firstDate(terms.exDividendDate, terms.exDate);
    result.paymentDate = firstDate(terms.paymentDate);
  } else if (canonicalType === "stock_dividend") {
    result.recordDate = firstDate(terms.recordDate);
    result.exDate = firstDate(terms.exDividendDate, terms.exDate);
    result.effectiveDate = firstDate(terms.effectiveDate);
  } else if (canonicalType === "rights_issue") {
    result.recordDate = firstDate(terms.recordDate);
    result.exDate = firstDate(terms.exRightDate, terms.exDate);
    result.effectiveDate = firstDate(terms.effectiveDate);
  } else if (canonicalType === "split_or_reverse_split") {
    result.effectiveDate = firstDate(terms.splitEffectiveDate, terms.effectiveDate);
  } else if (canonicalType === "capital_change") {
    result.effectiveDate = firstDate(terms.effectiveDate, terms.listingAndTradingEffectiveDate, terms.capitalIncreaseListingDate);
  } else if (canonicalType === "merger_or_acquisition") {
    result.announcementDate = firstDate(event.announcementDate, terms.announcementDate);
    result.effectiveDate = firstDate(event.effectiveDate, terms.effectiveDate, terms.listingAndTradingEffectiveDate);
  }
  return result;
}

const hasRetainedPrimaryEvidence = event =>
  Array.isArray(event.sourceEvidence) &&
  event.sourceEvidence.some(item =>
    item && typeof item === "object" &&
    typeof item.sourceUrl === "string" && item.sourceUrl.startsWith("https://") &&
    typeof item.documentTitle === "string" && item.documentTitle.trim() &&
    isDate(item.publishedAt) &&
    typeof item.sha256 === "string" && /^[a-f0-9]{64}$/i.test(item.sha256) &&
    Number.isInteger(item.byteLength) && item.byteLength > 0 &&
    typeof item.retainedPath === "string" && item.retainedPath.length > 0 &&
    isTimestamp(item.capturedAt) && isTimestamp(item.reviewedAt)
  );

export function assessLegacyEvent(sourceKind, event, crosswalk, instrumentMaster) {
  const sourceMappings = crosswalk.sourceTypeMappings?.[sourceKind] || {};
  const canonicalType = sourceMappings[event.type] || null;
  const instrumentId = event.instrumentId || event.canonicalInstrumentId ||
    event.instrument?.instrumentId || event.instrument?.canonicalInstrumentId || null;
  const admittedIds = new Set((instrumentMaster.records || []).map(item => item.instrumentId));
  const dates = canonicalType ? canonicalDates(sourceKind, event, canonicalType) : {};
  const blockers = [];

  if (!canonicalType) blockers.push("legacy_type_not_in_canonical_lifecycle_crosswalk");
  if (!instrumentId) blockers.push("canonical_instrument_id_missing");
  else if (!admittedIds.has(instrumentId)) blockers.push("canonical_instrument_not_admitted_in_master");
  if (!hasRetainedPrimaryEvidence(event)) blockers.push("retained_primary_document_bytes_not_available");
  const publicationDate = isDate(event.publicationDate)
    ? event.publicationDate
    : isTimestamp(event.primaryPagePublishedAt)
      ? event.primaryPagePublishedAt.slice(0, 10)
      : null;
  if (!publicationDate) blockers.push("explicit_primary_publication_date_missing");
  for (const field of DATE_FIELDS[canonicalType] || []) {
    if (!isDate(dates[field])) blockers.push("explicit_" + field + "_missing");
  }

  return {
    sourceKind,
    legacyEventId: event.id || null,
    legacyType: event.type || null,
    canonicalEventType: canonicalType,
    canonicalInstrumentId: instrumentId,
    publicationDateCandidate: publicationDate,
    explicitCanonicalDates: dates,
    mappingStatus: canonicalType ? "mapped_for_review" : "unmapped_research_only",
    blockers,
    admissionEligible: false
  };
}

export function auditCanonicalEventIntake({ corporateActions, issuerEvents, crosswalk, instrumentMaster }) {
  const records = [
    ...(corporateActions.events || []).map(event => assessLegacyEvent("corporate_actions_register", event, crosswalk, instrumentMaster)),
    ...(issuerEvents.events || []).map(event => assessLegacyEvent("issuer_events_register", event, crosswalk, instrumentMaster))
  ];
  const bySource = {};
  const byCanonicalType = {};
  for (const record of records) {
    bySource[record.sourceKind] = (bySource[record.sourceKind] || 0) + 1;
    if (record.canonicalEventType) byCanonicalType[record.canonicalEventType] = (byCanonicalType[record.canonicalEventType] || 0) + 1;
  }
  return {
    schemaVersion: "1.0.0",
    status: "research_registers_audited_no_events_admitted",
    admissionEligibleRecords: 0,
    totalRecords: records.length,
    mappedRecords: records.filter(item => item.canonicalEventType).length,
    unmappedRecords: records.filter(item => !item.canonicalEventType).length,
    blockedRecords: records.filter(item => item.blockers.length > 0).length,
    bySource,
    byCanonicalType,
    policy: "This is a read-only readiness audit. It does not modify source registers or populate the canonical issuer-event ledger.",
    records
  };
}

async function main() {
  const root = process.cwd();
  const readJson = file => JSON.parse(fs.readFileSync(path.resolve(root, file), "utf8"));
  const report = auditCanonicalEventIntake({
    corporateActions: readJson("data/reference/corporate-actions-register.json"),
    issuerEvents: readJson("data/reference/issuer-events-register.json"),
    crosswalk: readJson("data/reference/canonical-event-intake-crosswalk.json"),
    instrumentMaster: readJson("data/reference/instrument-master.json")
  });
  const output = process.argv[2] || "/tmp/egx-canonical-event-intake-readiness.json";
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\\n");
  console.log(JSON.stringify({ output, ...report }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
