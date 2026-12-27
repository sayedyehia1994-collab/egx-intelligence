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
const roa = group.metrics.find(item => item.code === "return_on_assets_pct");
assert.equal(roa.status, "calculated");
assert.ok(Math.abs(roa.value - (129700580 / 1297967825.5 * 100)) < 1e-12);
assert.ok(roa.warnings.includes("non_recurring_bargain_purchase_gain"));
const roe = group.metrics.find(item => item.code === "return_on_equity_pct");
assert.equal(roe.status, "calculated");
assert.ok(Math.abs(roe.value - (129799417 / 880465060.5 * 100)) < 1e-12);
assert.ok(roe.warnings.includes("non_recurring_bargain_purchase_gain"));

const cashFlow = documents.find(item => item.statement_type === "cash_flow");
assert.ok(cashFlow.source_context.includes("no legible amount"), "source ambiguity on consolidated capex must be documented");
assert.ok(!cashFlow.line_items.some(item => item.code === "capex_outflow"), "do not infer capex from the adjacent proceeds row");
assert.equal(cashFlow.line_items.find(item => item.code === "cash_from_operations").value, 26970173);

const profile=cashFlow.operating_cash_reconciliation;
assert.ok(profile,"Issuer-specific operating-cash profile is required");
const cashItems=Object.fromEntries(cashFlow.line_items.map(item=>[item.code,item]));
const referencedCodes=[
  profile.profit_before_tax_code,
  ...profile.adjustment_codes,
  profile.subtotal_code,
  ...profile.working_capital_codes,
  profile.operating_cash_before_deductions_code,
  ...profile.post_operating_deduction_codes,
  profile.net_operating_cash_code
];
for(const code of referencedCodes){
  assert.ok(cashItems[code],`Missing source-mapped cash-flow item: ${code}`);
  assert.equal(cashItems[code].source_page,186,`Unexpected source page for ${code}`);
  assert.equal(cashItems[code].value_state,"value",`Cash-flow item is not a reported numeric value: ${code}`);
  assert.ok(Number.isFinite(cashItems[code].value),`Cash-flow item is not finite: ${code}`);
}
const adjustmentSum=profile.adjustment_codes.reduce((sum,code)=>sum+cashItems[code].value,0);
assert.equal(cashItems[profile.profit_before_tax_code].value+adjustmentSum,cashItems[profile.subtotal_code].value);
const workingCapitalSum=profile.working_capital_codes.reduce((sum,code)=>sum+cashItems[code].value,0);
const postDeductionSum=profile.post_operating_deduction_codes.reduce((sum,code)=>sum+cashItems[code].value,0);
assert.equal(cashItems[profile.subtotal_code].value+workingCapitalSum,cashItems[profile.operating_cash_before_deductions_code].value);
assert.equal(cashItems[profile.operating_cash_before_deductions_code].value+postDeductionSum,cashItems[profile.net_operating_cash_code].value);

const reconciliation = auditFinancialReconciliation(documents);
assert.equal(reconciliation.valid, true);
assert.deepEqual(reconciliation.counts, { pass: 5, review: 0, unavailable: 0 });
for (const code of ["operating_cash_pre_working_capital_reconciliation","operating_cash_working_capital_reconciliation","operating_cash_post_subtotal_deductions_reconciliation"]) assert.equal(reconciliation.groups[0].checks.find(item => item.code === code).status, "pass");

console.log("Egytrans FY2025 source-sample tests passed: 3 admitted statements, income margins, current ratio, leverage, ROA, ROE and cash conversion calculated, 3 reconciliation checks passed; FCF correctly unavailable.");
