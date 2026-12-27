import assert from "node:assert/strict";
import { buildFinancialReconciliationIndex } from "./build-financial-reconciliation-index.mjs";

const first = buildFinancialReconciliationIndex();
const second = buildFinancialReconciliationIndex();
assert.deepEqual(first, second, "the dashboard index must be deterministic");
assert.equal(first.schema_version, 1);
assert.equal(first.asof, "2025-12-31");
assert.deepEqual(Object.keys(first.records).sort(), ["BONY", "ETRS", "FWRY", "TMGH"]);

for (const [ticker, record] of Object.entries(first.records)) {
  assert.equal(record.ticker, ticker);
  assert.equal(record.valid, true, ticker + " source statements must pass admission");
  assert.equal(record.audit_status, "audited", ticker + " must retain audited source status");
  assert.match(record.source_url, /^https:\/\//, ticker + " must retain the issuer source URL");
  assert.ok(record.checks.length > 0, ticker + " must expose reconciliation checks");
  assert.ok(record.checks.some(check => check.code === "balance_sheet_equation"), ticker + " must expose the balance-sheet equation");
  assert.ok(record.checks.some(check => check.code === "cash_flow_cash_bridge"), ticker + " must expose the cash bridge");
  for (const check of record.checks) {
    assert.ok(["pass", "review", "unavailable"].includes(check.status), ticker + " has an unknown check status");
    if (check.status === "unavailable") {
      assert.equal(check.difference_base_currency, null);
      assert.equal(check.allowed_difference_base_currency, null);
    }
  }
  const requiredUnavailable = record.checks.filter(check => check.required && check.status === "unavailable").length;
  assert.equal(record.required_unavailable, requiredUnavailable, ticker + " required-unavailable count must reconcile");
  if (record.counts.review > 0 || requiredUnavailable > 0) assert.equal(record.status, "review_required");
  if (record.status === "pass") {
    assert.equal(record.counts.review, 0);
    assert.equal(requiredUnavailable, 0);
    assert.equal(record.counts.unavailable, 0);
  }
}
assert.ok(first.records.ETRS.checks.some(check => check.code === "operating_cash_post_subtotal_deductions_reconciliation"), "Egytrans must expose its issuer-specific post-subtotal bridge");
assert.ok(first.records.BONY.checks.some(check => check.code === "operating_cash_post_subtotal_deductions_reconciliation"), "Bonyan must expose its issuer-specific post-subtotal bridge");
assert.ok(first.records.FWRY.checks.some(check => check.code === "operating_cash_working_capital_and_post_deductions_reconciliation"), "Fawry must expose its combined operating-cash bridge");
console.log("Financial reconciliation dashboard index tests passed for", Object.keys(first.records).length, "audited issuer samples.");
