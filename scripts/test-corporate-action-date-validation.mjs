import assert from "node:assert/strict";
import { auditCorporateActions } from "./audit-corporate-action-register.mjs";

const validRegister = () => ({
  schemaVersion: 1,
  asOf: "2026-12-30",
  events: [{
    id: "SYNTHETIC-DATE-TEST",
    instrument: { name: "Synthetic issuer", mappingStatus: "unresolved" },
    reportedDate: "2026-12-30",
    dateSemantics: "Synthetic fixture only",
    type: "cash_dividend",
    sourceUrl: "https://example.invalid/source",
    adjustmentStatus: "pending_reconciliation",
    terms: { exDividendDate: "2026-12-30" }
  }]
});

const impossibleReported = validRegister();
impossibleReported.events[0].reportedDate = "2026-02-31";
assert.ok(auditCorporateActions(impossibleReported).errors.some(error => error.includes("reportedDate")));

const impossibleTerm = validRegister();
impossibleTerm.events[0].terms.exDividendDate = "2026-02-31";
assert.ok(auditCorporateActions(impossibleTerm).errors.some(error => error.includes("exDividendDate")));

const impossibleAsOf = validRegister();
impossibleAsOf.asOf = "2026-13-01";
assert.ok(auditCorporateActions(impossibleAsOf).errors.some(error => error.includes("asOf")));

const numericDate = validRegister();
numericDate.events[0].terms.exDividendDate = 20261230;
assert.ok(auditCorporateActions(numericDate).errors.some(error => error.includes("exDividendDate")),
  "numeric date encodings must be rejected");

const leapDay = validRegister();
leapDay.asOf = "2024-02-29";
leapDay.events[0].reportedDate = "2024-02-29";
leapDay.events[0].terms.exDividendDate = "2024-02-29";
assert.equal(auditCorporateActions(leapDay).status, "valid_research_register_adjustment_blocked");

console.log("Corporate-action date validation PASS: impossible reported dates, event terms and as-of dates rejected; valid leap day accepted.");
