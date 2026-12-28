import assert from "node:assert/strict";
import fs from "node:fs";
import { buildFundamentalAssessmentRegistry } from "./build-fundamental-assessment-registry.mjs";
const sets=[
 JSON.parse(fs.readFileSync("data/financial-statements/samples/egytrans-2025-consolidated.json","utf8")),
 JSON.parse(fs.readFileSync("data/financial-statements/samples/tmg-holding-2025-consolidated.json","utf8")),
 JSON.parse(fs.readFileSync("data/financial-statements/samples/fawry-2025-consolidated.json","utf8")),
 JSON.parse(fs.readFileSync("data/financial-statements/samples/bonyan-2025-audited.json","utf8"))
];
const metrics=JSON.parse(fs.readFileSync("data/financial-statements/derived/financial-metrics-index.json","utf8"));
const committed=JSON.parse(fs.readFileSync("data/financial-statements/derived/fundamental-assessment-registry.json","utf8"));

const result=buildFundamentalAssessmentRegistry(sets,metrics);
assert.equal(result.valid,true,result.errors.join(","));
assert.deepEqual(committed,{schema_version:1,generated_from:"audited_issuer_statement_samples",records:result.records},"committed fundamental assessment registry must rebuild exactly from admitted statements");

assert.deepEqual(Object.keys(result.records).sort(),["BONY","ETRS","FWRY","TMGH"]);
for(const [ticker,record] of Object.entries(result.records)){
 assert.equal(record.status,"validated");
 assert.equal(record.sourceBacked,true);
 assert.equal(record.auditStatus,"audited");
 assert.equal(record.metricCount>0,true);
 assert.deepEqual(record.statementTypes,["balance_sheet","cash_flow","income_statement"]);
 assert.ok(record.sourceUrls.length>0);
 assert.ok(record.sourceUrls.every(url=>url.startsWith("https://")));
 assert.equal(record.periodEnd,"2025-12-31");
 assert.equal(record.publicationDate<=record.periodEnd,false,"the FY2025 filings were published after the reporting period");
 assert.equal(record.qualityStatus,"review",ticker+" has unresolved source quality/comparability flags; it must not pass the investment gate");
 assert.ok(record.blockingFlags.length>0);
}
const incomplete=JSON.parse(JSON.stringify(sets));
incomplete[0].pop();
const rejected=buildFundamentalAssessmentRegistry(incomplete,metrics);
assert.equal(rejected.valid,false);
assert.ok(rejected.errors.some(e=>e.includes("incomplete_primary_statements:ETRS")));
const scannerOnly=JSON.parse(JSON.stringify(sets));
scannerOnly[0][0].source.url="http://example.com/report.pdf";
assert.equal(buildFundamentalAssessmentRegistry(scannerOnly,metrics).valid,false);
const unaudited=JSON.parse(JSON.stringify(sets));
unaudited[0][0].publication.audit_status="reviewed";
assert.equal(buildFundamentalAssessmentRegistry(unaudited,metrics).valid,false);
const mismatch=JSON.parse(JSON.stringify(metrics));
mismatch.records.ETRS.canonical_id="WRONG";
assert.equal(buildFundamentalAssessmentRegistry(sets,mismatch).valid,false);
console.log("Fundamental assessment registry contract PASS: source-backed, point-in-time, complete statement bundles are admitted; unresolved quality flags remain review-only.");
