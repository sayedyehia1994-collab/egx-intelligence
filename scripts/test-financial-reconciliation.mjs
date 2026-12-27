import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { auditFinancialReconciliation } from "./audit-financial-reconciliation.mjs";
import { validateStatement } from "./validate-financial-statement.mjs";
function statement(type,items){return{schema_version:1,source:{id:"test-source",url:"https://example.com/report.pdf",retrieved_at:"2026-12-26T10:00:00Z"},issuer:{name:"Test issuer"},instrument:{source_ticker:"TEST.CA",canonical_id:"EGX-TEST"},statement_type:type,period:{start:"2026-01-01",end:"2026-12-31",kind:"annual"},reporting_basis:"consolidated",currency:"EGP",unit_scale:1,publication:{published_at:"2026-12-20",audit_status:"audited"},line_items:items.map(([code,value])=>({code,label:code,value,value_state:value===null?"missing":"value",source_page:1}))};}
const bs=(a,l,e)=>statement("balance_sheet",[["total_assets",a],["total_liabilities",l],["total_equity",e]]),cf=(o,n,c)=>statement("cash_flow",[["cash_opening_balance",o],["net_change_in_cash",n],["cash_closing_balance",c]]);
let r=auditFinancialReconciliation([bs(150,90,60),cf(20,15,35)]);assert.equal(r.valid,true);assert.equal(r.counts.pass,2);
r=auditFinancialReconciliation([bs(150,90,55)]);assert.equal(r.counts.review,1);assert.equal(r.groups[0].checks[0].status,"review");
r=auditFinancialReconciliation([bs(150,90,null)]);assert.equal(r.counts.unavailable,1);
r=auditFinancialReconciliation([bs(150,90,60),bs(150,90,60)]);assert.equal(r.valid,false);assert.match(r.errors[0],/duplicate_statement_type/);
r=auditFinancialReconciliation([bs(150,90,60)],{absolute:-1,relative:0.01});assert.equal(r.valid,false);assert.equal(r.errors[0],"invalid_tolerance");
const scaledBalance=bs(150,90,60.5);scaledBalance.unit_scale=1000;
r=auditFinancialReconciliation([scaledBalance]);
assert.equal(r.tolerance_unit,"base_currency");
assert.equal(r.groups[0].checks[0].status,"review");
assert.equal(r.groups[0].checks[0].difference,-0.5);
assert.equal(r.groups[0].checks[0].allowed_difference,0.001);
assert.equal(r.groups[0].checks[0].difference_base_currency,-500);
assert.equal(r.groups[0].checks[0].allowed_difference_base_currency,1);
assert.equal(r.groups[0].tolerance_applied.absolute_base_currency,1);
// Inclusive one-base-unit boundaries must pass in both balance-sheet and cash-bridge arithmetic after unit scaling.
const scaledBoundary=bs(150,90,60.001);scaledBoundary.unit_scale=1000;
const scaledBoundaryReport=auditFinancialReconciliation([scaledBoundary]);
assert.equal(scaledBoundaryReport.groups[0].checks[0].status,"pass");
assert.ok(Math.abs(Math.abs(scaledBoundaryReport.groups[0].checks[0].difference_base_currency)-1)<1e-9);
const scaledAboveBoundary=bs(150,90,60.0011);scaledAboveBoundary.unit_scale=1000;
assert.equal(auditFinancialReconciliation([scaledAboveBoundary]).groups[0].checks[0].status,"review");
const largeScaledOverage=bs(1e12+0.002,0,1e12);largeScaledOverage.unit_scale=1000;
assert.equal(auditFinancialReconciliation([largeScaledOverage]).groups[0].checks[0].status,"review");
const zeroToleranceRounding=bs(150,90,60.00000000000001);
assert.equal(auditFinancialReconciliation([zeroToleranceRounding],{absolute:0,relative:0}).groups[0].checks[0].status,"review");
const scaledCashBoundary=cf(0.1,0.2,0.299);scaledCashBoundary.unit_scale=1000;
const scaledCashBoundaryCheck=auditFinancialReconciliation([scaledCashBoundary]).groups[0].checks.find(x=>x.code==="cash_flow_cash_bridge");
assert.equal(scaledCashBoundaryCheck.status,"pass");
const scaledCashAboveBoundary=cf(0.1,0.2,0.2988);scaledCashAboveBoundary.unit_scale=1000;
assert.equal(auditFinancialReconciliation([scaledCashAboveBoundary]).groups[0].checks.find(x=>x.code==="cash_flow_cash_bridge").status,"review");
const baseBoundary=bs(150000,90000,60001);
assert.equal(auditFinancialReconciliation([baseBoundary]).groups[0].checks[0].status,"pass");
const explicitScaledOverride=auditFinancialReconciliation([scaledBalance],{absolute:0.5,relative:0});
assert.equal(explicitScaledOverride.tolerance_unit,"source_units");
assert.equal(explicitScaledOverride.groups[0].checks[0].status,"pass");
assert.equal(explicitScaledOverride.groups[0].checks[0].allowed_difference,0.5);
const scaledCashFlow=cf(20,15,34.5);scaledCashFlow.unit_scale=1000;
const scaledCashDefault=auditFinancialReconciliation([scaledCashFlow]);
const scaledCashCheck=scaledCashDefault.groups[0].checks.find(x=>x.code==="cash_flow_cash_bridge");
assert.equal(scaledCashCheck.status,"review");
assert.equal(scaledCashCheck.difference,-0.5);
assert.equal(scaledCashCheck.allowed_difference,0.001);
assert.equal(scaledCashCheck.difference_base_currency,-500);
assert.equal(scaledCashCheck.allowed_difference_base_currency,1);
const explicitScaledCashOverride=auditFinancialReconciliation([scaledCashFlow],{absolute:0.5,relative:0});
const explicitScaledCashCheck=explicitScaledCashOverride.groups[0].checks.find(x=>x.code==="cash_flow_cash_bridge");
assert.equal(explicitScaledCashCheck.status,"pass");
assert.equal(explicitScaledCashCheck.allowed_difference,0.5);
assert.equal(explicitScaledCashCheck.allowed_difference_base_currency,500);
const invalid=bs(150,90,60);invalid.instrument.canonical_id="";r=auditFinancialReconciliation([invalid]);assert.equal(r.valid,false);
const eb=bs(1640904160,527097677,1113806483),ec=statement("cash_flow",[["cash_opening_balance",231033642],["net_change_in_cash",31121462],["cash_fx_effect",1399034],["cash_impairment_adjustment",-197702],["cash_closing_balance",263356436]]);r=auditFinancialReconciliation([eb,ec]);assert.equal(r.valid,true);assert.equal(r.counts.pass,2);
const tb=bs(436222206712,278514065947,157708140765),tc=statement("cash_flow",[["cash_opening_balance",44909587972],["net_change_in_cash",-1812830787],["cash_acquisition_adjustment",-579150608],["cash_fx_valuation_effect",-85720689],["cash_fx_translation_effect",2414628449],["cash_closing_balance",44846514337]]);r=auditFinancialReconciliation([tb,tc]);assert.equal(r.valid,true);assert.equal(r.counts.pass,2);assert.equal(r.groups[0].checks.find(x=>x.code==="cash_flow_cash_bridge").expected,44846514337);
const bb=bs(16742289193,4490749088,12251540105),bc=statement("cash_flow",[["cash_opening_balance",151228513],["net_change_in_cash",-97987540],["cash_provision_adjustment",1355541],["cash_closing_balance",54596514]]);r=auditFinancialReconciliation([bb,bc]);assert.equal(r.valid,true);assert.deepEqual(r.counts,{pass:2,review:0,unavailable:2});assert.equal(r.groups[0].checks.filter(x=>x.status==="unavailable").length,2);

