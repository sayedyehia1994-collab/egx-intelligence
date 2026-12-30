import assert from "node:assert/strict";
import fs from "node:fs";
import { auditIssuerResearchEvents } from "./audit-issuer-research-event-taxonomy.mjs";

const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
const issuerEvents = read("data/reference/issuer-events-register.json");
const taxonomy = read("data/reference/issuer-research-event-taxonomy.json");
const lifecycleCrosswalk = read("data/reference/canonical-event-intake-crosswalk.json");
const canonicalLedger = read("data/reference/issuer-event-ledger.json");

const report = auditIssuerResearchEvents({ issuerEvents, taxonomy, lifecycleCrosswalk, canonicalLedger });
assert.equal(report.status, "valid_research_only_taxonomy", report.errors.join("; "));
assert.equal(report.eventCount, issuerEvents.events.length);
assert.equal(report.uniqueEventTypes, Object.keys(taxonomy.eventTypeCategories).length);
assert.equal(report.lifecycleMappedRecords, 9);
assert.equal(report.researchCategoryOnlyRecords, 22);
assert.equal(report.admittedRecords, 0);
assert.equal(report.canonicalLedgerEmpty, true);
assert.ok(report.records.every(record => record.admissionStatus === "research_only_not_admitted"));
assert.ok(report.records.every(record => record.researchCategory));
assert.equal(taxonomy.eventTypeCategories.earnings_release, "financial_reporting");
assert.equal(taxonomy.eventTypeCategories.mandatory_delisting_notice, "listing_and_market_segment");
assert.equal(taxonomy.eventTypeCategories.cash_dividend_announcement, "cash_distribution");

const unknownType = auditIssuerResearchEvents({
  issuerEvents: { ...issuerEvents, events: [...issuerEvents.events, { id: "SYNTHETIC-UNKNOWN", type: "unclassified_new_event" }] },
  taxonomy,
  lifecycleCrosswalk,
  canonicalLedger
});
assert.equal(unknownType.status, "invalid_research_taxonomy");
assert.ok(unknownType.errors.some(error => error.includes("missing from issuer research taxonomy")));

console.log("Issuer research event taxonomy tests passed.");
