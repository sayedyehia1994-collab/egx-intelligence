/* Auditable ticker-level research report contract. No data retrieval or archive access. */
(function(root){
 "use strict";
 const FINANCIAL_RIGHTS=["collect","store","process","display"];
 const MARKET_RIGHTS=["collect","store","process","display"];
 const REQUIRED_EVIDENCE=[
  "issuer_id + ticker + canonical_id exact identity match",
  "financial period, publication date, reporting basis, currency and audit status",
  "source-specific financial storage, processing and derived-display rights",
  "market collection, storage, processing and derived-display rights",
  "price basis and verified corporate-action treatment",
  "at least 200 valid OHLCV bars with exact ticker, canonical ID and final session",
  "market-quality evidence matching the exact bar count and final session",
  "point-in-time financial publication no later than the technical session"
 ];
 const finite=v=>typeof v==="number"&&Number.isFinite(v);
 const escape=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function missingRights(rights,keys,prefix){
  return keys.filter(key=>rights?.[key]!==true).map(key=>prefix+":"+key+"_not_approved");
 }
 function create(input={}){
  const financialRights=input.financialRights||{},marketRights=input.marketRights||{};
  const blockers=[
   ...missingRights(financialRights,FINANCIAL_RIGHTS,"financial_rights"),
   ...missingRights(marketRights,MARKET_RIGHTS,"market_rights")
  ];
  const identity=input.marketIdentity||{};
  const ticker=typeof identity.ticker==="string"?identity.ticker:null;
  const canonicalId=typeof identity.canonicalId==="string"?identity.canonicalId:null;
  const base={
   schemaVersion:1,reportType:"ticker_level_integrated_research",
   identity:{ticker,canonicalId,issuerId:identity.issuer_id||null},
   eligibility:{eligible:false,status:"withheld",tradeEligible:false},
   scores:{quality:null,opportunity:null,risk:null,confidence:null},
   evidence:[],blockers,requiredEvidence:REQUIRED_EVIDENCE.slice(),
   asOf:{financialPeriodEnd:input.financialRecord?.period?.end||null,technicalSession:input.technicalSession||null}
  };
  if(blockers.length)return {...base,status:"withheld_pending_source_rights"};
  const engine=root.EGXIntegratedAnalysis;
  if(!engine||typeof engine.analyze!=="function")return {...base,status:"withheld_integrated_engine_unavailable",blockers:["integrated_analysis_engine_unavailable"]};
  const analysis=engine.analyze(input);
  const admission=analysis.admission||{};
  const admissionReasons=Array.isArray(admission.reasons)?admission.reasons:[];
  if(admission.eligible!==true){
   return {...base,status:"withheld_research_record_admission",blockers:[...admissionReasons],asOf:{...base.asOf,...(analysis.asOf||{})}};
  }
  const scores=analysis.scores||{};
  const value=key=>finite(scores[key]?.value)?scores[key].value:null;
  const evidence=[
   ...(Array.isArray(analysis.technicalDecision?.evidence)?analysis.technicalDecision.evidence:[]),
   ...(Array.isArray(analysis.fundamental?.scores?.quality?.dimensions)?analysis.fundamental.scores.quality.dimensions:[])
  ];
  const reportBlockers=[...(Array.isArray(analysis.researchDecision?.reasons)?analysis.researchDecision.reasons:[])];
  return {
   ...base,status:"research_assessed",
   identity:{ticker:analysis.ticker||ticker,canonicalId:analysis.canonicalId||canonicalId,issuerId:input.financialRecord?.issuer_id||null},
   eligibility:{eligible:true,status:"admitted_for_research_only",tradeEligible:false},
   scores:{
    quality:value("quality"),opportunity:value("opportunity"),
    risk:value("risk"),confidence:value("confidence")
   },
   evidence,blockers:reportBlockers,requiredEvidence:REQUIRED_EVIDENCE.slice(),
   asOf:{...base.asOf,...(analysis.asOf||{})},
   stance:analysis.researchDecision?.stance||"withheld",
   limitations:Array.isArray(analysis.limitations)?analysis.limitations:[]
  };
 }
 function render(report){
  const r=report||{status:"withheld_pending_source_rights",identity:{},eligibility:{status:"not_assessed"},scores:{quality:null,opportunity:null,risk:null,confidence:null},evidence:[],blockers:["لم يتم تمرير سجل سهم مؤهل إلى عارض التقرير."],requiredEvidence:REQUIRED_EVIDENCE};
  const scores=r.scores||{};
  const scoreRows=["quality","opportunity","risk","confidence"].map(key=>'<div class="metric-row"><span>'+({quality:"الجودة الأساسية",opportunity:"الفرصة",risk:"المخاطر",confidence:"الثقة"}[key])+'</span><b>'+(finite(scores[key])?escape(scores[key]):"محجوب / غير متاح")+'</b></div>').join("");
  const list=(items)=>Array.isArray(items)&&items.length?items.map(item=>'<li>'+escape(typeof item==="string"?item:item.reason||item.signal||item.group||"evidence_record")+'</li>').join(""):'<li>لا توجد أدلة معتمدة للعرض.</li>';
  return '<section class="section-card" style="margin-top:14px"><div class="section-head"><h2>تقرير القرار على مستوى السهم</h2><small>عقد تقرير قابل للمراجعة · لا توصية تداول</small></div><div class="section-body">'+
   '<div class="metric-row"><span>السهم</span><b>'+escape(r.identity?.ticker||"لم يُحدد")+'</b></div>'+
   '<div class="metric-row"><span>المعرّف المرجعي</span><b>'+escape(r.identity?.canonicalId||"غير متاح")+'</b></div>'+
   '<div class="metric-row"><span>معرّف المُصدر</span><b>'+escape(r.identity?.issuerId||"غير متاح")+'</b></div>'+
   '<div class="metric-row"><span>نهاية الفترة المالية</span><b>'+escape(r.asOf?.financialPeriodEnd||"غير متاحة")+'</b></div>'+
   '<div class="metric-row"><span>الجلسة الفنية</span><b>'+escape(r.asOf?.technicalSession||"غير متاحة")+'</b></div>'+
   '<div class="metric-row"><span>الميل البحثي</span><b>'+escape(r.stance||"لم يُقيّم")+'</b></div>'+
   '<div class="metric-row"><span>الحالة</span><b>'+escape(r.status||"withheld")+'</b></div>'+
   '<div class="metric-row"><span>الأهلية</span><b>'+escape(r.eligibility?.status||"withheld")+'</b></div>'+
   '<div class="metric-list">'+scoreRows+'</div>'+
   '<div class="grid two-col" style="margin-top:10px"><div class="metric-list"><b>أسباب الحجب / القرار</b><ul>'+list(r.blockers)+'</ul></div><div class="metric-list"><b>الأدلة المتاحة</b><ul>'+list(r.evidence)+'</ul></div></div>'+
   '<div class="metric-list" style="margin-top:10px"><b>الأدلة المطلوبة قبل التقييم</b><ul>'+list(r.requiredEvidence||REQUIRED_EVIDENCE)+'</ul></div>'+
   '<p class="stat-note">الفرصة لا تُحسب دون تقييم عادل موثق وسعر سوق مرخص مطابق التاريخ. الأهلية هنا بحثية فقط، وtradeEligible تظل false دائمًا.</p></div></section>';
 }
 root.EGXResearchDecisionReport={create,render,requiredEvidence:REQUIRED_EVIDENCE.slice()};
})(typeof window!=="undefined"?window:globalThis);
