import assert from "node:assert/strict";
import { buildFinancialMetrics } from "./build-financial-metrics.mjs";

const common = {
  schema_version:1,
  source:{id:"test",url:"https://example.com/report",retrieved_at:"2026-12-26T00:00:00Z"},
  issuer:{name:"Test Issuer"},
  instrument:{source_ticker:"TEST.CA",canonical_id:"EGX:TEST"},
  period:{start:"2026-01-01",end:"2026-09-30",kind:"nine_month"},
  reporting_basis:"consolidated",
  currency:"EGP",
  unit_scale:1000,
  publication:{published_at:"2026-10-20",audit_status:"reviewed"}
};
function doc(statement_type, line_items, overrides={}) {
  return {...structuredClone(common),statement_type,line_items,...overrides};
}
function item(code,value) {
  return {code,label:code,value,value_state:value===null?"missing":"value",source_page:1};
}

const docs=[
  doc("income_statement",[item("revenue",1000),item("gross_profit",400),item("operating_profit",200),item("net_profit",100)]),
  doc("balance_sheet",[item("current_assets",500),item("current_liabilities",250),item("total_liabilities",600),item("total_assets",1000),item("total_equity",400)]),
  doc("cash_flow",[item("cash_from_operations",150),item("capex_outflow",40)])
];
const result=buildFinancialMetrics(docs);
assert.equal(result.valid,true);
const metrics=Object.fromEntries(result.groups[0].metrics.map(x=>[x.code,x.value]));
assert.equal(metrics.gross_margin_pct,40);
assert.equal(metrics.operating_margin_pct,20);
assert.equal(metrics.net_margin_pct,10);
assert.equal(metrics.current_ratio,2);
assert.equal(metrics.liabilities_to_equity,1.5);
assert.equal(metrics.working_capital,250);
assert.equal(metrics.liabilities_to_assets_pct,60);
assert.equal(metrics.operating_cash_to_net_profit,1.5);
assert.equal(metrics.operating_cash_flow_margin_pct,15);
assert.equal(metrics.free_cash_flow,110);
const unavailableReturns = Object.fromEntries(result.groups[0].metrics.filter(x=>["return_on_assets_pct","return_on_equity_pct"].includes(x.code)).map(x=>[x.code,x]));
assert.equal(unavailableReturns.return_on_assets_pct.status,"unavailable");
assert.equal(unavailableReturns.return_on_equity_pct.status,"unavailable");

// ROA/ROE are calculated only from explicit average-balance and owner-attributable bridges.
const bridged = buildFinancialMetrics([
  doc("income_statement",[item("revenue",1000),item("gross_profit",400),item("operating_profit",200),item("net_profit",100),item("profit_attributable_to_owners",60)]),
  doc("balance_sheet",[item("current_assets",500),item("current_liabilities",250),item("total_liabilities",600),item("total_equity",400),item("average_total_assets",500),item("average_parent_equity",250)])
]);
const bridgedMetrics = Object.fromEntries(bridged.groups[0].metrics.map(x=>[x.code,x]));
assert.equal(bridgedMetrics.return_on_assets_pct.value,20);
assert.equal(bridgedMetrics.return_on_equity_pct.value,24);
assert.deepEqual(bridgedMetrics.return_on_equity_pct.inputs,["profit_attributable_to_owners","average_parent_equity"]);

// Existing issuer samples use net_profit_attributable_to_parent; preserve this verified alias for ROE.
const parentProfitAlias = buildFinancialMetrics([
  doc("income_statement",[item("revenue",1000),item("gross_profit",400),item("operating_profit",200),item("net_profit",100),item("net_profit_attributable_to_parent",60)]),
  doc("balance_sheet",[item("average_total_assets",500),item("average_parent_equity",250)])
]);
const parentAliasRoe = parentProfitAlias.groups[0].metrics.find(x=>x.code==="return_on_equity_pct");
assert.equal(parentAliasRoe.value,24);
assert.deepEqual(parentAliasRoe.inputs,["net_profit_attributable_to_parent","average_parent_equity"]);

// Zero/negative average denominators and missing owner profit never produce a return ratio.
const invalidBridge = buildFinancialMetrics([
  doc("income_statement",[item("revenue",1000),item("gross_profit",400),item("operating_profit",200),item("net_profit",100)]),
  doc("balance_sheet",[item("average_total_assets",0),item("average_parent_equity",-10)])
]);
const invalidReturns = Object.fromEntries(invalidBridge.groups[0].metrics.map(x=>[x.code,x]));
assert.equal(invalidReturns.return_on_assets_pct.value,null);
assert.equal(invalidReturns.return_on_equity_pct.value,null);

