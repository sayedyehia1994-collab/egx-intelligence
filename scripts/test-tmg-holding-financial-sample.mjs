import assert from "node:assert/strict";
import fs from "node:fs";
import { validateStatement } from "./validate-financial-statement.mjs";
import { buildFinancialMetrics } from "./build-financial-metrics.mjs";
import { auditFinancialReconciliation } from "./audit-financial-reconciliation.mjs";
const documents=JSON.parse(fs.readFileSync("data/financial-statements/samples/tmg-holding-2025-consolidated.json","utf8"));assert.equal(documents.length,3);for(const d of documents)assert.equal(validateStatement(d).valid,true);
const metrics=buildFinancialMetrics(documents);assert.equal(metrics.valid,true);const group=metrics.groups[0];assert.equal(group.comparability_warning,true);assert.ok(group.quality_flags.includes("material_fair_value_revaluation_gain"));assert.ok(group.quality_flags.includes("capex_cash_paid_unverified"));
const balance=documents.find(d=>d.statement_type==="balance_sheet");const balanceItems=Object.fromEntries(balance.line_items.map(item=>[item.code,item.value]));assert.equal(balanceItems.total_assets_opening,355173008042);assert.equal(balanceItems.total_assets_closing,436222206712);assert.equal(balanceItems.average_total_assets,395697607377);assert.equal(balanceItems.parent_equity_opening,69153836750);assert.equal(balanceItems.parent_equity_closing,81047576020);assert.equal(balanceItems.average_parent_equity,75100706385);
const metric=code=>group.metrics.find(x=>x.code===code);assert.equal(metric("current_ratio").status,"calculated");assert.ok(Math.abs(metric("current_ratio").value-(299192715801/219307954693))<1e-12);assert.ok(Math.abs(metric("liabilities_to_equity").value-(278514065947/157708140765))<1e-12);assert.ok(Math.abs(metric("gross_margin_pct").value-(20855400384/62495144197*100))<1e-12);assert.ok(Math.abs(metric("operating_margin_pct").value-(23749318272/62495144197*100))<1e-12);assert.ok(Math.abs(metric("net_margin_pct").value-(18201981482/62495144197*100))<1e-12);assert.ok(Math.abs(metric("operating_cash_to_net_profit").value-(8688794247/18201981482))<1e-12);assert.equal(metric("free_cash_flow").status,"unavailable");assert.equal(metric("return_on_assets_pct").status,"calculated");assert.ok(Math.abs(metric("return_on_assets_pct").value-(18201981482/395697607377*100))<1e-12);assert.ok(metric("return_on_assets_pct").warnings.includes("material_fair_value_revaluation_gain"));assert.ok(metric("return_on_assets_pct").warnings.includes("net_profit_includes_non_controlling_interest"));assert.equal(metric("return_on_equity_pct").status,"calculated");assert.ok(Math.abs(metric("return_on_equity_pct").value-(14383890306/75100706385*100))<1e-12);assert.ok(metric("return_on_equity_pct").warnings.includes("material_fair_value_revaluation_gain"));assert.deepEqual(metric("return_on_equity_pct").inputs,["profit_attributable_to_owners","average_parent_equity"]);
assert.ok(metric("operating_margin_pct").warnings.includes("material_fair_value_revaluation_gain"));
assert.ok(metric("net_margin_pct").warnings.includes("material_fair_value_revaluation_gain"));
assert.equal(metric("current_ratio").warnings.length,0);
assert.equal(metric("current_ratio").comparability_warning,true);
assert.ok(metric("free_cash_flow").warnings.includes("capex_cash_paid_unverified"));
const audit=auditFinancialReconciliation(documents);assert.equal(audit.valid,true);assert.deepEqual(audit.counts,{pass:2,review:0,unavailable:0});console.log("TMG Holding FY2025 sample tests passed: 3 audited consolidated statements, 2 reconciliation checks, 8 metrics; source-backed ROA/ROE and fair-value/NCI warnings verified; FCF correctly unavailable.");

const cashFlow=documents.find(d=>d.statement_type==="cash_flow");
const cashItems=Object.fromEntries(cashFlow.line_items.map(item=>[item.code,item]));
const sourceCodes=[
"profit_before_tax_and_nci","depreciation_amortization","impairment_inventories",
"fair_value_revaluation_gain_reversal","finance_income_reversal","finance_cost",
"amortized_cost_financial_asset_income_reversal","share_of_associates_profit_reversal",
"provisions_charge","expected_credit_losses","provisions_no_longer_required",
"finance_lease_interest","gain_on_sale_fixed_assets_adjustment","foreign_currency_revaluation_difference",
"cash_flow_subtotal_before_working_capital","change_properties_under_development","change_work_in_process",
"change_inventories","change_trade_and_notes_receivables","change_other_current_assets",
"change_suppliers_contractors_notes_payable","change_customer_advance_payments",
"change_other_non_current_liabilities","change_financial_assets_fvtpl",
"change_creditors_other_credit_balances","provisions_used","income_tax_paid"
];
for(const code of sourceCodes){assert.equal(cashItems[code].source_page,10);assert.equal(cashItems[code].value_state,"value");}
const adjustmentCodes=sourceCodes.slice(1,14);
const adjustmentSum=adjustmentCodes.reduce((sum,code)=>sum+cashItems[code].value,0);
assert.equal(cashItems.profit_before_tax_and_nci.value+adjustmentSum,cashItems.cash_flow_subtotal_before_working_capital.value);
const workingCapitalCodes=sourceCodes.slice(15);
const workingCapitalSum=workingCapitalCodes.reduce((sum,code)=>sum+cashItems[code].value,0);
assert.equal(cashItems.cash_flow_subtotal_before_working_capital.value+workingCapitalSum,cashItems.cash_from_operations.value);
assert.equal(cashItems.cash_from_operations.value,8688794247);
assert.equal(cashItems.capex_outflow,undefined);
assert.equal(metric("free_cash_flow").status,"unavailable");
