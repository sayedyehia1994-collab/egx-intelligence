import assert from "node:assert/strict";
import fs from "node:fs";
import { validateStatement } from "./validate-financial-statement.mjs";
import { buildFinancialMetrics } from "./build-financial-metrics.mjs";
import { auditFinancialReconciliation } from "./audit-financial-reconciliation.mjs";

const path = "data/financial-statements/samples/egytrans-2025-consolidated.json";
const documents = JSON.parse(fs.readFileSync(path, "utf8"));
assert.equal(documents.length, 3);
for (const document of documents) assert.equal(validateStatement(document).valid, true);

const metrics = buildFinancialMetrics(documents);
assert.equal(metrics.valid, true);
const group = metrics.groups[0];
assert.equal(group.comparability_warning, true, "acquisition-related FY2025 must carry a year-over-year comparability warning");
assert.ok(group.quality_flags.includes("acquisition_during_period"));
assert.ok(group.quality_flags.includes("consolidation_perimeter_changed"));
assert.ok(group.quality_flags.includes("weighted_average_share_count_required"));
assert.ok(group.quality_flags.includes("capex_cash_paid_unverified"));
assert.ok(group.quality_flags.includes("non_recurring_bargain_purchase_gain"));
const currentRatio = group.metrics.find(item => item.code === "current_ratio");
assert.equal(currentRatio.status, "calculated");
assert.ok(Math.abs(currentRatio.value - (963711013 / 438625849)) < 1e-12);
const leverage = group.metrics.find(item => item.code === "liabilities_to_equity");
assert.equal(leverage.status, "calculated");
assert.ok(Math.abs(leverage.value - (527097677 / 1113806483)) < 1e-12);
const grossMargin = group.metrics.find(item => item.code === "gross_margin_pct");
assert.equal(grossMargin.status, "calculated");
assert.ok(Math.abs(grossMargin.value - (253936688 / 1228391710 * 100)) < 1e-12);
const operatingMargin = group.metrics.find(item => item.code === "operating_margin_pct");
assert.equal(operatingMargin.status, "calculated");
assert.ok(Math.abs(operatingMargin.value - (74250080 / 1228391710 * 100)) < 1e-12);
const netMargin = group.metrics.find(item => item.code === "net_margin_pct");
assert.equal(netMargin.status, "calculated");
assert.ok(Math.abs(netMargin.value - (129700580 / 1228391710 * 100)) < 1e-12);
const cashConversion = group.metrics.find(item => item.code === "operating_cash_to_net_profit");
assert.equal(cashConversion.status, "calculated");
assert.ok(Math.abs(cashConversion.value - (26970173 / 129700580)) < 1e-12);
const freeCashFlow = group.metrics.find(item => item.code === "free_cash_flow");
assert.equal(freeCashFlow.status, "unavailable", "FCF must remain unavailable until capex extraction is verified");

const cashFlow = documents.find(item => item.statement_type === "cash_flow");
assert.equal(cashFlow.line_items.find(item => item.code === "cash_from_operations").value, 26970173);
const reconciliation = auditFinancialReconciliation(documents);
assert.equal(reconciliation.valid, true);
assert.deepEqual(reconciliation.counts, { pass: 2, review: 0, unavailable: 0 });

console.log("Egytrans FY2025 source-sample tests passed: 3 admitted statements, income margins, current ratio, leverage and cash conversion calculated, 2 reconciliation checks passed; FCF correctly unavailable.");
