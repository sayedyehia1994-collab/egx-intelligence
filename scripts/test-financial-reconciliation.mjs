import assert from "node:assert/strict";
import { auditFinancialReconciliation } from "./audit-financial-reconciliation.mjs";

function statement(type, items) {
  return { schema_version:1, source:{id:"test-source",url:"https://example.com/report.pdf",retrieved_at:"2026-12-26T10:00:00Z"},
    issuer:{name:"Test issuer"}, instrument:{source_ticker:"TEST.CA",canonical_id:"EGX-TEST"},
    statement_type:type, period:{start:"2026-01-01",end:"2026-12-31",kind:"annual"},
    reporting_basis:"consolidated",currency:"EGP",unit_scale:1,
    publication:{published_at:"2026-12-20",audit_status:"audited"},
    line_items:items.map(([code,value])=>({code,label:code,value,value_state:value===null?"missing":"value",source_page:1})) };
}
const bs = (a,l,e)=>statement("balance_sheet",[["total_assets",a],["total_liabilities",l],["total_equity",e]]);
const cf = (o,n,c)=>statement("cash_flow",[["cash_opening_balance",o],["net_change_in_cash",n],["cash_closing_balance",c]]);
let r=auditFinancialReconciliation([bs(150,90,60),cf(20,15,35)]);
assert.equal(r.valid,true); assert.equal(r.counts.pass,2);
r=auditFinancialReconciliation([bs(150,90,55)]);
assert.equal(r.counts.review,1); assert.equal(r.groups[0].checks[0].status,"review");
r=auditFinancialReconciliation([bs(150,90,null)]);
assert.equal(r.counts.unavailable,1);
r=auditFinancialReconciliation([bs(150,90,60),bs(150,90,60)]);
assert.equal(r.valid,false); assert.match(r.errors[0],/duplicate_statement_type/);
r=auditFinancialReconciliation([bs(150,90,60)],{absolute:-1,relative:0.01});
assert.equal(r.valid,false); assert.equal(r.errors[0],"invalid_tolerance");
const invalid=bs(150,90,60); invalid.instrument.canonical_id="";
r=auditFinancialReconciliation([invalid]); assert.equal(r.valid,false);
// Source-grounded regression values transcribed from Egytrans (ETRS.CA; ISIN EGS42051C010)
 // Annual Report 2025 consolidated statements: financial position pp.180-181; cash flows pp.186-187.
 // Official issuer PDF: https://www.ir.egytrans.com/User/assets/img/Investors/Reportes%20Content/Annual%20Reports/Allanualimgsandpdf/Financial-Statements-Annual-2025.pdf
const egytransBalance=bs(1640904160,527097677,1113806483);
const egytransCash=statement("cash_flow",[
 ["cash_opening_balance",231033642],
 ["net_change_in_cash",31121462],
 ["cash_fx_effect",1399034],
 ["cash_impairment_adjustment",-197702],
 ["cash_closing_balance",263356436]
]);
r=auditFinancialReconciliation([egytransBalance,egytransCash]);
assert.equal(r.valid,true);
assert.equal(r.counts.pass,2);
assert.equal(r.groups[0].checks.find(x=>x.code==="cash_flow_cash_bridge").expected,263356436);

console.log("Financial reconciliation audit tests passed (7 cases, including source-grounded Egytrans 2025 values).");
