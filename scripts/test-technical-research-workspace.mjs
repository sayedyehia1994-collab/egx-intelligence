import assert from "node:assert/strict";
import vm from "node:vm";
import {readFile} from "node:fs/promises";
const root=new URL("../",import.meta.url);
const [index,app,status,pagesWorkflow]=await Promise.all([
 readFile(new URL("index.html",root),"utf8"),
 readFile(new URL("assets/app.js",root),"utf8"),
 readFile(new URL("data/reference/technical-research-status.json",root),"utf8").then(JSON.parse),
 readFile(new URL(".github/workflows/pages.yml",root),"utf8")
]);
const modules=["technical-engine.js","technical-advanced.js","technical-context.js","technical-zones.js","technical-patterns.js","technical-breakouts.js","technical-candles.js","technical-event-study.js","technical-trend-volatility.js","technical-chart-patterns.js","technical-analysis.js","technical-decision.js","fundamental-analysis.js","integrated-analysis.js","research-rights-gate.js"];
const positions=modules.map(name=>index.indexOf("./assets/"+name));
assert.ok(positions.every(x=>x>=0),"all technical research modules must be loaded by the application");
assert.ok(positions.every((x,i)=>i===0||x>positions[i-1]),"technical and integrated dependencies must load in deterministic order");
assert.ok(app.includes("محرك التحليل الأساسي والفني — قيد الاعتماد"));
assert.ok(app.includes("مختبر التحليل الفني وطبقة القرار"));
assert.ok(app.includes("45%"));
assert.ok(app.includes("30%"));
assert.ok(app.includes("25%"));
assert.ok(app.includes("ATR% يدخل المخاطر المبدئية"));
assert.ok(app.includes("Parkinson مقياس تذبذب مستقل"));
assert.ok(app.includes("محجوبة — لا يوجد تحليل فني فعلي مؤهل للعرض"),"technical decision outputs must remain withheld while rights are pending");
assert.ok(app.includes("درجة الفرصة تظل غير متاحة"));
assert.ok(index.includes("./assets/integrated-analysis.js"));
assert.ok(index.includes('data-page="technicalResearch"'));
assert.ok(app.includes('technicalResearch: "./data/reference/technical-research-status.json"'));
assert.ok(app.includes("function technicalResearchPage()"));
assert.ok(app.includes("سجلات HLCV دون سعر الافتتاح"));
assert.ok(app.includes("نتائج التحليل التاريخي محجوبة"));
assert.ok(app.includes("technicalResearch:technicalResearchPage"));
assert.ok(app.includes("مطابقة الحسابات مع المرجع"));
const workspaceStart=app.indexOf("function researchDecisionWorkspace(){");
const workspaceEnd=app.indexOf("function researchRightsPanel(){",workspaceStart);
assert.ok(workspaceStart>=0&&workspaceEnd>workspaceStart,"technical decision workspace function must be present");
const workspaceSource=app.slice(workspaceStart,workspaceEnd);
const pageStart=app.indexOf("function technicalResearchPage(){");
const pageEnd=app.indexOf("function methodology(){",pageStart);
assert.ok(pageStart>=0&&pageEnd>pageStart,"technical research page function must be present");
const pageSource=app.slice(pageStart,pageEnd);
const rendered=vm.runInNewContext([workspaceSource,pageSource+";technicalResearchPage()"].join(String.fromCharCode(10)),{
 state:{data:{technicalResearch:status,sourcePermissions:{sources:[]}}},
 window:{EGXResearchRightsGate:{historicalTechnicalDisplayApproved:()=>false}},
 marketResearchRightsApproved:()=>false,
 researchRightsPanel:()=>"<rights-panel>",
 financialResearchRightsApproved:()=>false,
 marketResearchRightsApproved:()=>false,
 researchDecisionWorkspace:undefined,
 analysisEngineNotice:"<analysis-engine-notice>",
 pageHead:()=>"",
 esc:value=>String(value??""),
 fmt:value=>String(value??""),
 pct:value=>String(value)+"%",
 stat:(...values)=>"<stat>"+values.join("|")+"</stat>",
 table:(headers,rows)=>"<table><thead>"+headers.join("|")+"</thead><tbody>"+rows.join("")+"</tbody></table>",
 section:(title,body,subtitle="")=>"<section><h2>"+title+"</h2><p>"+subtitle+"</p>"+body+"</section>"
});
assert.ok(rendered.includes("<rights-panel>"));
assert.ok(rendered.includes("مختبر التحليل الفني وطبقة القرار"));
assert.ok(rendered.includes("نتائج التحليل التاريخي محجوبة"));

