import assert from "node:assert/strict";
import { normalizeExtractedStatement, normalizeLabel } from "./normalize-financial-statement.mjs";

const base={
 schema_version:1,
 source:{id:"issuer_report",url:"https://example.com/filing.pdf",retrieved_at:"2026-12-26T10:00:00Z"},
 issuer:{name:"Test Company"},
 instrument:{source_ticker:"TEST.CA",canonical_id:"EGX:TEST"},
 statement_type:"income_statement",
 period:{start:"2026-01-01",end:"2026-09-30",kind:"nine_month"},
 reporting_basis:"consolidated",
 currency:"EGP",unit_scale:1000,
 publication:{published_at:"2026-10-20",audit_status:"reviewed"}
};
const raw={...base,raw_line_items:[
 {label:"Revenue",value:1200,value_state:"value",source_page:4},
 {label:"مجمل الربح",value:360,value_state:"value",source_page:4},
 {label:"صافي الربح",value:120,value_state:"value",source_page:4}
]};
const result=normalizeExtractedStatement(raw);
assert.equal(result.valid,true);
assert.deepEqual(result.document.line_items.map(x=>x.code),["revenue","gross_profit","net_profit"]);
assert.equal(result.document.line_items[1].source_label,"مجمل الربح");
assert.equal(normalizeLabel("  إِجماليُ الأصول  "),"اجمالي الاصول");

const unknown=normalizeExtractedStatement({...base,raw_line_items:[{label:"Other comprehensive income",value:4,value_state:"value"}]});
assert.equal(unknown.valid,false);
assert.ok(unknown.errors.some(x=>x.includes("unmapped_source_label")));
assert.equal(unknown.document,null);

const duplicate=normalizeExtractedStatement({...base,raw_line_items:[
 {label:"Revenue",value:100,value_state:"value"},
 {label:"Sales",value:100,value_state:"value"}
]});
assert.equal(duplicate.valid,false);
assert.ok(duplicate.errors.includes("duplicate_normalized_line_item:revenue"));

const missing=normalizeExtractedStatement({...base,raw_line_items:[{label:"Revenue",value:null,value_state:"missing"}]});
assert.equal(missing.valid,true);
assert.equal(missing.document.line_items[0].value,null);

const cashFlowRaw={...base,statement_type:"cash_flow",raw_line_items:[
 {label:"Cash and cash equivalents at beginning of period",value:200,value_state:"value",source_page:8},
 {label:"صافي التغير في النقدية وما في حكمها",value:35,value_state:"value",source_page:8},
 {label:"Cash and cash equivalents at end of period",value:235,value_state:"value",source_page:8}
]};
const cashFlow=normalizeExtractedStatement(cashFlowRaw);
assert.equal(cashFlow.valid,true);
assert.deepEqual(cashFlow.document.line_items.map(x=>x.code),[
 "cash_opening_balance","net_change_in_cash","cash_closing_balance"
]);

const egytransLabels=normalizeExtractedStatement({...base,statement_type:"balance_sheet",raw_line_items:[
 {label:"Total shareholder’s Equity",value:1113806483,value_state:"value",source_page:181}
]});
assert.equal(egytransLabels.valid,true);
assert.equal(egytransLabels.document.line_items[0].code,"total_equity");

const egytransCashLabels=normalizeExtractedStatement({...base,statement_type:"cash_flow",raw_line_items:[
 {label:"Cash and cash equivalent at the beginning of the year",value:231033642,value_state:"value",source_page:187},
 {label:"Net change in cash and cash equivalent during the year",value:31121462,value_state:"value",source_page:187},
 {label:"Foreign translation difference on cash and cash equivalent dominated in foreign currency",value:1399034,value_state:"value",source_page:187},
 {label:"Expected credit loss in bank deposits",value:-197702,value_state:"value",source_page:187},
 {label:"Cash and cash equivalent at the end of the year",value:263356436,value_state:"value",source_page:187}
]});
assert.equal(egytransCashLabels.valid,true);
assert.deepEqual(egytransCashLabels.document.line_items.map(x=>x.code),[
 "cash_opening_balance","net_change_in_cash","cash_fx_effect","cash_impairment_adjustment","cash_closing_balance"
]);

const bonyanCashLabels=normalizeExtractedStatement({...base,statement_type:"cash_flow",raw_line_items:[
 {label:"Provision no longer required (formed) during the year for cash and cash equivalents",value:1355541,value_state:"value",source_page:7}
]});
assert.equal(bonyanCashLabels.valid,true);
assert.equal(bonyanCashLabels.document.line_items[0].code,"cash_provision_adjustment");
console.log("Financial statement normalization tests passed (including Egytrans 2025 report labels).");
