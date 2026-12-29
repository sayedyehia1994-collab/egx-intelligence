import assert from "node:assert/strict";
import { auditCorporateActions } from "./audit-corporate-action-register.mjs";

function fixture(overrides = {}) {
  return {
    schemaVersion: 1,
    asOf: "2026-12-29",
    events: [{
      id: "SYNTHETIC-CORPORATE-ACTION-001",
      instrument: { name: "Synthetic issuer", mappingStatus: "unresolved" },
      reportedDate: "2024-02-29",
      dateSemantics: "Synthetic test fixture; no real issuer or market data.",
      type: "cash_dividend",
      sourceUrl: "https://example.invalid/synthetic-disclosure",
      adjustmentStatus: "pending_reconciliation",
      terms: {
        exDividendDate: "2024-03-01",
        entitlementCutoff: "2024-02-29",
        paymentDate: "2024-03-15"
      },
      ...overrides
    }]
  };
}

const valid = auditCorporateActions(fixture());
assert.equal(valid.status, "valid_research_register_adjustment_blocked");
assert.equal(valid.errors.length, 0);
assert.equal(valid.automaticAdjustmentEnabled, false);

const impossibleReported = auditCorporateActions(fixture({ reportedDate: "2026-02-30" }));
assert.ok(impossibleReported.errors.some(error => error.includes("reportedDate: must be a real calendar date")));

const impossibleNestedDate = auditCorporateActions(fixture({
  terms: { exDividendDate: "2026-04-31", entitlementCutoff: "2026-04-30", paymentDate: "2026-05-15" }
}));
assert.ok(impossibleNestedDate.errors.some(error => error.includes("exDividendDate: must be a real calendar date")));

const invalidLeapDay = auditCorporateActions(fixture({ reportedDate: "2025-02-29" }));
assert.ok(invalidLeapDay.errors.some(error => error.includes("reportedDate: must be a real calendar date")));

const numericDate = auditCorporateActions(fixture({
  terms: { exDividendDate: "2024-03-01", entitlementCutoff: "2024-02-29", paymentDate: 20240315 }
}));
assert.ok(numericDate.errors.some(error => error.includes("paymentDate: must be a real calendar date")));

console.log("Synthetic corporate-action calendar-date validation PASS.");
