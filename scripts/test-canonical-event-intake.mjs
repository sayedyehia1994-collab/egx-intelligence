import assert from "node:assert/strict";
import fs from "node:fs";
import {
  assessLegacyEvent,
  auditCanonicalEventIntake
} from "./audit-canonical-event-intake.mjs";

const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
const corporateActions = read("data/reference/corporate-actions-register.json");
const issuerEvents = read("data/reference/issuer-events-register.json");
const crosswalk = read("data/reference/canonical-event-intake-crosswalk.json");
const instrumentMaster = read("data/reference/instrument-master.json");

const report = auditCanonicalEventIntake({ corporateActions, issuerEvents, crosswalk, instrumentMaster });
assert.equal(report.totalRecords, corporateActions.events.length + issuerEvents.events.length);
assert.equal(report.bySource.corporate_actions_register, corporateActions.events.length);
assert.equal(report.bySource.issuer_events_register, issuerEvents.events.length);
assert.ok(report.mappedRecords > 0);
assert.ok(report.unmappedRecords > 0);
assert.equal(report.blockedRecords, report.totalRecords);
assert.equal(report.admissionEligibleRecords, 0);
assert.ok(report.records.every(record => record.admissionEligible === false));
assert.ok(report.records.every(record => record.blockers.includes("canonical_instrument_id_missing") || record.blockers.includes("canonical_instrument_not_admitted_in_master")));
assert.ok(report.records.some(record => record.mappingStatus === "unmapped_research_only" && record.legacyType === "earnings_release"));

const dateAmbiguous = assessLegacyEvent(
  "corporate_actions_register",
  { id: "SYNTHETIC-CASH-DIV", type: "cash_dividend", reportedDate: "2026-11-04", terms: {} },
  crosswalk,
  instrumentMaster
);
assert.equal(dateAmbiguous.canonicalEventType, "cash_dividend");
assert.equal(dateAmbiguous.explicitCanonicalDates.exDate, null);
assert.ok(dateAmbiguous.blockers.includes("explicit_exDate_missing"));
assert.ok(dateAmbiguous.blockers.includes("explicit_primary_publication_date_missing"));

const publicationDateInvalid = assessLegacyEvent(
  "issuer_events_register",
  { id: "SYNTHETIC-EARNINGS", type: "earnings_release", announcementDate: "2026-11-04", primaryPagePublishedAt: "2026-02-30T10:00:00+02:00" },
  crosswalk,
  instrumentMaster
);
assert.equal(publicationDateInvalid.canonicalEventType, null);
assert.equal(publicationDateInvalid.publicationDateCandidate, null);
assert.ok(publicationDateInvalid.blockers.includes("legacy_type_not_in_canonical_lifecycle_crosswalk"));

const split = assessLegacyEvent(
  "corporate_actions_register",
  { id: "SYNTHETIC-SPLIT", type: "stock_split", reportedDate: "2026-11-04", terms: { splitEffectiveDate: "2026-11-11" } },
  crosswalk,
  instrumentMaster
);
assert.equal(split.canonicalEventType, "split_or_reverse_split");
assert.equal(split.explicitCanonicalDates.effectiveDate, "2026-11-11");

console.log("Canonical event intake readiness audit tests passed.");
