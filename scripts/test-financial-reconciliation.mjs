import assert from "node:assert/strict";
import { auditFinancialReconciliation } from "./audit-financial-reconciliation.mjs";
function statement(type,items){return{schema_version:1,source:{id:"test-source",url:"https://example.com/report.pdf",retrieved_at:"2026-12-26T10:00:00Z"},issuer:{name:"Test issuer"},instrument:{source_ticker:"TEST.CA",canonical_id:"EGX-TEST"},statement_type:type,period:{start:"2026-01-01",end:"2026-12-31",kind:"annual"},reporting_basis:"consolidated",currency:"EGP",unit_scale:1,publication:{published_at:"2026-12-20",audit_status:"audited"},line_items:items.map(([code,value])=>({code,label:code,value,value_state:value===null?"missing":"value",source_page:1}))};}
const bs=(a,l,e)=>statement("balance_sheet",[["total_assets",a],["total_liabilities",l],["total_equity",e]]),cf=(o,n,c)=>statement("cash_flow",[["cash_opening_balance",o],["net_change_in_cash",n],["cash_closing_balance",c]]);
let r=auditFinancialReconciliation([bs(150,90,60),cf(20,15,35)]);assert.equal(r.valid,true);assert.equal(r.counts.pass,2);
r=auditFinancialReconciliation([bs(150,90,55)]);assert.equal(r.counts.review,1);assert.equal(r.groups[0].checks[0].status,"review");
const largeBalanceMismatch=bs(21242162558,8000000000,13342162558);
r=auditFinancialReconciliation([largeBalanceMismatch]);
assert.equal(r.groups[0].checks[0].status,"review");
assert.equal(r.groups[0].checks[0].difference,-100000000);
assert.equal(r.groups[0].checks[0].allowed_difference,1);

r=auditFinancialReconciliation([bs(150,90,null)]);assert.equal(r.counts.unavailable,1);
r=auditFinancialReconciliation([bs(150,90,60),bs(150,90,60)]);assert.equal(r.valid,false);assert.match(r.errors[0],/duplicate_statement_type/);
r=auditFinancialReconciliation([bs(150,90,60)],{absolute:-1,relative:0.01});assert.equal(r.valid,false);assert.equal(r.errors[0],"invalid_tolerance");
const invalid=bs(150,90,60);invalid.instrument.canonical_id="";r=auditFinancialReconciliation([invalid]);assert.equal(r.valid,false);
const eb=bs(1640904160,527097677,1113806483),ec=statement("cash_flow",[["cash_opening_balance",231033642],["net_change_in_cash",31121462],["cash_fx_effect",1399034],["cash_impairment_adjustment",-197702],["cash_closing_balance",263356436]]);r=auditFinancialReconciliation([eb,ec]);assert.equal(r.valid,true);assert.equal(r.counts.pass,2);
const tb=bs(436222206712,278514065947,157708140765),tc=statement("cash_flow",[["cash_opening_balance",44909587972],["net_change_in_cash",-1812830787],["cash_acquisition_adjustment",-579150608],["cash_fx_valuation_effect",-85720689],["cash_fx_translation_effect",2414628449],["cash_closing_balance",44846514337]]);r=auditFinancialReconciliation([tb,tc]);assert.equal(r.valid,true);assert.equal(r.counts.pass,2);assert.equal(r.groups[0].checks.find(x=>x.code==="cash_flow_cash_bridge").expected,44846514337);
const bb=bs(16742289193,4490749088,12251540105),bc=statement("cash_flow",[["cash_opening_balance",151228513],["net_change_in_cash",-97987540],["cash_provision_adjustment",1355541],["cash_closing_balance",54596514]]);r=auditFinancialReconciliation([bb,bc]);assert.equal(r.valid,true);assert.deepEqual(r.counts,{pass:2,review:0,unavailable:2});assert.equal(r.groups[0].checks.filter(x=>x.status==="unavailable").length,2);
console.log("Financial reconciliation audit tests passed (8 cases, including source-grounded Egytrans and TMG FY2025 values).");
const opcf=statement("cash_flow",[
 ["profit_before_tax_and_nci",100],["depreciation_amortization",20],["impairment_inventories",0],
 ["fair_value_revaluation_gain_reversal",-10],["finance_income_reversal",-5],["finance_cost",5],
 ["amortized_cost_financial_asset_income_reversal",0],["share_of_associates_profit_reversal",0],
 ["provisions_charge",2],["expected_credit_losses",1],["provisions_no_longer_required",-1],
 ["finance_lease_interest",1],["gain_on_sale_fixed_assets_adjustment",0],["foreign_currency_revaluation_difference",0],
 ["cash_flow_subtotal_before_working_capital",113],
 ["change_properties_under_development",-20],["change_work_in_process",0],["change_inventories",-5],
 ["change_trade_and_notes_receivables",-3],["change_other_current_assets",-4],["change_suppliers_contractors_notes_payable",10],
 ["change_customer_advance_payments",15],["change_other_non_current_liabilities",0],["change_financial_assets_fvtpl",0],
 ["change_creditors_other_credit_balances",0],["provisions_used",-1],["income_tax_paid",-5],
 ["cash_from_operations",100]
]);
r=auditFinancialReconciliation([opcf]);
assert.equal(r.counts.pass,2);
assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_pre_working_capital_reconciliation").status,"pass");
assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_working_capital_reconciliation").status,"pass");

// Regression: a 0.4967% CFO understatement previously passed under the unsafe 0.5% default.
const largeCfoMismatch=structuredClone(opcf);
for(const item of largeCfoMismatch.line_items) item.value*=30000000;
largeCfoMismatch.line_items.find(x=>x.code==="cash_from_operations").value=2985100000;
r=auditFinancialReconciliation([largeCfoMismatch]);
const cfoCheck=r.groups[0].checks.find(x=>x.code==="operating_cash_working_capital_reconciliation");
assert.equal(cfoCheck.expected,3000000000);
assert.equal(cfoCheck.actual,2985100000);
assert.equal(cfoCheck.difference,-14900000);
assert.equal(cfoCheck.allowed_difference,1);
assert.equal(cfoCheck.status,"review");
const incomplete=statement("cash_flow",[["profit_before_tax_and_nci",100],["cash_flow_subtotal_before_working_capital",100],["cash_from_operations",100]]);
r=auditFinancialReconciliation([incomplete]);
assert.equal(r.counts.unavailable,3);assert.equal(r.groups[0].checks.filter(x=>x.code.startsWith("operating_cash_")&&x.status==="unavailable").length,2);
