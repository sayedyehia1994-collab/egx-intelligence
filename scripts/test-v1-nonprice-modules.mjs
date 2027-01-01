import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { URL } from "node:url";

const context={window:{},globalThis:{},URL};
for(const file of ["fundamental-analysis.js","v1-nonprice-modules.js","news-desk.js"]){
 vm.runInNewContext(await readFile(new URL("../assets/"+file,import.meta.url),"utf8"),context);
}
const engine=context.window.EGXFundamentalAnalysis;
const modules=context.window.EGXV1Modules;
const newsDesk=context.window.EGXNewsDesk;
assert.ok(newsDesk&&typeof newsDesk.render==="function","the native EGX News Desk renderer must load");
const foreignNewsHtml=newsDesk.render({items:[
 {status:"verified",source_id:"other_source",title:"Foreign source must not appear",source_url:"https://example.com/news"},
 {status:"verified",source_id:"raylcharts_news",title:"RAYL source headline",source_url:"https://raylcharts.com/news/example",summary:"RAYL item",tickers:["TEST"],video_url:"https://example.com/borrowed.mp4"}
]});
assert.match(foreignNewsHtml,/RAYL source headline/,"verified RAYL content may render after rights admission");
assert.doesNotMatch(foreignNewsHtml,/Foreign source must not appear/,"the News Desk must reject every non-RAYL source");
assert.match(foreignNewsHtml,/https:\/\/raylcharts\.com\/news\/example/,"RAYL article links must remain on the designated source domain");
assert.doesNotMatch(foreignNewsHtml,/example\.com\/borrowed\.mp4/,"third-party videos must not be embedded as EGX originals");
const unsafeRaylLinkHtml=newsDesk.render({items:[{status:"verified",source_id:"raylcharts_news",title:"Unsafe link",source_url:"https://example.com/not-rayl"}]});
assert.doesNotMatch(unsafeRaylLinkHtml,/href="https:\/\/example\.com\/not-rayl"/,"source links must be restricted to RAYL");
const originalVideoHtml=newsDesk.render({items:[{status:"verified",source_id:"raylcharts_news",title:"EGX original",source_url:"https://raylcharts.com/news/original",production_type:"egx_original",video_url:"https://cdn.egx-intelligence.example/original.mp4"}]});
assert.match(originalVideoHtml,/cdn\.egx-intelligence\.example\/original\.mp4/,"only separately identified EGX-original video may be embedded");
const app=await readFile(new URL("../assets/app.js",import.meta.url),"utf8");
const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
const styles=await readFile(new URL("../assets/styles.css",import.meta.url),"utf8");
assert.match(html,/data-page="events"/);
assert.match(html,/data-page="riskPortfolio"/);
assert.match(html,/data-page="companyResearch"/);
assert.equal((html.match(/data-page=/g)||[]).length,17,"V1 navigation route count must match the acceptance matrix");
assert.match(html,/id="menuButton"[^>]*aria-controls="sidebar"[^>]*aria-expanded="false"/,"mobile menu button must expose its controlled region and initial collapsed state");
assert.match(html,/id="scrim" aria-hidden="true"/,"mobile menu scrim must be hidden from assistive technology while closed");
assert.ok(app.includes("function closeMobileMenu(returnFocus=false)"),"mobile menu must have one state-resetting close path");
assert.ok(app.includes('event.key==="Escape"&&$("#sidebar").classList.contains("open")'),"Escape must close the open mobile navigation");
assert.ok(app.includes('setAttribute("aria-current","page")'),"active navigation route must expose aria-current");
assert.ok(app.includes('querySelector(".main-nav a")?.focus()'),"opening the mobile menu must move focus into navigation");
assert.ok(styles.includes(":focus-visible{outline:2px solid var(--teal);"),"keyboard focus must remain visibly indicated");
assert.ok(styles.includes("@media(prefers-reduced-motion:reduce)"),"reduced-motion preferences must be respected");
const dataFilesSource=app.slice(app.indexOf("const DATA_FILES = {"),app.indexOf("\n};",app.indexOf("const DATA_FILES = {")));
const dataFileKeys=[...dataFilesSource.matchAll(/^\s*([A-Za-z][A-Za-z0-9]*):/gm)].map(match=>match[1]);
assert.deepEqual(dataFileKeys,["publicationStatus","sourcePermissions","updateStatus","news","companyEvents","issuerEvents","corporateActions","auditedMetrics","financialReconciliation","earningsQuality"],"V1 runtime data map must contain governance and non-price datasets only");
assert.doesNotMatch(dataFilesSource,/legacy-snapshot|backtest-results|market-data-quality|technical-research-status/,"price-era datasets must not remain in the V1 runtime fetch map");
assert.ok(!html.includes("\\n"),"navigation must contain real line breaks, not escaped newline text");
assert.ok(html.indexOf("./assets/fundamental-analysis.js")<html.indexOf("./assets/v1-nonprice-modules.js"));
assert.ok(html.indexOf("./assets/v1-nonprice-modules.js")<html.indexOf("./assets/app.js"));
assert.ok(html.includes("<title>EGX Intelligence | البحث المالي والإفصاحات المصرية</title>"));
for(const legacyScript of ["decision-engine.js","market-intelligence.js","backtest-engine.js","technical-engine.js","technical-advanced.js","technical-context.js","technical-zones.js","technical-patterns.js","technical-breakouts.js","technical-candles.js","technical-event-study.js","technical-trend-volatility.js","technical-chart-patterns.js","technical-analysis.js"])assert.ok(!html.includes("./assets/"+legacyScript), "V1 non-price shell must not load excluded legacy engine "+legacyScript);
assert.match(app,/events:\["data\/reference\/company-event-register\.json"/);
assert.match(app,/companyEvents:"data\/reference\/company-event-register\.json"/);
assert.match(app,/events:issuerEventsPage/);
assert.match(app,/riskPortfolio:riskPortfolioPage/);
assert.match(app,/companyResearch:companyResearchPage/);
assert.match(app,/filterEventsForInstrument\(Object\.fromEntries\(allEvents\),record\)/,"company dossier events must join on a stable instrument identity, not ticker alone");
assert.match(app,/reconciliationCandidate\?\.canonical_id/,"financial reconciliation must not join by ticker when the canonical security identifiers differ");
const fundamentalsForReconciliation=app.slice(app.indexOf("function fundamentals(){"),app.indexOf("\nfunction ",app.indexOf("function fundamentals(){")+10));
assert.match(fundamentalsForReconciliation,/reconciliationCandidate\?\.canonical_id[\s\S]*?record\.canonical_id[\s\S]*?reconciliationCandidate\.canonical_id/,"fundamentals reconciliation must require an exact canonical security identity match");
assert.doesNotMatch(app.slice(app.indexOf("function companyResearchPage()"),app.indexOf("function signals()")),/filterEventsByTicker/,"company dossier must not use ticker-only event association");

assert.ok(app.includes("function priceScopeExcludedPage(title,description)"),"price-dependent routes must have an explicit non-price V1 exclusion state");
assert.ok(app.includes("function overview(){")&&app.includes("V1 NON-PRICE OVERVIEW"),"default overview must summarize non-price V1 pillars");
assert.ok(app.includes('item?.status==="verified"&&item?.source_id==="raylcharts_news"')&&app.includes("التغذية منشورة دون أخبار موثقة"),"overview must count only verified RAYL items and distinguish an empty published feed from a rights-withheld feed");
assert.ok(app.includes("function newsDeskPage(){")&&app.includes("news:newsDeskPage"),"news route must fail closed if the renderer is unavailable or feed rights are withheld");
const methodologySource=app.slice(app.indexOf("function methodology(){"),app.indexOf("function dataCenter(){"));
assert.ok(methodologySource.includes("V1 METHODOLOGY"));
assert.ok(!["state.data.market","state.data.screener","state.data.status"].some(token=>methodologySource.includes(token)),"methodology must not depend on legacy price snapshots");
const alertSource=app.slice(app.indexOf("function alertSnapshot(){"),app.indexOf("function pageHead("));
assert.ok(alertSource.includes("الإصدار الأول غير السعري"));
assert.ok(!alertSource.includes("state.data.status")&&!alertSource.includes("state.data.updateStatus"),"release banner must not depend on price-market freshness metadata");
const overviewSource=app.slice(app.indexOf("function overview(){"),app.indexOf("function screener(){"));
assert.ok(!["getRows(","state.data.market","state.data.status"].some(token=>overviewSource.includes(token)),"overview must not read legacy market data");
for(const route of ["screener","technicalResearch","signals","patterns","probability","decisions","dataQuality","performance"])assert.ok(app.includes(route+":()=>priceScopeExcludedPage("),route+" must be explicitly unavailable in V1 non-price");
assert.ok(app.includes("const PAGE_DATASETS={overview:[],screener:[]"),"excluded price routes must not declare source datasets");
for(const legacyKey of ['status:"data/legacy-snapshot"','market:"data/legacy-snapshot"','screener:"data/legacy-snapshot"','signals:"data/legacy-snapshot"','patterns:"data/legacy-snapshot"','levels:"data/legacy-snapshot"','probability:"data/legacy-snapshot"','backtest:"data/backtest-results.json"','dataQuality:"data/reference/market-data-quality.json"','technicalResearch:"data/reference/technical-research-status.json'])assert.ok(!app.includes(legacyKey),"V1 loader must not fetch excluded dataset mapping: "+legacyKey);
assert.ok(app.includes('companyResearch:["data/financial-statements"'));
assert.match(app,/const newsRightsApproved=\(\)=>\{const source=state\.data\.sourcePermissions\?\.sources\?\.find\(item=>item\.id===\"raylcharts_news\"\);return \[\"collect\",\"store\",\"process\",\"display\",\"redistribute\"\]\.every/,"RAYL runtime gate must require every registered use");
assert.match(app,/if\(!newsRightsApproved\(\)\)return pageHead\(\"NEWS DESK\"/,"News Desk must fail closed when any RAYL permission is absent");
assert.match(app,/key!==\"news\"\|\|newsRightsApproved\(\)/,"news feed must not be fetched when any RAYL permission is absent");
const fundamentalsStart=app.indexOf("function fundamentals(){");
const fundamentalsEnd=app.indexOf("\nfunction ",fundamentalsStart+10);
const fundamentalsSource=app.slice(fundamentalsStart,fundamentalsEnd);
assert.ok(fundamentalsSource.indexOf('const issuerSource=')<fundamentalsSource.indexOf('const canDisplayAuditedFinancialData='),"issuer rights source must be declared before the audited-data gate");
assert.doesNotMatch(fundamentalsSource,/getRows\(|getFinancial\(|القيمة السوقية|P\/E|العائد النقدي/,"fundamentals must not fall back to legacy market-snapshot ratios");
assert.match(app,/fundamentals:\["data\/financial-statements"\]/,"fundamentals page must depend only on the non-price financial-statements dataset");
assert.doesNotMatch(app,/fundamentals:"data\/legacy-snapshot"/,"legacy market snapshot must not be loaded for the fundamentals page");
const fundamentalsUiContext={
 state:{query:"",data:{sourcePermissions:{sources:[{id:"issuer_ir",uses:{collect:"denied",store:"denied",process:"denied",display:"denied"}}]}}},
 window:{EGXV1Modules:{renderFundamentalScorecards:()=>"<div>diagnostics gated</div>",filterFinancialRecords:modules.filterFinancialRecords}},
 pageHead:(...args)=>args.join(" "),
 section:(title,body)=>title+body,
 esc:value=>String(value??""),
 fmt:()=>"—",
 pct:()=>"—"
};
vm.runInNewContext(fundamentalsSource+"\nthis.fundamentalsOutput=fundamentals();",fundamentalsUiContext);
assert.match(fundamentalsUiContext.fundamentalsOutput,/التحليل المالي/,"fundamentals page must render when issuer permissions are denied");
assert.match(fundamentalsUiContext.fundamentalsOutput,/لا توجد عينة مدققة/,"denied financial rights must not expose audited records");
const reviewedFinancialRecord={
 ticker:"REV",issuer:"Synthetic Reviewed Issuer",reporting_basis:"consolidated",
 audit_status:"reviewed",period:{end:"2025-12-31"},currency:"EGP",unit_scale:1,
 source_urls:["https://issuer.example/reviewed.pdf"],
 metrics:[{code:"net_margin_pct",value:10,warnings:[],comparability_warning:false}]
};
const reviewedUiContext={
 state:{query:"",data:{
  sourcePermissions:{sources:[{id:"issuer_ir",uses:{collect:"approved",store:"approved",process:"approved",display:"approved"}}]},
  auditedMetrics:{records:{REV:reviewedFinancialRecord}}
 }},
 window:{EGXV1Modules:{renderFundamentalScorecards:()=>"<div>diagnostics</div>",filterFinancialRecords:modules.filterFinancialRecords}},
 pageHead:(...args)=>args.join(" "),
 section:(title,body)=>title+body,
 esc:value=>String(value??""),
 fmt:value=>String(value??"—"),
 pct:value=>String(value??"—")
};
vm.runInNewContext(fundamentalsSource+"\nthis.fundamentalsOutput=fundamentals();",reviewedUiContext);
assert.match(reviewedUiContext.fundamentalsOutput,/قوائم مراجعة/,"reviewed statements must be labelled as reviewed, not audited");
assert.doesNotMatch(reviewedUiContext.fundamentalsOutput,/قوائم مدققة|مصدر مدقق/,"reviewed statements must not be misrepresented as audited");


assert.match(app,/canDisplayFinancialData=\["store","process","display"\]\.every/);
assert.match(app,/const canDisplayAuditedFinancialData=\["store","process","display"\]\.every/);
assert.match(app,/function earningsQuality\(\)\{\s*const issuerSource=/);
assert.match(app,/const all=canDisplayFinancialData\?/);
assert.match(app,/const rec=canDisplayFinancialData&&record\.canonical_id&&reconciliationCandidate\?\.canonical_id/);
assert.ok(app.includes('$("#pageContent").addEventListener("input"'));
assert.ok(app.includes('$("#pageContent").addEventListener("change"'));
assert.match(app,/sortControl\.value=state\.sort/);
assert.match(app,/directionControl\.value=String\(state\.direction\)/);
assert.match(app,/issuerSource\?\.uses\?\.\[use\]==="approved"/);

assert.ok(engine&&modules,"V1 non-price modules must load before the application");

const metrics=[
 ["gross_margin_pct",30],["operating_margin_pct",18],["net_margin_pct",12],
 ["return_on_assets_pct",8],["return_on_equity_pct",15],["current_ratio",1.8],
 ["liabilities_to_assets_pct",42],["operating_cash_to_net_profit",0.9]
].map(([code,value])=>({code,value,status:"calculated",warnings:[]}));
const record={
 ticker:"TEST",canonical_id:"EGS000000001",issuer:"Synthetic Test Issuer",
 period:{start:"2025-01-01",end:"2025-12-31",kind:"annual"},
 reporting_basis:"consolidated",currency:"EGP",audit_status:"audited",
 source_urls:["https://issuer.example/annual-report.pdf"],
 quality_flags:["pro_forma_disclosure_available"],metrics
};
const denied={collect:false,store:false,process:false};
const blocked=engine.analyze(record,{rights:denied});
assert.equal(blocked.status,"withheld_pending_documented_financial_data_rights");
assert.equal(blocked.scores.confidence.value,0);
const allowed={collect:true,store:true,process:true};
const analyzed=engine.analyze(record,{rights:allowed});
assert.equal(analyzed.status,"research_only_explainable_fundamental_diagnostics");
assert.equal(analyzed.methodology.informationalFlags[0],"pro_forma_disclosure_available");
assert.equal(analyzed.informationalFlags[0],"pro_forma_disclosure_available");
assert.equal(analyzed.warnings.length,0,"informational flags must not be rendered as warnings");
assert.equal(analyzed.scores.confidence.value,100);
assert.equal(analyzed.scores.opportunity.value,null);
const unknown=engine.analyze({...record,quality_flags:["future_unclassified_warning"]},{rights:allowed});
assert.equal(unknown.scores.quality.value,null);
assert.equal(unknown.scores.confidence.value,0);
const scoreHtml=modules.renderFundamentalScorecards([record],denied);
assert.match(scoreHtml,/محجوب/);
assert.doesNotMatch(scoreHtml,/\b\d+(?:\.\d+)?\/100/,"denied financial rights must not expose computed scores");
const allowedHtml=modules.renderFundamentalScorecards([record],allowed);
assert.match(allowedHtml,/جودة مالية/);
assert.match(allowedHtml,/الفرصة \/ التقييم/);
assert.match(allowedHtml,/غير متاح/);
const companyRecords=[
 {ticker:"ABUK",issuer:"Abu Qir Fertilizers"},
 {ticker:"COMI",issuer:"Commercial International Bank"},
 {ticker:"ABUKX",issuer:"Synthetic Similar Ticker"},
 {issuer:"Missing Ticker Issuer"}
];
assert.equal(JSON.stringify(modules.filterFinancialRecords(companyRecords,"abuk").map(x=>x.ticker)),JSON.stringify(["ABUK"]),"ticker-shaped financial searches must match one exact normalized ticker only");
assert.equal(JSON.stringify(modules.filterFinancialRecords(companyRecords,"Abu Qir").map(x=>x.ticker)),JSON.stringify(["ABUK"]),"company-name searches must match issuer names");
assert.equal(JSON.stringify(modules.filterFinancialRecords(companyRecords,"COMI").map(x=>x.ticker)),JSON.stringify(["COMI"]),"switching the dossier query must replace the prior company result set");
assert.equal(modules.filterFinancialRecords(companyRecords,"AB").length,0,"short valid ticker fragments must not leak partial ticker matches");
assert.equal(modules.filterFinancialRecords(companyRecords,"<ABUK>").length,0,"invalid ticker-shaped input must not match by ticker fragment");
const isolatedEvents=modules.filterEventsByTicker({company:{events:[
 {id:"ABUK-1",ticker:"ABUK",headline:"Abu Qir synthetic event"},
 {id:"COMI-1",ticker:"COMI",headline:"COMI synthetic event"},
 {id:"ABUK-NESTED",instrument:{ticker:"abuk"},headline:"Nested ABUK synthetic event"},
 {id:"ABUK-PARTIAL",ticker:"ABUKX",headline:"Must not match partial ticker"},
 {id:"NO-TICKER",headline:"Must not match missing ticker"}
]},issuer:{events:[{id:"EFIC-1",ticker:"EFIC",headline:"EFIC synthetic event"}]}},"abuk");
assert.equal(JSON.stringify(isolatedEvents.company.events.map(x=>x.id)),JSON.stringify(["ABUK-1","ABUK-NESTED"]),"company events must use normalized exact ticker matching, including nested instrument ticker");
assert.equal(isolatedEvents.issuer.events.length,0,"events for another issuer must not leak into the selected dossier");
assert.equal(modules.filterEventsByTicker({company:{events:[{ticker:"ABUK"}]}},"AB").company.events.length,0,"partial ticker input must not match");
assert.equal(modules.filterEventsByTicker({company:{events:[{ticker:"ABUK"}]}},"<ABUK>").company.events.length,0,"invalid ticker input must fail closed");
const selectedSecurity={ticker:"ABUK",canonical_id:"EGS38191C010",issuer_id:"ISSUER-SHARED",security_id:"SECURITY-A"};
const securityScopedEvents=modules.filterEventsForInstrument({
 company:{events:[
  {id:"ABUK-ISIN-MATCH",ticker:"ABUK",isin:"EGS38191C010"},
  {id:"ABUK-CONFLICTING-ALIASES",ticker:"ABUK",isin:"EGS38191C010",canonical_id:"EGS38192C018"},
  {id:"ABUK-OTHER-SHARE-CLASS",ticker:"ABUK",isin:"EGS38192C018",issuer_id:"ISSUER-SHARED",security_id:"SECURITY-B"},
  {id:"ABUK-TICKER-ONLY",ticker:"ABUK",issuer_id:"ISSUER-SHARED"},
  {id:"ABUK-SECURITY-ID-MATCH",ticker:"ABUK",security_id:"SECURITY-A"},
  {id:"ABUK-CONFLICTING-IDS",ticker:"ABUK",isin:"EGS38192C018",security_id:"SECURITY-A"},
  {id:"OLD-TICKER-SAME-ISIN",ticker:"OLDABUK",isin:"EGS38191C010"},
  {id:"ABUK-HISTORICAL-ISIN",ticker:"ABUK",isin:"EGS38193C016"},
  {id:"NO-TICKER-EXACT-ISIN",isin:"EGS38191C010"}
 ]},
 issuer:{events:[
  {id:"ISSUER-ONLY",ticker:"ABUK",issuer_id:"ISSUER-SHARED"},
  {id:"ISSUER-AND-EXACT-SECURITY",ticker:"ABUK",issuer_id:"ISSUER-SHARED",isin:"EGS38191C010"}
 ]},
 corporate:{events:[{id:"NESTED-ISIN-MATCH",instrument:{ticker:"abuk",isin:"egs38191c010"}}]}
},selectedSecurity);
assert.equal(JSON.stringify(securityScopedEvents.company.events.map(x=>x.id)),JSON.stringify(["ABUK-ISIN-MATCH","ABUK-SECURITY-ID-MATCH","NO-TICKER-EXACT-ISIN"]),"company events must require a shared stable security identity and reject mismatched share classes, historical ISINs and ticker-only joins");
assert.equal(JSON.stringify(securityScopedEvents.issuer.events.map(x=>x.id)),JSON.stringify(["ISSUER-AND-EXACT-SECURITY"]),"issuer_id alone must not join issuer events across multiple securities");
assert.equal(securityScopedEvents.corporate.events.length,1,"nested corporate-action instrument ISIN must match the selected security");
assert.equal(modules.filterEventsForInstrument({company:{events:[{ticker:"ABUK",isin:"EGS38191C010"}]}},{ticker:"ABUK"}).company.events.length,0,"a ticker without a stable security identifier must fail closed");
assert.equal(modules.filterEventsForInstrument({company:{events:[{ticker:"ABUK",isin:"EGS38191C010"}]}},{ticker:"ABUK",canonical_id:"EGS38191C010",isin:"EGS38192C018"}).company.events.length,0,"conflicting identity aliases on the selected instrument must fail closed");
assert.equal(modules.filterEventsForInstrument({company:{events:[{ticker:"ABUK",isin:"EGS38191C010"}]}},{ticker:"<ABUK>",canonical_id:"EGS38191C010"}).company.events.length,0,"invalid ticker input must fail closed even when an identifier is supplied");

const emptyEvents=modules.renderEvents({});
assert.match(emptyEvents,/لا توجد سجلات أحداث منشورة/);
const eventsHtml=modules.renderEvents({issuer:{events:[{
 id:"EV-1",ticker:"TEST",headline:"Synthetic issuer event",type:"governance",
 announcementDate:"2026-12-01",studyDate:"2026-12-02",
 primaryEvidenceUrl:"https://issuer.example/disclosure.pdf",primarySourceVerified:true
}]}});
assert.match(eventsHtml,/Synthetic issuer event/);
assert.match(eventsHtml,/تحقق أولي مسجل/);
assert.match(eventsHtml,/غير محدد/,"studyDate must not be presented as the first affected trading session");
assert.match(eventsHtml,/issuer\.example/);
assert.doesNotMatch(modules.renderEvents({issuer:{events:[{headline:"Unsafe",sourceUrl:"javascript:alert(1)"}]}}),/javascript:/);
const riskHtml=modules.renderRiskPortfolio();
assert.match(riskHtml,/غير مفعّلة/);
assert.match(riskHtml,/لا توجد محفظة مستخدم محفوظة/);
const chronologicalEvents=modules.renderEvents({issuer:{events:[
 {id:"EV-OFFSET",ticker:"TEST",headline:"Offset earlier",announcementTimestamp:"2026-12-31T00:30:00+02:00",primarySourceVerified:true},
 {id:"EV-UTC",ticker:"TEST",headline:"UTC later",announcementTimestamp:"2026-12-30T23:00:00Z",primarySourceVerified:true},
 {id:"EV-INVALID",ticker:"TEST",headline:"Invalid date",announcementTimestamp:"not-a-date",primarySourceVerified:true}
]}});
assert.ok(chronologicalEvents.indexOf("UTC later")<chronologicalEvents.indexOf("Offset earlier"),"events with timezone offsets must sort by absolute instant, not lexicographic date text");
assert.ok(chronologicalEvents.indexOf("Offset earlier")<chronologicalEvents.indexOf("Invalid date"),"unparseable event timestamps must sort after valid timestamps");
console.log("V1 non-price modules PASS: financial rights gate, informational flags, unknown-warning abstention, event evidence rendering, safe links and honest portfolio-risk availability.");

// EGX-native newsroom design and rights-boundary regression checks.
const emptyNewsroomHtml=newsDesk.render({updated_at:"not recorded",items:[],editorial_queue:[]});
assert.match(emptyNewsroomHtml,/غرفة الأخبار/);
assert.match(emptyNewsroomHtml,/لا توجد أخبار منشورة حاليًا/);
assert.match(emptyNewsroomHtml,/RAYL Charts فقط/);
assert.match(emptyNewsroomHtml,/نشرة البورصة اليومية/,"News Desk must include the daily exchange bulletin section");
assert.match(emptyNewsroomHtml,/النشرة اليومية في انتظار تغذية موثقة/,"an empty daily bulletin must explain its rights/data gate");
const dailyBulletinHtml=newsDesk.render({items:[
 {status:"verified",source_id:"raylcharts_news",title:"Verified daily item",summary:"Verified summary",published_at:"2026-12-31T10:00:00+02:00",category:"إفصاحات",tickers:["COMI"],source_url:"https://raylcharts.com/news/verified"},
 {status:"verified",source_id:"other_source",title:"Foreign daily item",published_at:"2026-12-31T11:00:00Z"}
]});
assert.match(dailyBulletinHtml,/نشرة البورصة اليومية/);
assert.match(dailyBulletinHtml,/Verified daily item/,"the daily bulletin must be derived from verified RAYL items");
assert.match(dailyBulletinHtml,/COMI/,"the daily bulletin must retain the verified ticker association");
assert.doesNotMatch(dailyBulletinHtml,/Foreign daily item/,"the daily bulletin must reject non-designated sources");
assert.match(emptyNewsroomHtml,/استوديو الفيديو/);
assert.doesNotMatch(emptyNewsroomHtml,/خبر تجريبي|عنوان تجريبي/);
const originalImageHtml=newsDesk.render({items:[{status:"verified",source_id:"raylcharts_news",title:"Original visual",production_type:"egx_original",image_url:"https://media.egx-intelligence.example/story.jpg",source_url:"https://raylcharts.com/news/story"}]});
assert.match(originalImageHtml,/media\.egx-intelligence\.example\/story\.jpg/);
const thirdPartyImageHtml=newsDesk.render({items:[{status:"verified",source_id:"raylcharts_news",title:"Borrowed visual",production_type:"rayl_embed",image_url:"https://raylcharts.com/image.jpg",source_url:"https://raylcharts.com/news/story"}]});
assert.doesNotMatch(thirdPartyImageHtml,/raylcharts\.com\/image\.jpg/);

// Verified news ticker chips navigate into the canonical Company Research page.
const tickerLinkHtml=newsDesk.render({items:[{status:"verified",source_id:"raylcharts_news",title:"Ticker-linked story",tickers:["COMI","EFIC","<img src=x>"],source_url:"https://raylcharts.com/news/story"}]});
assert.match(tickerLinkHtml,/data-news-ticker="COMI"/);
assert.match(tickerLinkHtml,/data-news-ticker="EFIC"/);
assert.doesNotMatch(tickerLinkHtml,/data-news-ticker="&lt;img/);
const applicationSource=await readFile(new URL("../assets/app.js",import.meta.url),"utf8");
assert.match(applicationSource,/data-news-ticker/,"news ticker chips must open a Company Research dossier");
assert.match(applicationSource,/state\.query=ticker/,"the selected ticker must carry into the company dossier filter");
assert.match(applicationSource,/if\(state\.page!=="companyResearch"\)state\.query=""/,"hash navigation must preserve the selected ticker on Company Research");

 // Company dossier coverage is ticker-scoped, verified and RAYL-only.
assert.equal(typeof newsDesk.renderTickerCoverage,"function");
const tickerCoverageHtml=newsDesk.renderTickerCoverage({items:[
 {status:"verified",source_id:"raylcharts_news",title:"COMI coverage",tickers:["COMI"],production_type:"egx_original",image_url:"https://media.egx-intelligence.example/comi.jpg",source_url:"https://raylcharts.com/news/comi"},
 {status:"verified",source_id:"raylcharts_news",title:"EFIC coverage",tickers:["EFIC"],source_url:"https://raylcharts.com/news/efic"},
 {status:"pending",source_id:"raylcharts_news",title:"Unverified COMI",tickers:["COMI"],source_url:"https://raylcharts.com/news/pending"},
 {status:"verified",source_id:"other_source",title:"Foreign COMI",tickers:["COMI"],source_url:"https://example.com/news"}
]},"COMI");
assert.match(tickerCoverageHtml,/COMI coverage/);
assert.doesNotMatch(tickerCoverageHtml,/EFIC coverage|Unverified COMI|Foreign COMI/);
assert.match(tickerCoverageHtml,/media\.egx-intelligence\.example\/comi\.jpg/);
const noTickerCoverageHtml=newsDesk.renderTickerCoverage({items:[{status:"verified",source_id:"raylcharts_news",title:"EFIC only",tickers:["EFIC"]}]},"COMI");
assert.match(noTickerCoverageHtml,/لا توجد أخبار موثقة منشورة لهذا السهم/);
const appCoverageSource=await readFile(new URL("../assets/app.js",import.meta.url),"utf8");
assert.match(appCoverageSource,/newsRights=\["collect","store","process","display","redistribute"\]/);
assert.match(appCoverageSource,/newsPublished=publishedDatasets\(\)\.has\("data\/news-feed\.json"\)/);
assert.match(appCoverageSource,/renderTickerCoverage\(state\.data\.news,ticker\)/);
assert.match(appCoverageSource,/tickerCoverage\(record\.ticker\)/);

assert.match(app,/filterFinancialRecords\(all,state\.query\)/,"ticker-shaped dossier searches must use shared exact normalized ticker matching, not substring");
assert.match(app,/filterEventsForInstrument\(Object\.fromEntries\(allEvents\),record\)/,"company dossier event groups must join on stable instrument identity, not ticker alone");

assert.match(app,/filterFinancialRecords\(allRecords,state\.query\)/,"financial overview and company dossier must share the exact ticker/name filter");
assert.match(app,/filterFinancialRecords\(all,state\.query\)/,"company dossier must derive visible records from the current query on every render");
assert.doesNotMatch(app,/x\.ticker\.toLowerCase\(\)\.includes\(state\.query\.toLowerCase\(\)\)/,"financial records must not use partial ticker matching");
