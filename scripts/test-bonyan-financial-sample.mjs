import assert from "node:assert/strict";
import fs from "node:fs";
import { validateStatement } from "./validate-financial-statement.mjs";
import { buildFinancialMetrics } from "./build-financial-metrics.mjs";
import { auditFinancialReconciliation } from "./audit-financial-reconciliation.mjs";
const documents=JSON.parse(fs.readFileSync("data/financial-statements/samples/bonyan-2025-audited.json","utf8"));
assert.equal(documents.length,3);
for(const document of documents) assert.equal(validateStatement(document).valid,true);
const metrics=buildFinancialMetrics(documents);
assert.equal(metrics.valid,true);
const group=metrics.groups[0];
assert.equal(group.canonical_id,"EGS656M1C010");
assert.equal(group.reporting_basis,"standalone");
assert.ok(group.quality_flags.includes("material_fair_value_revaluation_gain"));
const metric=code=>group.metrics.find(item=>item.code===code);
assert.ok(Math.abs(metric("gross_margin_pct").value-(683508019/856266823*100))<1e-12);
assert.ok(Math.abs(metric("operating_margin_pct").value-(2772968794/856266823*100))<1e-12);
assert.ok(Math.abs(metric("net_margin_pct").value-(2001363173/856266823*100))<1e-12);
assert.ok(Math.abs(metric("current_ratio").value-(795472270/632380430))<1e-12);
assert.ok(Math.abs(metric("liabilities_to_equity").value-(4490749088/12251540105))<1e-12);
assert.ok(Math.abs(metric("operating_cash_to_net_profit").value-(578008523/2001363173))<1e-12);
assert.equal(metric("free_cash_flow").value,225022021);
assert.ok(metric("operating_margin_pct").warnings.includes("material_fair_value_revaluation_gain"));
assert.ok(metric("net_margin_pct").warnings.includes("material_fair_value_revaluation_gain"));
assert.ok(metric("operating_cash_to_net_profit").warnings.includes("material_fair_value_revaluation_gain"));

const cashFlow=documents.find(document=>document.statement_type==="cash_flow");
const profile=cashFlow.operating_cash_reconciliation;
assert.ok(profile,"Issuer-specific operating-cash profile is required");
const cashItems=Object.fromEntries(cashFlow.line_items.map(item=>[item.code,item]));
const undisclosedTreasuryInterest=cashItems.interest_income_on_treasury_bills;
assert.ok(undisclosedTreasuryInterest,"The source-reported dash for treasury-bill interest must be retained");
assert.equal(undisclosedTreasuryInterest.value,null);
assert.equal(undisclosedTreasuryInterest.value_state,"missing");
assert.equal(undisclosedTreasuryInterest.source_page,7);
const undisclosedRelatedPartyChange=cashItems.change_due_from_related_parties;
assert.ok(undisclosedRelatedPartyChange,"The source-reported dash must be retained as an explicit line item");
assert.equal(undisclosedRelatedPartyChange.value,null);
assert.equal(undisclosedRelatedPartyChange.value_state,"missing");
assert.equal(undisclosedRelatedPartyChange.source_page,7);
assert.ok(!profile.working_capital_codes.includes("change_due_from_related_parties"),"Do not treat the source dash as a numeric zero in the bridge");
const referencedCodes=[
  profile.profit_before_tax_code,
  ...profile.adjustment_codes,
  profile.subtotal_code,
  ...profile.working_capital_codes,
  ...(profile.operating_cash_before_deductions_code?[profile.operating_cash_before_deductions_code]:[]),
  ...profile.post_operating_deduction_codes,
  profile.net_operating_cash_code
];
for(const code of referencedCodes){
  assert.ok(cashItems[code],`Missing source-mapped cash-flow item: ${code}`);
  assert.equal(cashItems[code].source_page,7,`Unexpected source page for ${code}`);
  assert.equal(cashItems[code].value_state,"value",`Cash-flow item is not a reported numeric value: ${code}`);
  assert.ok(Number.isFinite(cashItems[code].value),`Cash-flow item is not finite: ${code}`);
}
const adjustmentSum=profile.adjustment_codes.reduce((sum,code)=>sum+cashItems[code].value,0);
assert.equal(cashItems[profile.profit_before_tax_code].value+adjustmentSum,cashItems[profile.subtotal_code].value);
const workingCapitalSum=profile.working_capital_codes.reduce((sum,code)=>sum+cashItems[code].value,0);
const postDeductionSum=profile.post_operating_deduction_codes.reduce((sum,code)=>sum+cashItems[code].value,0);
if(profile.operating_cash_before_deductions_code){
  assert.equal(cashItems[profile.subtotal_code].value+workingCapitalSum,cashItems[profile.operating_cash_before_deductions_code].value);
  assert.equal(cashItems[profile.operating_cash_before_deductions_code].value+postDeductionSum,cashItems[profile.net_operating_cash_code].value);
}else{
  assert.equal(cashItems[profile.subtotal_code].value+workingCapitalSum+postDeductionSum,cashItems[profile.net_operating_cash_code].value);
}

const audit=auditFinancialReconciliation(documents);
assert.equal(audit.valid,true);
assert.deepEqual(audit.counts,{pass:5,review:0,unavailable:0});
assert.deepEqual(audit.groups[0].unavailable_line_items.map(item=>({code:item.code,value_state:item.value_state,source_page:item.source_page})),[{code:"interest_income_on_treasury_bills",value_state:"missing",source_page:7},{code:"change_due_from_related_parties",value_state:"missing",source_page:7}],"A source dash must remain visible in audit output, even when excluded from numeric bridge arithmetic");
for (const code of ["operating_cash_pre_working_capital_reconciliation","operating_cash_working_capital_reconciliation","operating_cash_post_subtotal_deductions_reconciliation"]) assert.equal(audit.groups[0].checks.find(item => item.code === code).status,"pass");
console.log("Bonyan FY2025 audited sample PASS: 3 statements, 7 metrics, 3 reconciliations; valuation gain warning propagated.");