const egyProfile={profit_before_tax_code:"profit_before_tax",adjustment_codes:["ppe_depreciation","intangible_amortization","right_of_use_amortization","interest_income_reversal","equity_method_income_reversal","finance_cost","fvtpl_net_change","listed_notes_trading_gain_reversal","capital_gain_reversal","foreign_currency_translation_difference","bargain_purchase_gain_reversal"],subtotal_code:"cash_flow_subtotal_before_working_capital",working_capital_codes:["change_inventory","change_trade_receivables_and_debtors","change_due_from_related_parties","change_trade_other_payables","change_due_to_related_parties","change_provisions"],operating_cash_before_deductions_code:"cash_flow_from_operating_activities",net_operating_cash_code:"cash_from_operations",post_operating_deduction_codes:["income_tax_paid","employee_dividends_paid"]};
const egyCf=statement("cash_flow",[["profit_before_tax",144982243],["ppe_depreciation",36477185],["intangible_amortization",185593],["right_of_use_amortization",6276021],["interest_income_reversal",-13988160],["equity_method_income_reversal",-19160774],["finance_cost",16687971],["fvtpl_net_change",-3692916],["listed_notes_trading_gain_reversal",-99602],["capital_gain_reversal",-155978],["foreign_currency_translation_difference",20474317],["bargain_purchase_gain_reversal",-70952999],["cash_flow_subtotal_before_working_capital",117032901],["change_inventory",-10950737],["change_trade_receivables_and_debtors",14951890],["change_due_from_related_parties",-1605701],["change_trade_other_payables",-42161577],["change_due_to_related_parties",165384],["change_provisions",116485],["cash_flow_from_operating_activities",77548645],["income_tax_paid",-38465837],["employee_dividends_paid",-12112635],["cash_from_operations",26970173]]);
egyCf.operating_cash_reconciliation=egyProfile;r=auditFinancialReconciliation([egyCf]);
assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_pre_working_capital_reconciliation").status,"pass");
assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_working_capital_reconciliation").status,"pass");
assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_post_subtotal_deductions_reconciliation").status,"pass");
const egyCombinedBridge={...egyProfile};delete egyCombinedBridge.operating_cash_before_deductions_code;const egyFallback=statement("cash_flow",egyCf.line_items.map(item=>[item.code,item.value]));egyFallback.operating_cash_reconciliation=egyCombinedBridge;r=auditFinancialReconciliation([egyFallback]);assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_working_capital_and_post_deductions_reconciliation").status,"pass");assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_working_capital_and_post_deductions_reconciliation").actual,26970173);
const bonyProfile={profit_before_tax_code:"profit_before_tax",adjustment_codes:["depreciation_fixed_assets","fair_value_investment_property_gain_reversal","interest_receivable_on_loans","interest_income_reversal","impairment_financial_assets","fvtpl_financial_asset_gain_reversal"],subtotal_code:"cash_flow_subtotal_before_working_capital",working_capital_codes:["change_units_available_for_sale","change_loans_due_from_sales","change_trade_receivables_prepayments","change_maintenance_and_refundable_deposits","change_trade_other_payables"],operating_cash_before_deductions_code:"cash_flow_generated_from_operating_activities",net_operating_cash_code:"cash_from_operations",post_operating_deduction_codes:["income_tax_paid"]};
const bonyCf=statement("cash_flow",[["profit_before_tax",2463418012],["depreciation_fixed_assets",5500460],["fair_value_investment_property_gain_reversal",-2230308010],["interest_receivable_on_loans",293752443],["interest_income_reversal",-19217463],["impairment_financial_assets",1807695],["fvtpl_financial_asset_gain_reversal",-16783575],["cash_flow_subtotal_before_working_capital",498169562],["change_units_available_for_sale",-194256],["change_loans_due_from_sales",164526747],["change_trade_receivables_prepayments",-108600810],["change_maintenance_and_refundable_deposits",32298770],["change_trade_other_payables",28954577],["cash_flow_generated_from_operating_activities",615154590],["income_tax_paid",-37146067],["cash_from_operations",578008523]]);
bonyCf.operating_cash_reconciliation=bonyProfile;r=auditFinancialReconciliation([bonyCf]);
assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_pre_working_capital_reconciliation").status,"pass");
assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_working_capital_reconciliation").status,"pass");
assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_post_subtotal_deductions_reconciliation").status,"pass");
const bonyCombinedBridge={...bonyProfile};delete bonyCombinedBridge.operating_cash_before_deductions_code;const bonyFallback=statement("cash_flow",bonyCf.line_items.map(item=>[item.code,item.value]));bonyFallback.operating_cash_reconciliation=bonyCombinedBridge;r=auditFinancialReconciliation([bonyFallback]);assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_working_capital_and_post_deductions_reconciliation").status,"pass");assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_working_capital_and_post_deductions_reconciliation").actual,578008523);
console.log("Issuer-specific operating-cash reconciliation tests passed (EGYTRANS and Bonyan FY2025).");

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
const incomplete=statement("cash_flow",[["profit_before_tax_and_nci",100],["cash_flow_subtotal_before_working_capital",100],["cash_from_operations",100]]);
r=auditFinancialReconciliation([incomplete]);
assert.equal(r.counts.unavailable,3);assert.equal(r.groups[0].checks.filter(x=>x.code.startsWith("operating_cash_")&&x.status==="unavailable").length,2);