// Missing values remain unavailable; zero denominators never produce Infinity.
const missing=buildFinancialMetrics([
  doc("income_statement",[item("revenue",0),item("gross_profit",10),item("operating_profit",null),item("net_profit",0)])
]);
const missingMetrics=Object.fromEntries(missing.groups[0].metrics.map(x=>[x.code,x]));
assert.equal(missingMetrics.gross_margin_pct.value,null);
assert.equal(missingMetrics.gross_margin_pct.status,"unavailable");
assert.equal(missingMetrics.net_margin_pct.value,null);
const zeroRevenueCash = buildFinancialMetrics([doc("income_statement",[item("revenue",0),item("net_profit",10)]),doc("cash_flow",[item("cash_from_operations",50)])]);
assert.equal(zeroRevenueCash.groups[0].metrics.find(x=>x.code==="operating_cash_flow_margin_pct").status,"unavailable");

// Standalone and consolidated records must never be blended.
const standalone=doc("balance_sheet",[item("current_assets",100),item("current_liabilities",50)],{reporting_basis:"standalone"});
const separated=buildFinancialMetrics([docs[0],standalone]);
assert.equal(separated.groups.length,2);
assert.deepEqual(separated.groups.map(x=>x.reporting_basis).sort(),["consolidated","standalone"]);

// Different period boundaries are separate groups, not silently combined.
const shifted=doc("balance_sheet",[item("current_assets",100),item("current_liabilities",50)],{period:{start:"2026-01-01",end:"2026-06-30",kind:"half_year"}});
assert.equal(buildFinancialMetrics([docs[0],shifted]).groups.length,2);

// Admission is tied to the full financial-statement data contract.
const missingProvenance = doc("income_statement",[item("revenue",100),item("gross_profit",40)],{source:null});
const rejected = buildFinancialMetrics([missingProvenance]);
assert.equal(rejected.valid,false);
assert.ok(rejected.errors.some(x=>x.includes("invalid_source_id")));
assert.equal(rejected.groups.length,0);

// Invalid current-liability denominators must not produce a misleading current ratio.
const invalidLiquidity = buildFinancialMetrics([
  doc("balance_sheet",[item("current_assets",100),item("current_liabilities",-20)])
]);
const invalidCurrentRatio = invalidLiquidity.groups[0].metrics.find(x=>x.code==="current_ratio");
assert.equal(invalidCurrentRatio.value,null);
assert.equal(invalidCurrentRatio.status,"unavailable");

// Non-positive equity must not produce a misleading leverage ratio.
const negativeEquity = doc("balance_sheet",[item("total_liabilities",600),item("total_equity",-100)]);
const leverage = buildFinancialMetrics([negativeEquity]);
const leverageMetric = leverage.groups[0].metrics.find(x=>x.code==="liabilities_to_equity");
assert.equal(leverageMetric.value,null);
assert.equal(leverageMetric.status,"unavailable");

// Duplicate statement type for the same identity and period is rejected.
const duplicate=buildFinancialMetrics([docs[0],docs[0]]);
assert.equal(duplicate.valid,false);
assert.ok(duplicate.errors.some(x=>x.startsWith("duplicate_statement_type_for_period:")));


const warnedDocs = [
  doc("income_statement",[item("revenue",100),item("gross_profit",30),item("operating_profit",25),item("net_profit",20)],{quality_flags:["material_fair_value_revaluation_gain","year_over_year_comparability_limited"]}),
  doc("balance_sheet",[item("current_assets",80),item("current_liabilities",40),item("total_liabilities",60),item("total_equity",40)],{quality_flags:["year_over_year_comparability_limited"]}),
  doc("cash_flow",[item("cash_from_operations",10),item("capex_outflow",null)],{quality_flags:["capex_cash_paid_unverified"]})
];
const warned = buildFinancialMetrics(warnedDocs);
assert.equal(warned.valid,true);
const warnedByCode = Object.fromEntries(warned.groups[0].metrics.map(x=>[x.code,x]));
assert.deepEqual(warnedByCode.operating_margin_pct.warnings,["material_fair_value_revaluation_gain"]);
assert.deepEqual(warnedByCode.net_margin_pct.warnings,["material_fair_value_revaluation_gain"]);
assert.deepEqual(warnedByCode.current_ratio.warnings,[]);
assert.equal(warnedByCode.current_ratio.comparability_warning,true);
assert.equal(warnedByCode.free_cash_flow.status,"unavailable");
assert.deepEqual(warnedByCode.free_cash_flow.warnings,["capex_cash_paid_unverified"]);
assert.equal(warnedByCode.gross_margin_pct.warnings.length,0);

console.log("Financial metrics tests passed, including metric-level quality warnings.");
