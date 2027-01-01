/* V1 non-price product modules: evidence-gated financial diagnostics,
 * issuer events/disclosures and honest portfolio-risk readiness states.
 */
(function(root){
 "use strict";
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const safeUrl=v=>{try{const u=new URL(v);return u.protocol==="https:"?u.href:"";}catch{return "";}};
 const fmt=v=>typeof v==="number"&&Number.isFinite(v)?new Intl.NumberFormat("en-US",{maximumFractionDigits:2}).format(v):"غير متاح";
 const score=(v)=>typeof v==="number"&&Number.isFinite(v)?fmt(v)+"/100":"غير متاح";
 const statusLabel=s=>({
  research_only_explainable_fundamental_diagnostics:"تشخيص بحثي أولي",
  withheld_pending_documented_financial_data_rights:"محجوب — حقوق البيانات المالية",
  withheld_unclassified_warning_flags:"محجوب — تحذيرات غير مصنفة",
  insufficient_financial_coverage:"تغطية مالية غير كافية"
 }[s]||s||"غير متاح");
 function renderFundamentalScorecards(records,rights={}){
  const rows=Array.isArray(records)?records:[];
  if(!rows.length)return '<div class="note-box warn">لا توجد قوائم مالية متاحة للنشر في هذه النسخة. لا يتم حساب درجات من ملفات غير مصرح بها.</div>';
  const engine=root.EGXFundamentalAnalysis;
  if(!engine)return '<div class="note-box warn">محرك التشخيص المالي غير محمّل؛ تم إيقاف عرض الدرجات.</div>';
  const cards=rows.map(record=>{
   let result;
   try{result=engine.analyze(record,{rights});}
   catch(error){return '<article class="section-card"><div class="section-head"><b>'+esc(record.ticker||"شركة غير محددة")+'</b><span class="tag warn">سجل غير صالح</span></div><div class="section-body">تعذر التحقق من عقد القوائم المالية: '+esc(error.message)+'</div></article>';}
   const quality=result.scores?.quality||{},risk=result.scores?.risk||{},confidence=result.scores?.confidence||{};
   const warnings=(result.warnings||[]).map(x=>'<span class="tag warn">'+esc(x)+'</span>').join(" ");
   const information=(result.informationalFlags||[]).map(x=>'<span class="tag">'+esc(x)+'</span>').join(" ");
   const qualityValue=quality.value===null||quality.value===undefined?"غير متاح":score(quality.value);
   const riskValue=risk.value===null||risk.value===undefined?"غير متاح":score(risk.value);
   const confidenceValue=confidence.value===null||confidence.value===undefined?"غير متاح":fmt(confidence.value)+"%";
   const opportunity=result.scores?.opportunity?.value;
   return '<article class="section-card" style="margin-bottom:12px"><div class="section-head"><div><b>'+esc(record.issuer||record.ticker)+'</b><div class="muted">'+esc(record.ticker)+' · '+esc(record.period?.end||"")+' · '+esc(record.reporting_basis||"")+'</div></div><span class="tag '+(result.status==="research_only_explainable_fundamental_diagnostics"?"teal":"warn")+'">'+esc(statusLabel(result.status))+'</span></div><div class="section-body"><div class="grid stats-grid"><div class="card"><div class="stat-label">جودة مالية</div><div class="stat-value">'+esc(qualityValue)+'</div><div class="stat-note">الأعلى أفضل · '+esc(quality.status||"")+'</div></div><div class="card"><div class="stat-label">مخاطر الميزانية والتدفق</div><div class="stat-value">'+esc(riskValue)+'</div><div class="stat-note">الأعلى مخاطر أكبر · '+esc(risk.status||"")+'</div></div><div class="card"><div class="stat-label">الثقة وتغطية البيانات</div><div class="stat-value">'+esc(confidenceValue)+'</div><div class="stat-note">تغطية المقاييس: '+esc(fmt((confidence.metricCoverage||0)*100))+'%</div></div><div class="card"><div class="stat-label">الفرصة / التقييم</div><div class="stat-value">'+(opportunity===null||opportunity===undefined?"غير متاح":esc(score(opportunity)))+'</div><div class="stat-note">لا يوجد تقييم عادل معتمد في هذا المحرك</div></div></div>'+(warnings?'<div style="margin-top:10px">'+warnings+'</div>':"")+(information?'<div style="margin-top:8px">معلومات توضيحية: '+information+'</div>':"")+'<p class="muted" style="margin-top:10px">هذه مؤشرات تشخيصية وليست ترتيبًا بين القطاعات أو توصية استثمارية. القيم المفقودة لا تتحول إلى صفر.</p></div></article>';
  }).join("");
  return cards;
 }
 function normalizeEvents(inputs){
  const out=[];
  for(const [dataset,raw] of Object.entries(inputs||{})){
   const events=Array.isArray(raw?.events)?raw.events:[];
   for(const item of events){
    const ticker=item.ticker||item.instrument?.ticker||"";
    const headline=item.headline||item.title||item.issuerName||item.instrument?.name||item.type||"حدث مسجل";
    const timestamp=item.announcementTimestamp||item.primaryPagePublishedAt||item.announcementDate||item.reportedDate||item.studyDate||"تاريخ غير متاح";
    const source=item.sourceUrl||item.primaryEvidenceUrl||item.primaryPageUrl||"";
    const verified=item.primarySourceVerified===true;
    out.push({dataset,id:item.id||"",ticker,headline,type:item.category||item.type||"حدث مؤسسي",timestamp,firstSession:item.firstTradableSession||"",source,verified,adjustmentStatus:item.adjustmentStatus||"",notes:item.notes||""});
   }
  }
  const sortTime=value=>{const parsed=Date.parse(String(value||""));return Number.isFinite(parsed)?parsed:null;};
  return out.sort((a,b)=>{
   const at=sortTime(a.timestamp),bt=sortTime(b.timestamp);
   if(at!==null&&bt!==null)return bt-at;
   if(at!==null)return -1;
   if(bt!==null)return 1;
   return String(b.timestamp).localeCompare(String(a.timestamp));
  });
 }
 function filterFinancialRecords(records=[],query=""){
  const rows=Array.isArray(records)?records:[];
  const search=String(query||"").trim();
  if(!search)return rows;
  const tickerQuery=/^[A-Z0-9._-]{1,24}$/i.test(search)?search.toUpperCase():"";
  if(tickerQuery)return rows.filter(record=>typeof record?.ticker==="string"&&/^[A-Z0-9._-]{1,24}$/i.test(record.ticker.trim())&&record.ticker.trim().toUpperCase()===tickerQuery);
  const nameQuery=search.toLocaleLowerCase();
  return rows.filter(record=>String(record?.issuer||"").toLocaleLowerCase().includes(nameQuery));
 }
 function filterEventsByTicker(inputs={},ticker){
  const key=String(ticker||"").trim().toUpperCase();
  if(!/^[A-Z0-9._-]{1,24}$/.test(key))return Object.fromEntries(Object.keys(inputs||{}).map(dataset=>[dataset,{events:[]}]));
  return Object.fromEntries(Object.entries(inputs||{}).map(([dataset,raw])=>[dataset,{events:(Array.isArray(raw?.events)?raw.events:[]).filter(item=>String(item?.ticker||item?.instrument?.ticker||"").trim().toUpperCase()===key)}]));
 }
 function securityIdentity(item={}){
  const nested=item?.instrument&&typeof item.instrument==="object"?item.instrument:{};
  const resolve=keys=>{
   const values=[...new Set([item,nested].flatMap(source=>keys.map(key=>source?.[key]).filter(value=>typeof value==="string"&&value.trim()).map(value=>value.trim().toUpperCase())))];
   return values.length>1?null:(values[0]||"");
  };
  const identity={
   isin:resolve(["isin","canonical_id","canonicalInstrumentId","canonical_instrument_id"]),
   security_id:resolve(["security_id","securityId"]),
   instrument_id:resolve(["instrument_id","instrumentId"])
  };
  return Object.values(identity).some(value=>value===null)?null:identity;
 }
 function filterEventsForInstrument(inputs={},instrument={}){
  const ticker=String(instrument?.ticker||"").trim().toUpperCase();
  if(!/^[A-Z0-9._-]{1,24}$/.test(ticker))return Object.fromEntries(Object.keys(inputs||{}).map(dataset=>[dataset,{events:[]}]));
  const target=securityIdentity(instrument);
  if(!target||!Object.values(target).some(Boolean))return Object.fromEntries(Object.keys(inputs||{}).map(dataset=>[dataset,{events:[]}]));
  return Object.fromEntries(Object.entries(inputs||{}).map(([dataset,raw])=>[dataset,{events:(Array.isArray(raw?.events)?raw.events:[]).filter(item=>{
   if(!item||typeof item!=="object")return false;
   const eventTicker=String(item.ticker||item.instrument?.ticker||"").trim().toUpperCase();
   if(eventTicker&&eventTicker!==ticker)return false;
   const candidate=securityIdentity(item);
   if(!candidate)return false;
   const shared=Object.keys(target).filter(key=>target[key]&&candidate[key]);
   return shared.length>0&&shared.every(key=>target[key]===candidate[key]);
  })}]));
 }
 function renderEvents(inputs={}){
  const events=normalizeEvents(inputs);
  if(!events.length)return '<div class="section-card"><div class="section-head"><h2>سجل الأحداث والإفصاحات</h2><span class="tag warn">غير متاح للنشر</span></div><div class="section-body"><div class="empty">لا توجد سجلات أحداث منشورة في هذه النسخة. لا يعني ذلك عدم وجود إفصاحات؛ مجموعات الأحداث محجوبة حتى اعتماد حقوق المصدر والعرض.</div><p class="muted">لن يتم تحويل روابط عامة أو سجلات بحثية إلى حق تلقائي في التخزين أو المعالجة أو إعادة النشر.</p></div></div>';
  const rows=events.map(e=>'<tr><td><b>'+esc(e.ticker||"—")+'</b></td><td>'+esc(e.headline)+'</td><td>'+esc(e.type)+'</td><td>'+esc(e.timestamp)+'</td><td>'+esc(e.firstSession||"غير محدد")+'</td><td><span class="tag '+(e.verified?"teal":"warn")+'">'+(e.verified?"تحقق أولي مسجل":"يحتاج تحققًا أوليًا")+'</span></td><td>'+(safeUrl(e.source)?'<a href="'+esc(safeUrl(e.source))+'" target="_blank" rel="noopener">المصدر ↗</a>':"غير متاح")+'</td></tr>').join("");
  return '<div class="grid stats-grid"><div class="card"><div class="stat-label">أحداث مسجلة</div><div class="stat-value">'+events.length+'</div><div class="stat-note">من السجلات المنشورة فقط</div></div><div class="card"><div class="stat-label">تحقق مصدر أولي مسجل</div><div class="stat-value">'+events.filter(x=>x.verified).length+'</div><div class="stat-note">لا يعني اكتمال تحقق البايتات</div></div><div class="card"><div class="stat-label">تحتاج مراجعة</div><div class="stat-value">'+events.filter(x=>!x.verified).length+'</div><div class="stat-note">لا تستخدم كإشارة تداول</div></div></div>'+ '<section class="section-card"><div class="section-head"><h2>الأحداث والإفصاحات</h2><small>ترتيب زمني حسب التوقيت المسجل</small></div>'+ '<div class="table-wrap"><table><thead><tr><th>السهم</th><th>الحدث</th><th>التصنيف</th><th>الإعلان / التسجيل</th><th>أول جلسة معنية</th><th>حالة الدليل</th><th>المصدر</th></tr></thead><tbody>'+rows+'</tbody></table></div></section><div class="note-box warn" style="margin-top:12px">تسجيل الحدث لا يثبت أثره المالي أو السعري. لا توجد تعديلات تلقائية أو استنتاجات عن عوائد الحدث من هذه الصفحة.</div>';
 }
 function renderRiskPortfolio(){
  return '<div class="page-head"><div><div class="eyebrow">RISK & PORTFOLIO RESEARCH</div><h1>إدارة المخاطر والمحافظ</h1><p>مساحة بحثية لمخاطر الشركة والمحفظة والسيناريوهات، وليست نظام تداول أو تنفيذ أوامر.</p></div><div class="head-meta">حالة الإصدار الأول</div></div>'+
   '<div class="grid stats-grid"><div class="card"><div class="stat-label">إدارة محافظ إنتاجية</div><div class="stat-value">غير مفعّلة</div><div class="stat-note">لا توجد محفظة مستخدم محفوظة</div></div><div class="card"><div class="stat-label">قياس مخاطر محفظة</div><div class="stat-value">غير معتمد</div><div class="stat-note">لا توجد نتائج تشغيلية معتمدة</div></div><div class="card"><div class="stat-label">تنفيذ أوامر</div><div class="stat-value">غير موجود</div><div class="stat-note">المنصة بحثية فقط</div></div></div>'+
   '<section class="section-card"><div class="section-head"><h2>حدود الإصدار الأول</h2><span class="tag warn">بحثي فقط</span></div><div class="section-body"><ul class="list-clean"><li><span>مخاطر الشركة الأساسية</span><b>تظهر فقط مع قوائم مالية مصرح بها ومكتملة</b></li><li><span>التركيز والارتباط بين المراكز</span><b>غير متاحين دون محفظة وبيانات مؤهلة</b></li><li><span>التعرض والسيولة والانزلاق</span><b>غير معتمدين تشغيليًا</b></li><li><span>اختبارات الضغط والسيناريوهات</span><b>غير معتمدة كقرار إنتاجي</b></li><li><span>التنبيهات وإدارة المستخدمين</span><b>ليست ضمن التشغيل الحالي</b></li></ul></div></section>'+
   '<div class="note-box warn" style="margin-top:12px">لن يتم عرض عائد محفظة أو حد خسارة أو حجم مركز أو توصية تخصيص رأسمالي دون سجل مراكز واضح، ومدخلات مؤهلة، وتكاليف وافتراضات معلنة، واختبارات مستقلة قابلة لإعادة الإنتاج.</div>';
 }
 root.EGXV1Modules={renderFundamentalScorecards,filterFinancialRecords,filterEventsByTicker,filterEventsForInstrument,renderEvents,renderRiskPortfolio};
})(typeof window!=="undefined"?window:globalThis);