const permissionRegistry=JSON.parse(await readFile(new URL("data/reference/source-permissions.json",root),"utf8"));
const rightsRendered=vm.runInNewContext(workspaceSource+";researchDecisionWorkspace()",{
 state:{data:{sourcePermissions:permissionRegistry}},
 financialResearchRightsApproved:()=>false,
 marketResearchRightsApproved:()=>false,
 esc:value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))
});

// All legacy market-derived pages must be withheld before their renderers run.
const pageGuardStart=app.indexOf("function marketPageRightsBlocked(page){");
const pageGuardEnd=app.indexOf("function render(){",pageGuardStart);
assert.ok(pageGuardStart>=0&&pageGuardEnd>pageGuardStart,"central market-page rights guard must exist");
const pageGuardSource=app.slice(pageGuardStart,pageGuardEnd);
const blockedPages=["overview","screener","signals","patterns","probability","performance","dataQuality"];
for(const page of blockedPages){
 assert.equal(vm.runInNewContext(pageGuardSource+";marketPageRightsBlocked("+JSON.stringify(page)+")",{marketResearchRightsApproved:()=>false}),true,page+" must be blocked while market rights are pending");
 assert.equal(vm.runInNewContext(pageGuardSource+";marketPageRightsBlocked("+JSON.stringify(page)+")",{marketResearchRightsApproved:()=>true}),false,page+" may pass this rights guard only after approval");
}
assert.equal(vm.runInNewContext(pageGuardSource+";marketPageRightsBlocked('methodology')",{marketResearchRightsApproved:()=>false}),false,"methodology remains available without market-data processing rights");
const renderStart=app.indexOf("function render(){");
const renderEnd=app.indexOf("async function init",renderStart);
const renderSource=app.slice(renderStart,renderEnd);
assert.ok(renderSource.indexOf("marketPageRightsBlocked(state.page)")<renderSource.indexOf("content.innerHTML=pages[state.page]()"),"rights guard must execute before any page renderer");

// Financial analysis pages must be withheld before their renderers run if issuer-data rights are pending.
for(const page of ["fundamentals","earningsQuality"]){
 assert.equal(vm.runInNewContext(pageGuardSource+";marketPageRightsBlocked("+JSON.stringify(page)+")",{financialResearchRightsApproved:()=>false,marketResearchRightsApproved:()=>true}),true,page+" must be blocked while financial rights are pending");
 assert.equal(vm.runInNewContext(pageGuardSource+";marketPageRightsBlocked("+JSON.stringify(page)+")",{financialResearchRightsApproved:()=>true,marketResearchRightsApproved:()=>false}),false,page+" may remain available when financial rights are approved");
}
assert.ok(app.includes("window.EGXResearchDecisionReport.render(null)"),"ticker-level report renderer must be visible in the research workspace");
const decisionStart=app.indexOf("function decisionRadar(){");
const decisionEnd=app.indexOf("\nfunction ",decisionStart+10);
assert.ok(decisionStart>=0&&decisionEnd>decisionStart,"decision radar function must be present");
const decisionSource=app.slice(decisionStart,decisionEnd);
let decisionEngineCalls=0;
const withheldRadar=vm.runInNewContext(decisionSource+";decisionRadar()",{
 marketResearchRightsApproved:()=>false,
 getRows:()=>{throw new Error("legacy stock rows must not be read while rights are pending");},
 window:{EGXDecisionEngine:{evaluate:()=>{decisionEngineCalls++;throw new Error("ranking engine must not run while rights are pending");}}},
 pageHead:()=>"<page-head>",
 researchDecisionWorkspace:()=>"<decision-workspace>",
 researchRightsPanel:()=>"<rights-panel>",
 analysisEngineNotice:"<analysis-notice>"
});
assert.equal(decisionEngineCalls,0,"decision engine must not execute while market rights are pending");
assert.ok(withheldRadar.includes("رادار الأسهم محجوب حاليًا"),"decision radar must explain why it is withheld");
assert.ok(withheldRadar.includes("لم يتم تحميل صفوف الأسهم"),"withheld page must confirm no rows were processed");
assert.ok(!withheldRadar.includes("/100"),"withheld decision radar must not display ranking scores");
assert.ok(!withheldRadar.includes("مرشحين فنيًا"),"withheld decision radar must not display candidate rankings");

