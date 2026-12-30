import assert from "node:assert/strict";
import fs from "node:fs";

const instruments = JSON.parse(fs.readFileSync("data/reference/instrument-master.json", "utf8"));
const events = JSON.parse(fs.readFileSync("data/reference/issuer-event-ledger.json", "utf8"));

assert.equal(instruments.product, "EGX Intelligence");
assert.equal(instruments.status, "template_only_no_instruments_admitted");
assert.equal(instruments.admissionBoundary.eligible, false);
assert.deepEqual(instruments.records, []);
assert.deepEqual(instruments.instrumentFamilies, [
  "equity", "treasury_bill", "government_bond", "sukuk",
  "corporate_bond", "securitization_tranche", "fund_etf"
]);
for (const field of ["instrumentId", "instrumentFamily", "isin", "issuerId", "exchangeCode", "marketSegment", "currency", "status", "validFrom", "sourceEvidence"]) {
  assert.ok(instruments.requiredRecordFields.includes(field), `missing instrument field: ${field}`);
}
assert.ok(instruments.identityRules.some(x => x.includes("Never infer instrument identity")));
assert.ok(instruments.admissionBoundary.requiredEvidence.includes("sha256"));
assert.ok(instruments.admissionBoundary.requiredEvidence.includes("retainedPath"));

assert.equal(events.product, "EGX Intelligence");
assert.equal(events.status, "template_only_no_events_admitted");
assert.equal(events.admissionBoundary.eligible, false);
assert.deepEqual(events.events, []);
for (const type of ["cash_dividend", "stock_dividend", "bond_coupon", "floating_coupon_reset", "principal_redemption", "treasury_bill_maturity", "rights_issue", "capital_change", "split_or_reverse_split", "merger_or_acquisition"]) {
  assert.ok(events.eventTypes.includes(type), `missing event type: ${type}`);
}
for (const date of ["publicationDate", "announcementDate", "recordDate", "exDate", "effectiveDate", "listingDate", "couponDate", "resetDate", "paymentDate", "maturityDate", "redemptionDate"]) {
  assert.ok(Object.hasOwn(events.dateSemantics, date), `missing date semantics: ${date}`);
}
assert.match(events.cashflowSeparation.cash_dividend, /equity/);
assert.match(events.cashflowSeparation.bond_coupon, /Debt/);
assert.match(events.cashflowSeparation.treasury_bill_maturity, /not an equity dividend/);
assert.equal(events.sourceEvidenceContract.immutable, true);
assert.equal(events.sourceEvidenceContract.hashAlgorithm, "SHA-256");
for (const field of ["sourceUrl", "documentTitle", "publishedAt", "capturedAt", "sha256", "byteLength", "retainedPath", "reviewedBy", "reviewedAt"]) {
  assert.ok(events.sourceEvidenceContract.requiredFields.includes(field), `missing evidence field: ${field}`);
}

console.log("Canonical instrument and issuer-event contract tests passed.");