const fawryProfile={profit_before_tax_code:"profit_before_tax",adjustment_codes:["depreciation_and_amortization","provisions_formed","provisions_formed_for_financing_risk","expected_credit_loss_reverse","employee_stock_ownership_plan_expenses","fvtpl_revaluation_gain_reverse","credit_interest_reversal","share_of_associates_jv_losses_gains","unrealized_foreign_currency_exchange_gain","gain_on_sale_fixed_assets_reverse","finance_expenses","investment_associate_change_effect"],subtotal_code:"cash_flow_subtotal_before_working_capital",working_capital_codes:["change_inventory","change_advances_to_billers","change_debtors_other_debit_balances","change_accounts_notes_receivable","change_loans_to_customers","change_accounts_notes_payable","change_accounts_payable_billers","change_merchants_prepaid_balances","change_retailer_pos_security_deposits","change_creditors_other_credit_balances","provisions_used"],net_operating_cash_code:"cash_from_operations",post_operating_deduction_codes:["income_tax_paid","proceeds_from_credit_interest"]};
const fawryCf=statement("cash_flow",[["profit_before_tax",4057242038],["depreciation_and_amortization",696996881],["provisions_formed",88498482],["provisions_formed_for_financing_risk",350437517],["expected_credit_loss_reverse",-2439541],["employee_stock_ownership_plan_expenses",40377879],["fvtpl_revaluation_gain_reverse",-5444711],["credit_interest_reversal",-1043090728],["share_of_associates_jv_losses_gains",1676442],["unrealized_foreign_currency_exchange_gain",11600995],["gain_on_sale_fixed_assets_reverse",-53237726],["finance_expenses",107470443],["investment_associate_change_effect",-12776536],["cash_flow_subtotal_before_working_capital",4237311435],["change_inventory",-33226647],["change_advances_to_billers",-391308223],["change_debtors_other_debit_balances",-571339669],["change_accounts_notes_receivable",-351387385],["change_loans_to_customers",-2577164596],["change_accounts_notes_payable",49840284],["change_accounts_payable_billers",653908618],["change_merchants_prepaid_balances",1510713711],["change_retailer_pos_security_deposits",15565913],["change_creditors_other_credit_balances",335568687],["provisions_used",-292886007],["income_tax_paid",-549164823],["proceeds_from_credit_interest",958517022],["cash_from_operations",2994948320]]);
fawryCf.operating_cash_reconciliation=fawryProfile;r=auditFinancialReconciliation([fawryCf]);
assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_pre_working_capital_reconciliation").status,"pass");
assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_working_capital_and_post_deductions_reconciliation").status,"pass");
console.log("Fawry FY2025 combined working-capital and post-subtotal operating-cash bridge test passed.");