assert.ok(rightsRendered.includes("أسباب الحجب الحالية"),"workspace must expose explicit withholding reasons");
assert.ok(rightsRendered.includes("حقوق بيانات السوق التاريخية"),"market-rights block reason must be visible");
assert.ok(rightsRendered.includes("حقوق القوائم المالية"),"financial-rights block reason must be visible");
assert.ok(rightsRendered.includes("محظور بشروط المصدر"),"prohibited source uses must be distinguished from unapproved uses");
assert.ok(rightsRendered.includes("غير معتمد"),"unapproved uses must be visible");
assert.ok(rightsRendered.includes("لا تُنتج درجة أو تصنيف سهم"),"no integrated score may be presented while rights are pending");
assert.ok(rightsRendered.includes("لا يوجد تحليل فني فعلي مؤهل للعرض"),"technical score must remain withheld while rights are pending");
assert.ok(!/درجة الجودة[^<]*<[^>]*>\\s*\\d/.test(rightsRendered),"withheld fundamental scores must not render numeric values");

assert.ok(!rendered.includes("<td>صفوف المؤشر المرجعي</td><td>299</td>"),
  "historical aggregate counts must not be displayed while source rights are pending");
assert.ok(!rendered.includes("<td>سجلات قديمة</td><td>262</td>"),
  "stale-history counts must remain hidden while source rights are pending");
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
assert.equal(status.auditProvenance.workflowRunId,52567590088);
assert.equal(status.factorValidation.fdrPass,0);
assert.equal(status.corporateActions.adjustmentReady,0);
assert.equal(status.corporateActions.automaticAdjustmentEnabled,false);
assert.equal(status.status,"research_only_not_production_approved");
assert.equal(status.modules.length,7);
assert.ok(status.sourceNotice.includes("حقوق Mubasher وTradingView"));
assert.ok(status.sourceNotice.includes("تم إيقاف الجمع والمعالجة البحثية"));
assert.equal(status.dataRights.status,"withheld_pending_written_permission");
assert.equal(status.dataRights.automatedCollectionEnabled,false);
assert.equal(status.dataRights.historicalResearchProcessingEnabled,false);
assert.equal(status.researchProcessing.status,"withheld_pending_source_rights");
assert.equal(status.technicalParity.sourceSessionDate,"2026-12-29");
assert.equal(status.technicalParity.chartArchiveAsOf,"2026-12-27");
assert.equal(status.factorValidation.primaryTwoWayBlockBootstrap.fdrPass,0);
assert.equal(status.factorValidation.eventQuarantinedTwoWayBlockBootstrap.fdrPass,0);
assert.equal(status.factorValidation.temporalPermutation.confirmatory,false);
assert.equal(status.factorValidation.prospectiveTrialRegistry.pbo,null);
assert.equal(status.factorValidation.prospectiveTrialRegistry.dsr,null);
assert.ok(app.includes("حقوق Mubasher — الجمع / التخزين / المعالجة / العرض / إعادة التوزيع"));
assert.ok(app.includes("حقوق TradingView — الجمع / التخزين / المعالجة / العرض / إعادة التوزيع"));
assert.ok(!pagesWorkflow.includes("repository: sayedyehia1994-collab/egx-screener-site"));
assert.ok(!pagesWorkflow.includes("build-market-data-quality.mjs"));
assert.ok(pagesWorkflow.includes("scripts/prepare-pages-publication.mjs"));
assert.ok(pagesWorkflow.includes("scripts/test-pages-publication-boundary.mjs"));
assert.ok(pagesWorkflow.includes("scripts/build-pages-artifact.mjs"));
assert.ok(pagesWorkflow.includes("scripts/test-build-pages-artifact.mjs"));
assert.ok(pagesWorkflow.indexOf("prepare-pages-publication.mjs")<pagesWorkflow.indexOf("actions/upload-pages-artifact@v3"));
assert.ok(pagesWorkflow.includes("path: pages-artifact"));
assert.ok(!pagesWorkflow.includes("path: .\\n"));
assert.ok(status.limitations.some(x=>x.includes("BUY أو SELL")));
console.log("Technical research workspace and evidence contract passed.");
