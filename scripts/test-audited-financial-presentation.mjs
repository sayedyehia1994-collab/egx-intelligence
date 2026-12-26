import assert from "node:assert/strict";
import fs from "node:fs";

const index=JSON.parse(fs.readFileSync("data/financial-statements/derived/financial-metrics-index.json","utf8"));
const app=fs.readFileSync("assets/app.js","utf8");
const records=Object.values(index.records);
assert.equal(records.length,4,"Expected four audited issuer samples.");
assert.deepEqual([...new Set(records.map(record=>record.reporting_basis))].sort(),["consolidated","standalone"]);
assert.equal(index.records.BONY.reporting_basis,"standalone");
assert.equal(index.records.ETRS.reporting_basis,"consolidated");
assert.equal(index.records.TMGH.reporting_basis,"consolidated");
assert.equal(index.records.FWRY.reporting_basis,"consolidated");
assert.match(app,/record\.reporting_basis==="consolidated"\?"قوائم مجمعة":record\.reporting_basis==="standalone"\?"قوائم منفردة"/);
assert.match(app,/const mixedReportingBases=new Set\(allRecords\.map\(record=>record\.reporting_basis\)\)\.size>1/);
assert.match(app,/تنبيه المقارنة: العينات تشمل قوائم مجمعة وأخرى منفردة/);
assert.match(app,/وحدة القياس: '\+esc\(unitLabel\)/);
assert.doesNotMatch(app,/قوائم مجمعة مدققة ·/);
console.log("Audited financial presentation PASS: reporting basis, mixed-basis warning, and unit labels.");
