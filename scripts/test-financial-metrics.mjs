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
  doc("balance_sheet",[item("current_assets",500),item("current_liabilities",250),item("total_liabilities",600),item("total_equity",400)]),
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
assert.equal(metrics.operating_cash_to_net_profit,1.5);
assert.equal(metrics.free_cash_flow,110);

// Missing values remain unavailable; zero denominators never produce Infinity.
const missing=buildFinancialMetrics([
  doc("income_statement",[item("revenue",0),item("gross_profit",10),item("operating_profit",null),item("net_profit",0)])
]);
const missingMetrics=Object.fromEntries(missing.groups[0].metrics.map(x=>[x.code,x]));
assert.equal(missingMetrics.gross_margin_pct.value,null);
assert.equal(missingMetrics.gross_margin_pct.status,"unavailable");
assert.equal(missingMetrics.net_margin_pct.value,null);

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
