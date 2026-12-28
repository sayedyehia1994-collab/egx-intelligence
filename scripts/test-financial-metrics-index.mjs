import assert from "node:assert/strict";
import fs from "node:fs";
import { buildFinancialMetricsIndex } from "./build-financial-metrics-index.mjs";
const documents=[
 JSON.parse(fs.readFileSync("data/financial-statements/samples/egytrans-2025-consolidated.json","utf8")),
 JSON.parse(fs.readFileSync("data/financial-statements/samples/tmg-holding-2025-consolidated.json","utf8")),
 JSON.parse(fs.readFileSync("data/financial-statements/samples/fawry-2025-consolidated.json","utf8")),
 JSON.parse(fs.readFileSync("data/financial-statements/samples/bonyan-2025-audited.json","utf8"))
];
const expected=buildFinancialMetricsIndex(documents);
const committed=JSON.parse(fs.readFileSync("data/financial-statements/derived/financial-metrics-index.json","utf8"));
assert.equal(committed.schema_version,expected.schema_version,"Committed overlay schema version must match the source rebuild.");
assert.equal(committed.asof,expected.asof,"Committed overlay as-of date must match the source rebuild.");
for(const ticker of Object.keys(expected.records).sort()) assert.deepEqual(committed.records[ticker],expected.records[ticker],`Committed audited metrics record ${ticker} must be reproducible from source-grounded statements.`);
assert.deepEqual(Object.keys(committed.records).sort(),Object.keys(expected.records).sort(),"Committed overlay ticker set must match the source rebuild.");
assert.deepEqual(Object.keys(committed.records).sort(),["BONY","ETRS","FWRY","TMGH"]);
const reviewedDocuments=JSON.parse(JSON.stringify(documents));
for(const doc of reviewedDocuments[0])doc.publication.audit_status="reviewed";
const reviewedIndex=buildFinancialMetricsIndex([reviewedDocuments[0]]);
assert.equal(reviewedIndex.records.ETRS.audit_status,"reviewed","independently reviewed statement packages retain their review status");
const mixedAuditDocuments=JSON.parse(JSON.stringify(documents[0]));
mixedAuditDocuments[0].publication.audit_status="reviewed";
mixedAuditDocuments[1].publication.audit_status="management";
assert.throws(()=>buildFinancialMetricsIndex([mixedAuditDocuments]),/unaudited_statement_not_admitted/,"every statement contributing to metrics must be audited or independently reviewed");
const mixedAssuranceDocuments=JSON.parse(JSON.stringify(documents[0]));
mixedAssuranceDocuments[0].publication.audit_status="reviewed";
assert.throws(()=>buildFinancialMetricsIndex([mixedAssuranceDocuments]),/inconsistent_statement_audit_status/,"audited and reviewed documents must not be blended into one assurance label");
const managementDocuments=JSON.parse(JSON.stringify(documents));
for(const doc of managementDocuments[0])doc.publication.audit_status="management";
assert.throws(()=>buildFinancialMetricsIndex([managementDocuments[0]]),/unaudited_statement_not_admitted/);
const unknownDocuments=JSON.parse(JSON.stringify(documents[0]));
unknownDocuments[2].publication.audit_status="unknown";
assert.throws(()=>buildFinancialMetricsIndex([unknownDocuments]),/unaudited_statement_not_admitted/,"unknown assurance status must not contribute to financial metrics");
const metric=(record,code)=>record.metrics.find(item=>item.code===code);
assert.equal(metric(committed.records.ETRS,"gross_margin_pct").value,20.672289);
assert.equal(metric(committed.records.ETRS,"free_cash_flow").value,null);
assert.equal(metric(committed.records.ETRS,"return_on_assets_pct").value,9.992588);
assert.equal(metric(committed.records.ETRS,"return_on_equity_pct").value,14.742143);
assert.ok(metric(committed.records.ETRS,"return_on_assets_pct").warnings.includes("non_recurring_bargain_purchase_gain"));
assert.ok(metric(committed.records.ETRS,"return_on_equity_pct").warnings.includes("non_recurring_bargain_purchase_gain"));
assert.ok(metric(committed.records.ETRS,"free_cash_flow").warnings.includes("capex_cash_paid_unverified"));
assert.ok(metric(committed.records.ETRS,"net_margin_pct").warnings.includes("non_recurring_bargain_purchase_gain"));
assert.equal(metric(committed.records.TMGH,"operating_margin_pct").value,38.001862);
assert.ok(metric(committed.records.TMGH,"operating_margin_pct").warnings.includes("material_fair_value_revaluation_gain"));
assert.equal(metric(committed.records.TMGH,"current_ratio").comparability_warning,true);assert.equal(metric(committed.records.TMGH,"return_on_assets_pct").value,4.599973);assert.equal(metric(committed.records.TMGH,"return_on_equity_pct").value,19.152803);assert.ok(metric(committed.records.TMGH,"return_on_assets_pct").warnings.includes("net_profit_includes_non_controlling_interest"));
assert.equal(metric(committed.records.FWRY,"gross_margin_pct").value,68.888136);
assert.equal(metric(committed.records.FWRY,"free_cash_flow").value,1437800803);
assert.equal(metric(committed.records.FWRY,"return_on_assets_pct").value,17.923408);
assert.equal(metric(committed.records.FWRY,"return_on_equity_pct").value,45.57909);
assert.ok(metric(committed.records.FWRY,"net_margin_pct").warnings.includes("net_profit_includes_non_controlling_interest"));
assert.equal(metric(committed.records.BONY,"free_cash_flow").value,225022021);
assert.equal(metric(committed.records.ETRS,"working_capital").value,525085164);
assert.equal(metric(committed.records.ETRS,"liabilities_to_assets_pct").value,32.122393);
assert.equal(metric(committed.records.ETRS,"operating_cash_flow_margin_pct").value,2.195568);
assert.equal(metric(committed.records.TMGH,"working_capital").value,79884761108);
assert.equal(metric(committed.records.TMGH,"liabilities_to_assets_pct").value,63.846833);
assert.equal(metric(committed.records.TMGH,"operating_cash_flow_margin_pct").value,13.903151);
assert.equal(metric(committed.records.FWRY,"working_capital").value,4244731340);
assert.equal(metric(committed.records.FWRY,"liabilities_to_assets_pct").value,62.18007);
assert.equal(metric(committed.records.FWRY,"operating_cash_flow_margin_pct").value,34.617763);
assert.equal(metric(committed.records.BONY,"working_capital").value,163091840);
assert.equal(metric(committed.records.BONY,"liabilities_to_assets_pct").value,26.82279);
assert.equal(metric(committed.records.BONY,"operating_cash_flow_margin_pct").value,67.503319);

assert.ok(metric(committed.records.BONY,"operating_margin_pct").warnings.includes("material_fair_value_revaluation_gain"));
console.log("Audited financial overlay PASS: reproducible metrics, source linkage, and metric-level warnings.");