// A distinct intermediate and net target must still be reconciled when no post-subtotal deductions are listed.
const noDeduction=statement("cash_flow",[["profit_before_tax",100],["adjustment",0],["cash_flow_subtotal_before_working_capital",100],["wc_change",0],["cash_before_deductions",100],["cash_from_operations",98]]);noDeduction.operating_cash_reconciliation={profit_before_tax_code:"profit_before_tax",adjustment_codes:["adjustment"],subtotal_code:"cash_flow_subtotal_before_working_capital",working_capital_codes:["wc_change"],operating_cash_before_deductions_code:"cash_before_deductions",net_operating_cash_code:"cash_from_operations"};r=auditFinancialReconciliation([noDeduction]);assert.equal(r.groups[0].checks.find(x=>x.code==="operating_cash_post_subtotal_deductions_reconciliation").status,"review");

// Profile keys must be recognized, and a source line may belong to only one bridge role.
const typoProfile=statement("cash_flow",[["profit_before_tax",100],["cash_flow_subtotal_before_working_capital",100],["cash_from_operations",100]]);typoProfile.operating_cash_reconciliation={net_operating_cash_cod:"cash_from_operations"};assert.ok(validateStatement(typoProfile).errors.some(x=>x.startsWith("unknown_operating_cash_profile_key:")));
const overlapProfile=statement("cash_flow",[["profit_before_tax",100],["shared_adjustment",0],["cash_flow_subtotal_before_working_capital",100],["cash_from_operations",100]]);overlapProfile.operating_cash_reconciliation={profit_before_tax_code:"profit_before_tax",adjustment_codes:["shared_adjustment"],working_capital_codes:["shared_adjustment"],subtotal_code:"cash_flow_subtotal_before_working_capital",net_operating_cash_code:"cash_from_operations"};assert.ok(validateStatement(overlapProfile).errors.some(x=>x.startsWith("duplicate_operating_cash_profile_reference:shared_adjustment:")));


