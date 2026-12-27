import assert from "node:assert/strict";
import fs from "node:fs";
import { validateStatement } from "./validate-financial-statement.mjs";
import { buildFinancialMetrics } from "./build-financial-metrics.mjs";
import { auditFinancialReconciliation } from "./audit-financial-reconciliation.mjs";
const documents=JSON.parse(fs.readFileSync("data/financial-statements/samples/fawry-2025-consolidated.json","utf8"));
assert.equal(documents.length,3);
for(const document of documents) assert.equal(validateStatement(document).valid,true);
const balance=documents.find(document=>document.statement_type==="balance_sheet");
const lineItems=Object.fromEntries(balance.line_items.map(item=>[item.code,item.value]));
assert.equal(lineItems.total_assets_opening,13256776370);
assert.equal(lineItems.total_assets_closing,21342162558);
assert.equal(lineItems.average_total_assets,17299469464);
assert.equal(lineItems.parent_equity_opening,4947156349);
assert.equal(lineItems.parent_equity_closing,7730539324);
assert.equal(lineItems.average_parent_equity,6338847836.5);
const metrics=buildFinancialMetrics(documents);
assert.equal(metrics.valid,true);
const group=metrics.groups[0];
assert.ok(group.quality_flags.includes("net_profit_includes_non_controlling_interest"));
const metric=code=>group.metrics.find(item=>item.code===code);
assert.ok(Math.abs(metric("gross_margin_pct").value-(5959842173/8651478402*100))<1e-12);
assert.ok(Math.abs(metric("operating_margin_pct").value-(4046141944/8651478402*100))<1e-12);
assert.ok(Math.abs(metric("net_margin_pct").value-(3100654415/8651478402*100))<1e-12);
assert.ok(Math.abs(metric("current_ratio").value-(16453981631/12209250291))<1e-12);
assert.ok(Math.abs(metric("liabilities_to_equity").value-(13270571613/8071590945))<1e-12);
assert.ok(Math.abs(metric("operating_cash_to_net_profit").value-(2994948320/3100654415))<1e-12);
assert.ok(Math.abs(metric("free_cash_flow").value-(2994948320-1557147517))<1e-12);
assert.ok(metric("net_margin_pct").warnings.includes("net_profit_includes_non_controlling_interest"));
assert.equal(metric("return_on_assets_pct").status,"calculated");
assert.ok(Math.abs(metric("return_on_assets_pct").value-(3100654415/17299469464*100))<1e-12);
assert.equal(metric("return_on_equity_pct").status,"calculated");
assert.ok(Math.abs(metric("return_on_equity_pct").value-(2889189159/6338847836.5*100))<1e-12);
assert.deepEqual(metric("return_on_equity_pct").inputs,["net_profit_attributable_to_parent","average_parent_equity"]);
assert.ok(metric("return_on_assets_pct").warnings.includes("net_profit_includes_non_controlling_interest"));
assert.ok(metric("operating_cash_to_net_profit").warnings.includes("net_profit_includes_non_controlling_interest"));
const audit=auditFinancialReconciliation(documents);
assert.equal(audit.valid,true);
assert.deepEqual(audit.counts,{pass:4,review:0,unavailable:0});
for (const code of ["operating_cash_pre_working_capital_reconciliation","operating_cash_working_capital_and_post_deductions_reconciliation"]) assert.equal(audit.groups[0].checks.find(item => item.code === code).status,"pass");
console.log("Fawry FY2025 source-sample PASS: 3 audited statements, 9 metrics, 2 operating-cash reconciliations plus the cash-balance bridge.");


// Verify the source-grounded Fawry cash-flow profile itself, not only the audit status.
const cashFlow=documents.find(document=>document.statement_type==="cash_flow");
const profile=cashFlow.operating_cash_reconciliation;
assert.ok(profile,"Fawry cash-flow statement must expose its issuer-specific reconciliation profile");
const cashItems=Object.fromEntries(cashFlow.line_items.map(item=>[item.code,item]));
const referencedCodes=[
  profile.profit_before_tax_code,
  ...profile.adjustment_codes,
  profile.subtotal_code,
  ...profile.working_capital_codes,
  ...profile.post_operating_deduction_codes,
  profile.net_operating_cash_code
];
for(const code of referencedCodes){
  assert.ok(cashItems[code],`Missing source-mapped Fawry cash-flow item: ${code}`);
  assert.equal(cashItems[code].source_page,7,`Unexpected source page for ${code}`);
  assert.equal(cashItems[code].value_state,"value",`Fawry source item is not a reported numeric value: ${code}`);
  assert.ok(Number.isFinite(cashItems[code].value),`Fawry source item is not finite: ${code}`);
}
const adjustmentSum=profile.adjustment_codes.reduce((sum,code)=>sum+cashItems[code].value,0);
assert.equal(cashItems[profile.profit_before_tax_code].value+adjustmentSum,cashItems[profile.subtotal_code].value);
const workingCapitalSum=profile.working_capital_codes.reduce((sum,code)=>sum+cashItems[code].value,0);
const postDeductionSum=profile.post_operating_deduction_codes.reduce((sum,code)=>sum+cashItems[code].value,0);
assert.equal(cashItems[profile.subtotal_code].value+workingCapitalSum+postDeductionSum,cashItems[profile.net_operating_cash_code].value);
assert.equal(cashItems[profile.net_operating_cash_code].value,2994948320);
// The printed dash for due from related parties must remain explicitly unavailable, not absent or fabricated as zero.
assert.equal(cashItems.change_due_from_related_parties.value,null);
assert.equal(cashItems.change_due_from_related_parties.value_state,"missing");
assert.equal(cashItems.change_due_from_related_parties.source_page,7);
assert.ok(audit.groups[0].unavailable_line_items.some(item=>item.code==="change_due_from_related_parties"&&item.value_state==="missing"));
