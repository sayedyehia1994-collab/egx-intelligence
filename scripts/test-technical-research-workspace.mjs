import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const root=new URL("../",import.meta.url);
const [index,app,status,pagesWorkflow]=await Promise.all([
 readFile(new URL("index.html",root),"utf8"),
 readFile(new URL("assets/app.js",root),"utf8"),
 readFile(new URL("data/reference/technical-research-status.json",root),"utf8").then(JSON.parse),
 readFile(new URL(".github/workflows/pages.yml",root),"utf8")
]);
const modules=["technical-engine.js","technical-advanced.js","technical-context.js","technical-zones.js","technical-patterns.js","technical-breakouts.js","technical-candles.js","technical-event-study.js","technical-trend-volatility.js","technical-chart-patterns.js","technical-analysis.js"];
const positions=modules.map(name=>index.indexOf("./assets/"+name));
assert.ok(positions.every(x=>x>=0),"all technical research modules must be loaded by the application");
assert.ok(positions.every((x,i)=>i===0||x>positions[i-1]),"technical dependencies must load in deterministic order");
assert.ok(index.includes('data-page="technicalResearch"'));
assert.ok(app.includes('technicalResearch: "./data/reference/technical-research-status.json"'));
assert.ok(app.includes("function technicalResearchPage()"));
assert.ok(app.includes("سجلات HLCV دون سعر الافتتاح"));
assert.ok(app.includes("technicalResearch:technicalResearchPage"));
assert.ok(app.includes("مطابقة الحسابات مع المرجع"));
assert.ok(app.includes("const parityRows=["));
assert.ok(app.includes("]).map(([label,value])=>"));
assert.ok(app.includes("لا توجد أي عينة بتاريخ مشترك؛ لذلك لا يمكن حساب خطأ المؤشرات أو اعتماد تطابق الصيغ."));
assert.ok(app.includes("r.technicalParity.sameAsOf"));
assert.ok(app.includes("fmt(r.factorValidation.fdrPass,0)"));
assert.ok(app.includes("fmt(r.corporateActions.adjustmentReady,0)"));
assert.equal(status.schemaVersion,1);
assert.equal(status.engineAudit.expected,264);
assert.equal(status.engineAudit.loaded,264);
assert.equal(status.engineAudit.totalBars,395775);
assert.equal(status.engineAudit.pass+status.engineAudit.review+status.engineAudit.blocked,status.engineAudit.loaded);
assert.equal(status.factorValidation.primaryTests,66);
assert.equal(status.factorValidation.usableTickers,246);
assert.equal(status.factorValidation.observations,346033);
assert.equal(status.technicalParity.screenerRows,299);
assert.equal(status.technicalParity.sameAsOf,0);
assert.equal(status.technicalParity.staleHistories,262);
assert.equal(status.technicalParity.missingFiles,36);
assert.equal(status.technicalParity.priceMatched,0);
assert.equal(status.technicalParity.priceMismatched,0);
assert.equal(status.auditProvenance.workflowRunId,52542677226);
assert.equal(status.factorValidation.fdrPass,0);
assert.equal(status.corporateActions.adjustmentReady,0);
assert.equal(status.corporateActions.automaticAdjustmentEnabled,false);
assert.equal(status.status,"research_only_not_production_approved");
assert.equal(status.modules.length,7);
assert.ok(status.sourceNotice.includes("لم يتم التحقق"));
assert.ok(status.sourceNotice.includes("الدراسات والمحاكاة البحثية"));
assert.ok(pagesWorkflow.includes("rm -rf legacy-data"));
assert.ok(pagesWorkflow.indexOf("rm -rf legacy-data")<pagesWorkflow.indexOf("actions/upload-pages-artifact@v3"));
assert.ok(pagesWorkflow.includes("path: ."));
assert.ok(status.limitations.some(x=>x.includes("BUY أو SELL")));
console.log("Technical research workspace and evidence contract passed.");