// Large balance-sheet discrepancies below the former 0.5% threshold must not pass.
const largeBalanceMismatch=bs(21242162558,8000000000,13342162558);
r=auditFinancialReconciliation([largeBalanceMismatch]);
assert.equal(r.groups[0].checks[0].status,"review");
assert.equal(r.groups[0].checks[0].difference,-100000000);
assert.equal(r.groups[0].checks[0].allowed_difference,1);

// A CFO mismatch of EGP 14.9m was within the former 0.5% allowance (EGP 15m).
// The interim default must now flag it for review.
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

// An issuer-specific profile makes its operating-cash bridges required.
// Missing source values remain visible as unavailable, but cannot be mistaken for a successful audit run.
const profileWithMissingSourceValue=structuredClone(egyCf);
const missingAdjustment=profileWithMissingSourceValue.line_items.find(x=>x.code==="ppe_depreciation");
missingAdjustment.value=null;
missingAdjustment.value_state="missing";
r=auditFinancialReconciliation([profileWithMissingSourceValue]);
const requiredMissingCheck=r.groups[0].checks.find(x=>x.code==="operating_cash_pre_working_capital_reconciliation");
assert.equal(requiredMissingCheck.status,"unavailable");
assert.equal(requiredMissingCheck.required,true);
assert.equal(r.required_unavailable,1);
assert.equal(r.counts.unavailable,2); // Includes the unrelated unavailable cash-balance bridge, which is not profile-required.
const ordinaryPartialStatement=auditFinancialReconciliation([cf(20,null,35)]);
assert.equal(ordinaryPartialStatement.required_unavailable,0);

 // Exercise the CLI contract, not only the in-memory report. A profile-bearing
 // statement with a missing required bridge must fail; ordinary unavailable
 // cash-flow data without a declared profile remains a diagnostic, not a failure.
 const cliDir=fs.mkdtempSync(path.join(os.tmpdir(),"egx-reconciliation-cli-"));
 try {
   const cliInput=path.join(cliDir,"statement.json");
   fs.writeFileSync(cliInput,JSON.stringify(profileWithMissingSourceValue));
   const requiredCli=spawnSync(process.execPath,[fileURLToPath(new URL("./audit-financial-reconciliation.mjs",import.meta.url)),"--input",cliInput],{encoding:"utf8"});
   assert.equal(requiredCli.status,1,requiredCli.stderr||requiredCli.stdout);
   fs.writeFileSync(cliInput,JSON.stringify(cf(20,null,35)));
   const ordinaryCli=spawnSync(process.execPath,[fileURLToPath(new URL("./audit-financial-reconciliation.mjs",import.meta.url)),"--input",cliInput],{encoding:"utf8"});
   assert.equal(ordinaryCli.status,0,ordinaryCli.stderr||ordinaryCli.stdout);
 } finally {
   fs.rmSync(cliDir,{recursive:true,force:true});
 }
