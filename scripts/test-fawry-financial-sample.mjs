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
assert.deepEqual(audit.counts,{pass:2,review:0,unavailable:0});
console.log("Fawry FY2025 source-sample PASS: 3 audited statements, 9 metrics, 2 reconciliations.");


const cashFlow=documents.find(document=>document.statement_type==="cash_flow");
const cashItems=Object.fromEntries(cashFlow.line_items.map(item=>[item.code,item]));
const sourceCodes=[
"profit_before_tax","depreciation_amortization","provisions_formed","financing_risk_provisions_formed",
"expected_credit_loss_reversal","employee_stock_ownership_plan_expense","fvpl_investment_revaluation_gain_reversal",
"credit_interest_reversal","share_of_associates_profit_loss","unrealized_foreign_currency_exchange_gain",
"gain_on_sale_fixed_assets_reversal","finance_expenses","change_investment_in_associate",
"operating_gain_before_working_capital","change_inventory","change_advances_to_billers",
"change_debtors_other_debit_balances","change_accounts_notes_receivable","change_loans_to_customers",
"change_accounts_notes_payable","change_accounts_payable_billers","change_merchants_prepaid_balances",
"change_retailer_pos_security_deposits","change_creditors_other_credit_balances","provisions_used",
"net_changes_in_working_capital","income_tax_paid","proceeds_from_credit_interest"
];
for(const code of sourceCodes){assert.equal(cashItems[code].source_page,7);assert.equal(cashItems[code].value_state,"value");}
const adjustmentCodes=sourceCodes.slice(1,13);
const adjustmentSum=adjustmentCodes.reduce((sum,code)=>sum+cashItems[code].value,0);
assert.equal(cashItems.profit_before_tax.value+adjustmentSum,cashItems.operating_gain_before_working_capital.value);
const workingCapitalCodes=sourceCodes.slice(14,25);
const workingCapitalSum=workingCapitalCodes.reduce((sum,code)=>sum+cashItems[code].value,0);
assert.equal(workingCapitalSum,cashItems.net_changes_in_working_capital.value);
assert.equal(cashItems.operating_gain_before_working_capital.value+workingCapitalSum+cashItems.income_tax_paid.value+cashItems.proceeds_from_credit_interest.value,cashItems.cash_from_operations.value);
assert.equal(cashItems.cash_from_operations.value,2994948320);
assert.equal(cashItems.change_due_from_related_parties,undefined);
