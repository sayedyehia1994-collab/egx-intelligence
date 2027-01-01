const DATA_FILES = {
  publicationStatus: "./data/reference/publication-status.json",
  sourcePermissions: "./data/reference/source-permissions.json",
  updateStatus: "./data/reference/update-status.json",
  news: "./data/news-feed.json",
  companyEvents: "./data/reference/company-event-register.json",
  issuerEvents: "./data/reference/issuer-events-register.json",
  corporateActions: "./data/reference/corporate-actions-register.json",
  auditedMetrics: "./data/financial-statements/derived/financial-metrics-index.json",
  financialReconciliation: "./data/financial-statements/derived/financial-reconciliation-index.json",
  earningsQuality: "./data/financial-statements/derived/earnings-quality-review.json"
};
const state = {data:{},page:location.hash.slice(1)||"overview",query:"",sort:"turnover",direction:-1};
const $ = (s,root=document)=>root.querySelector(s);
const hasNumber = v => v !== null && v !== undefined && v !== "" && typeof v !== "boolean" && Number.isFinite(Number(v));
// Numbers are isolated in an LTR span: inside an RTL line the minus sign and
// the percent sign otherwise move to the wrong side ("0.07-" instead of "-0.07").
const ltr = html=>'<span dir="ltr">'+html+'</span>';
const num = (v,d=2)=>new Intl.NumberFormat("en-US",{maximumFractionDigits:d}).format(Number(v));
const fmt = (v,d=2)=>hasNumber(v)?ltr(num(v,d)):"—";
const money = v=>hasNumber(v)?ltr(num(Number(v)/1e6,1)+" مليون"):"—";
const pct = v=>hasNumber(v)?ltr(num(v,2)+"%"):"—";
const isoTime = v=>v?ltr(esc(v)):"—";
// Free text that may quote signed numbers: escape first, then isolate the numbers.
const STATUS_AR={imported_snapshot_ok_at_import_time:"لقطة مستوردة — نجحت وقت الاستيراد",imported_snapshot_state_unknown:"لقطة مستوردة — الحالة غير مؤكدة",not_published:"غير منشور",blocked_by_rights:"محجوب — حق غير مسجّل",blocked_by_published_terms:"محجوب — شروط المصدر",partially_open:"مفتوح جزئيًا"};
const statusAr = v=>STATUS_AR[v]||v||"—";
const arabizeUses = v=>esc(v).replace(/\b(collect|store|process|display|redistribute)\b/g,m=>USE_AR[m]||m);
const prose = v=>esc(v).replace(/([-\u2212]?\d+(?:[.,]\d+)?)/g,'<span dir="ltr">$1</span>');
const esc = v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rowObj = (fields,row)=>Object.fromEntries(fields.map((k,i)=>[k,row[i]]));
const getRows = ()=>{const d=state.data.screener;return (d?.rows||[]).map(r=>rowObj(d.fields,r));};
const getFinancial = ticker=>state.data.fundamentals?.tickers?.[ticker]||{};
const getSignals = ticker=>state.data.signals?.tickers?.[ticker]||{};
const getLevels = ticker=>state.data.levels?.tickers?.[ticker]||{};
const fmtDate = v=>v?String(v).slice(0,10):"غير متاح";
const USE_AR={collect:"الجمع",store:"التخزين",process:"المعالجة",display:"العرض",redistribute:"إعادة النشر"};
const CODE_AR={DENIED:"حق غير مسجّل",PROHIBITED:"ممنوع بشروط المصدر",UNKNOWN_SOURCE:"مصدر غير مسجّل",UNKNOWN_USE:"استخدام غير معروف",APPROVED:"معتمد"};
const PAGE_DATASETS={overview:[],screener:[],fundamentals:["data/financial-statements"],companyResearch:["data/financial-statements","data/reference/company-event-register.json","data/reference/issuer-events-register.json","data/reference/corporate-actions-register.json"],earningsQuality:["data/financial-statements"],technicalResearch:[],signals:[],patterns:[],probability:[],decisions:[],dataQuality:[],performance:[],news:["data/news-feed.json"],events:["data/reference/company-event-register.json","data/reference/issuer-events-register.json","data/reference/corporate-actions-register.json"],riskPortfolio:[],methodology:[],dataCenter:[]};
const publishedDatasets=()=>new Set(Array.isArray(state.data.publicationStatus?.publishedDatasets)?state.data.publicationStatus.publishedDatasets:[]);
// Defense in depth: a published allowlist never substitutes for current, explicit source-use approvals.
const newsRightsApproved=()=>{const source=state.data.sourcePermissions?.sources?.find(item=>item.id==="raylcharts_news");return ["collect","store","process","display","redistribute"].every(use=>source?.uses?.[use]==="approved");};
function datasetRecord(path){const p=state.data.publicationStatus;return (p?.datasets||[]).find(d=>d.path===path)||(p?.withheld||[]).find(d=>d.path===path)||null;}
function blockedRightsText(rec){const list=(rec&&(rec.upstreamBlocked||rec.blocked))||[];if(!list.length)return "لا يوجد حق ناقص مسجّل.";return list.map(b=>esc(b.sourceId)+" / "+(USE_AR[b.use]||b.use)+" = "+(CODE_AR[b.code]||b.code)).join(" · ");}
function missingDatasetsNotice(paths){
 const published=publishedDatasets();
 const missing=(paths||[]).filter(p=>!published.has(p));
 if(!missing.length)return "";
 const rows=missing.map(p=>{const rec=datasetRecord(p);return '<li><b>'+esc(p)+'</b> — '+blockedRightsText(rec)+'</li>';}).join("");
 return '<div class="note-box warn" role="status" style="margin-bottom:14px"><b>هذا القسم ناقص البيانات.</b> المجموعات التالية غير منشورة وسببها مسجّل:<ul class="list-clean" style="margin-top:8px">'+rows+'</ul><small>لن نعرض أرقامًا غير مصرح بها. غياب البيانات لا يعني صفرًا.</small></div>';
}
const nameOf = r=>r.name_ar||r.name||r.ticker;
function alertSnapshot(){
 const publication=state.data.publicationStatus,el=$("#snapshotAlert");
 if(!publication||!Array.isArray(publication.publishedDatasets)){
  el.className="snapshot-alert error";
  el.textContent="تعذر التحقق من سجل النشر؛ لم يتم تحميل أي بيانات مصدرية.";
  $("#dataDate").textContent="حالة النشر غير متاحة";
  return;
 }
 const count=publication.publishedDatasets.length;
 el.className="snapshot-alert";
 el.textContent="الإصدار الأول غير السعري — مجموعات البيانات المنشورة: "+count+". بيانات السوق والأسعار والتحليل الفني خارج نطاق هذا الإصدار.";
 $("#dataDate").textContent="إصدار أول غير سعري";
}
function pageHead(kicker,title,desc,meta=""){
 return '<div class="page-head"><div><div class="eyebrow">'+kicker+'</div><h1>'+title+'</h1><p>'+desc+'</p></div>'+(meta?'<div class="head-meta">'+meta+'</div>':"")+'</div>';
}
function stat(label,value,note,accent=""){
 return '<div class="card"><div class="stat-label">'+label+'</div><div class="stat-value '+accent+'">'+value+'</div><div class="stat-note">'+note+'</div></div>';
}
function section(title,body,sub=""){
 return '<section class="section-card"><div class="section-head"><h2>'+title+'</h2><small>'+sub+'</small></div>'+body+'</section>';
}
function table(headers,rows){
 return '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>';
}
function tickerCell(r){
 const logoId=String(r.logoid||"").trim();
 const logo=logoId
  ? '<img class="ticker-logo" src="https://s3-symbol-logo.tradingview.com/'+encodeURIComponent(logoId)+'.svg" alt="" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'inline-flex\'">'
  : "";
 const fallback='<span class="ticker-logo-fallback" style="display:'+(logoId?"none":"inline-flex")+'">'+esc(String(r.ticker||"?").slice(0,2))+'</span>';
 return '<span class="ticker-identity">'+logo+fallback+'<span class="ticker-text"><span class="ticker">'+esc(r.ticker)+'</span><span class="company">'+esc(nameOf(r))+'</span></span></span>';
}
function marketPulse(rows){
 const m=window.EGXMarketIntelligence?.summarize(rows);
 if(!m)return "";
 const stateClass=m.breadthLabel==="اتساع إيجابي"?"positive":m.breadthLabel==="اتساع ضعيف"?"negative":"neutral";
 const sectorRows=m.sectors.slice(0,10).map(s=>'<tr><td>'+esc(s.sector)+'</td><td>'+fmt(s.count,0)+'</td><td>'+pct(s.breadth50Pct)+'</td><td class="'+(s.median1w>0?"positive":s.median1w<0?"negative":"neutral")+'">'+pct(s.median1w)+'</td><td class="'+(s.median1m>0?"positive":s.median1m<0?"negative":"neutral")+'">'+pct(s.median1m)+'</td><td>'+pct(s.turnoverSharePct)+'</td></tr>');
 return section("نبض السوق واتساع المشاركة",'<div class="section-body"><div class="grid stats-grid">'+
 stat("الأسهم الصاعدة / الهابطة",fmt(m.advancers,0)+" / "+fmt(m.decliners,0),"من "+fmt(m.changeCoverage,0)+" سهم له تغير متاح")+
 stat("فوق متوسط 50 جلسة",pct(m.breadth50Pct),fmt(m.above50Count,0)+" من "+fmt(m.above50Coverage,0)+" سهم بتغطية متاحة")+
 stat("فوق متوسط 200 جلسة",pct(m.breadth200Pct),fmt(m.above200Count,0)+" من "+fmt(m.above200Coverage,0)+" سهم بتغطية متاحة")+
 stat("وسيط أداء شهر",pct(m.median1m),"وسيط أداء الأسهم وليس متوسطًا مرجحًا")+
 '</div><div class="metric-row" style="margin:12px 0"><span>قراءة الاتساع المجمعة</span><strong class="'+stateClass+'">'+esc(m.breadthLabel)+'</strong></div>'+
 '<p class="stat-note">القراءة وصفية مبنية على نسبة الأسهم فوق متوسط 200 جلسة ووسيط أداء شهر. لا تستخدم وحدها كإشارة شراء أو بيع، ولا تمثل حكمًا كاملًا على اتجاه EGX30.</p></div>'+
 table(["القطاع","عدد الأسهم","فوق SMA50","وسيط أسبوع","وسيط شهر","حصة السيولة"],sectorRows),
 "اتساع السوق + دوران القطاعات · "+fmt(m.universe,0)+" سهم في اللقطة");
}
function overview(){
 const published=publishedDatasets();
 const issuerSource=state.data.sourcePermissions?.sources?.find(x=>x.id==="issuer_ir");
 const financialRights=["store","process","display"].every(use=>issuerSource?.uses?.[use]==="approved");
 const financialReady=published.has("data/financial-statements")&&financialRights;
 const eventPaths=["data/reference/company-event-register.json","data/reference/issuer-events-register.json","data/reference/corporate-actions-register.json"];
 const eventCount=eventPaths.filter(path=>published.has(path)).length;
 const newsPublished=published.has("data/news-feed.json");
 const verifiedNewsCount=Array.isArray(state.data.news?.items)?state.data.news.items.filter(item=>item?.status==="verified"&&item?.source_id==="raylcharts_news").length:0;
 const newsReady=newsRightsApproved()&&newsPublished&&verifiedNewsCount>0;
 const newsStatus=newsReady?"أخبار موثقة متاحة":newsPublished?"التغذية منشورة دون أخبار موثقة":"غير منشورة — الحقوق غير معتمدة";
 const newsNote=newsPublished?"عدد الأخبار الموثقة: "+verifiedNewsCount:"حقوق الجمع والتخزين والمعالجة والعرض غير معتمدة";
 const rows=[
  ["التحليل المالي وملف الشركة",financialReady?"متاح للعرض وفق الحقوق":"محجوب لحين اجتياز حقوق المصدر"],
  ["الأحداث والإفصاحات",eventCount?"مجموعات منشورة: "+eventCount:"لا توجد سجلات منشورة"],
  ["الأخبار",newsStatus],
  ["المخاطر والمحافظ","غير مفعّلة إنتاجيًا"],
  ["الأسعار والتحليل الفني","مستبعدة من الإصدار الأول غير السعري"]
 ];
 return pageHead("V1 NON-PRICE OVERVIEW","نظرة عامة على الإصدار الأول","ملخص حالة أركان البحث غير السعرية، وحقوق البيانات وحدود ما هو متاح فعليًا.","الإصدار الأول — دون أسعار")+
 '<div class="grid stats-grid">'+
 stat("مجموعات بيانات منشورة",fmt(published.size,0),"وفق قائمة النشر المعتمدة")+
 stat("مجموعات أحداث منشورة",fmt(eventCount,0),"كل مجموعة تُراجع بمسارها المستقل")+
 stat("حالة حقوق القوائم",financialReady?"اجتازت بوابة العرض":"محجوبة","لا تُعرض السجلات دون store / process / display")+
 stat("الأخبار",newsStatus,newsNote)+
 '</div>'+
 section("حالة أركان الإصدار الأول",table(["الركن","الحالة"],rows.map(([name,status])=>'<tr><td>'+esc(name)+'</td><td>'+esc(status)+'</td></tr>')),"الحالة مشتقة من سجل النشر والصلاحيات؛ لا تعني وجود تغطية كاملة.")+
 '<div class="note-box warn" style="margin-top:14px"><b>حدود الإصدار:</b> لا توجد أسعار أو إشارات تداول أو توقعات أو أداء تاريخي في هذا الإصدار. غياب البيانات لا يعني صفرًا، ووجود شاشة في القائمة لا يعني أن مصدرها مصرح أو أن الوظيفة مفعّلة.</div>';
}
function screener(){
 let rows=getRows().filter(r=>(String(r.ticker)+" "+String(r.name_ar||"")+" "+String(r.name||"")).toLowerCase().includes(state.query.toLowerCase()));
 rows.sort((a,b)=>((Number(a[state.sort])||0)-(Number(b[state.sort])||0))*state.direction);
 const body=table(["السهم","السعر","التغير","الحجم","قيمة التداول","P/E","RSI","درجة الاتجاه","قطاع"],rows.slice(0,200).map(r=>'<tr><td>'+tickerCell(r)+'</td><td>'+fmt(r.price,3)+'</td><td class="'+(r.change>0?"positive":r.change<0?"negative":"neutral")+'">'+pct(r.change)+'</td><td>'+fmt(r.volume,0)+'</td><td>'+money(r.turnover)+'</td><td>'+fmt(r.pe,2)+'</td><td>'+fmt(r.rsi,1)+'</td><td class="'+(hasNumber(r.tech)&&Number(r.tech)>0?"positive":hasNumber(r.tech)&&Number(r.tech)<0?"negative":"neutral")+'">'+fmt(r.tech,2)+'</td><td>'+esc(r.sector_ar||r.sector||"—")+'</td></tr>'));
 return pageHead("STOCK SCREENER","فاحص الأسهم","ابحث ورتّب الأسهم وفق بيانات السعر والسيولة والمؤشرات والنسب المتاحة.","عدد النتائج: "+fmt(rows.length,0))+
 '<div class="toolbar"><input class="field search" id="stockSearch" placeholder="ابحث بكود السهم أو اسمه…" value="'+esc(state.query)+'"><select class="field" id="sortSelect"><option value="turnover">قيمة التداول</option><option value="volume">حجم التداول</option><option value="change">التغير اليومي</option><option value="rsi">RSI</option><option value="mcap">القيمة السوقية</option></select><select class="field" id="directionSelect"><option value="-1">تنازلي</option><option value="1">تصاعدي</option></select></div>'+
 section("نتائج الفلترة",body,"أول 200 نتيجة")+
 '<div class="note-box" style="margin-top:13px">تنبيه المصدر: الأسعار وبيانات الفلتر من لقطة TradingView scanner مؤرخة في المستودع السابق. بعض الحقول قد تكون متأخرة أو غير متاحة؛ لا تُعامل كبيانات لحظية.<br><b>عمود «درجة الاتجاه»:</b> قيمة معيارية من المزوّد على مقياس من -1 إلى +1: الموجب تحيّز شراء والسالب تحيّز بيع (المدى المرصود في هذه اللقطة: <span dir="ltr">-0.60</span> إلى <span dir="ltr">+0.70</span>). لا تُعاد حسابتها في المنصة، وليست توصية تداول. الشرطة «—» تعني أن المزوّد لم يوفّر قيمة.</div>';
}
function fundamentals(){

 const labels={gross_margin_pct:"هامش مجمل الربح",operating_margin_pct:"هامش التشغيل",net_margin_pct:"هامش صافي الربح",current_ratio:"نسبة التداول",liabilities_to_equity:"الالتزامات / حقوق الملكية",operating_cash_to_net_profit:"التدفق التشغيلي / صافي الربح",free_cash_flow:"التدفق النقدي الحر"};
 const warningLabels={material_fair_value_revaluation_gain:"يتضمن مكاسب إعادة تقييم جوهرية",non_recurring_bargain_purchase_gain:"يتضمن مكسب شراء تفاوضي غير متكرر",capex_cash_paid_unverified:"الإنفاق الرأسمالي النقدي غير متحقق منه"};
 const reconciliationLabels={balance_sheet_equation:"معادلة الميزانية",cash_flow_cash_bridge:"مطابقة رصيد النقدية",operating_cash_pre_working_capital_reconciliation:"التدفق التشغيلي قبل رأس المال العامل",operating_cash_working_capital_reconciliation:"تسوية رأس المال العامل",operating_cash_post_subtotal_deductions_reconciliation:"الخصومات بعد التدفق التشغيلي",operating_cash_working_capital_and_post_deductions_reconciliation:"تسوية رأس المال العامل والخصومات"};
 const issuerSource=state.data.sourcePermissions?.sources?.find(x=>x.id==="issuer_ir");
 const canDisplayAuditedFinancialData=["store","process","display"].every(use=>issuerSource?.uses?.[use]==="approved");
 const allRecords=canDisplayAuditedFinancialData?Object.values(state.data.auditedMetrics?.records||{}):[];
 const records=window.EGXV1Modules?.filterFinancialRecords(allRecords,state.query)||[];
 const financialRights=Object.fromEntries(["collect","store","process"].map(use=>[use,issuerSource?.uses?.[use]==="approved"]));
 const scorecards=window.EGXV1Modules?.renderFundamentalScorecards(records,financialRights)||'<div class="note-box warn">محرك التشخيص المالي غير متاح في هذه النسخة.</div>';
 const mixedReportingBases=new Set(allRecords.map(record=>record.reporting_basis)).size>1;
 const auditedCards=records.map(record=>{
  const metricCards=record.metrics.map(item=>{
   const value=item.value===null?"غير متاح":(["gross_margin_pct","operating_margin_pct","net_margin_pct"].includes(item.code)?pct(item.value):["current_ratio","liabilities_to_equity"].includes(item.code)?fmt(item.value,2):item.code==="operating_cash_to_net_profit"?pct(item.value*100):fmt(item.value,2));
   const warnings=item.warnings.map(flag=>'<small class="audited-warning">'+esc(warningLabels[flag]||flag)+'</small>').join("");
   const compare=item.comparability_warning?'<small class="audited-comparability">مقارنة سنوية محدودة</small>':"";
   return '<div class="audited-financial-metric"><span>'+esc(labels[item.code]||item.code)+'</span><b>'+value+'</b>'+warnings+compare+'</div>';
  }).join("");
  const reconciliationCandidate=state.data.financialReconciliation?.records?.[record.ticker];
  const reconciliation=record.canonical_id&&reconciliationCandidate?.canonical_id&&String(record.canonical_id).trim().toUpperCase()===String(reconciliationCandidate.canonical_id).trim().toUpperCase()?reconciliationCandidate:null;
  const reconciliationRows=(reconciliation?.checks||[]).map(item=>{
   const statusText=item.status==="pass"?"متطابق":item.status==="review"?"يحتاج مراجعة":"غير متاح";
   const statusClass=item.status==="pass"?"positive":item.status==="review"?"negative":"neutral";
   const detail=item.status==="unavailable"?(item.reason||"القيم المصدرية المطلوبة غير متاحة"):"الفرق: "+fmt(item.difference_base_currency,2)+" "+esc(record.currency)+" · الحد: "+fmt(item.allowed_difference_base_currency,2)+" "+esc(record.currency);
   const required=item.required?" · فحص إلزامي":"";
   const inputs=Array.isArray(item.inputs)&&item.inputs.length?'<small class="muted">البنود: '+esc(item.inputs.join("، "))+"</small>":"";
   return '<div class="metric-row"><span>'+esc(reconciliationLabels[item.code]||item.code)+required+'</span><strong class="'+statusClass+'">'+statusText+'</strong></div><small class="muted">'+detail+'</small>'+inputs;
  }).join("");
  const reconciliationStatus=reconciliation?.status==="pass"?"مطابق حسابيًا":reconciliation?.status==="pass_with_unavailable"?"مطابق للفحوص المتاحة":reconciliation?.status==="review_required"?"يحتاج مراجعة":reconciliation?.status==="invalid"?"تعذر اعتماد الفحص":"غير متاح";
  const reconciliationTone=reconciliation?.status==="pass"?"teal":reconciliation?.status==="pass_with_unavailable"?"":"warn";
  const reconciliationPanel=reconciliation
   ? '<div class="note-box '+(reconciliation.status==="review_required"||reconciliation.status==="invalid"?"warn":"") +'" style="margin-top:12px"><div class="metric-row"><b>مطابقة القوائم محاسبيًا</b><span class="tag '+reconciliationTone+'">'+reconciliationStatus+'</span></div><small class="muted">ناجح: '+fmt(reconciliation.counts?.pass,0)+' · مراجعة: '+fmt(reconciliation.counts?.review,0)+' · غير متاح: '+fmt(reconciliation.counts?.unavailable,0)+' · غير متاح إلزامي: '+fmt(reconciliation.required_unavailable,0)+'</small><details style="margin-top:8px"><summary>تفاصيل اختبارات المطابقة ('+fmt(reconciliation.checks?.length,0)+')</summary><div class="metric-list" style="margin-top:8px">'+reconciliationRows+'</div></details></div>'
   : '<div class="note-box warn" style="margin-top:12px">تقرير المطابقة المحاسبية غير متاح في هذه النسخة. لا يعني ذلك أن القوائم غير متطابقة.</div>';
  const basisLabel=record.reporting_basis==="consolidated"?"قوائم مجمعة":record.reporting_basis==="standalone"?"قوائم منفردة":"أساس عرض غير محدد";
  const auditLabel=record.audit_status==="audited"?"قوائم مدققة":record.audit_status==="reviewed"?"قوائم مراجعة":"حالة التدقيق غير محددة";
  const auditTone=record.audit_status==="audited"?"teal":"warn";
  const unitLabel=record.unit_scale===1?"جنيه":record.unit_scale===1000?"ألف جنيه":record.unit_scale===1000000?"مليون جنيه":"وحدة × "+record.unit_scale;
  return '<article class="audited-financial-card"><div class="audited-financial-head"><div><b>'+esc(record.issuer)+'</b><small>'+esc(record.ticker)+' · '+basisLabel+' · '+auditLabel+' · '+esc(record.period.end)+'</small></div><span class="tag '+auditTone+'">'+(record.audit_status==="audited"?"مصدر مدقق":record.audit_status==="reviewed"?"مصدر مراجع":"حالة المصدر غير محددة")+'</span></div><div class="audited-financial-grid">'+metricCards+'</div>'+reconciliationPanel+'<div class="audited-financial-foot">العملة: '+esc(record.currency)+' · وحدة القياس: '+esc(unitLabel)+' · <a href="'+esc(record.source_urls[0])+'" target="_blank" rel="noopener">فتح المصدر الأصلي</a></div></article>';
 }).join("");
 const basisWarning=mixedReportingBases?'<div class="note-box warn" style="margin-bottom:13px">تنبيه المقارنة: العينات تشمل قوائم مجمعة وأخرى منفردة. لا تقارن نسب الشركات مباشرة قبل توحيد أساس العرض ونطاق التوحيد، ومراعاة اختلاف القطاعات والفترات.</div>':"";
 return pageHead("FUNDAMENTAL ANALYSIS","التحليل المالي","تحليل القوائم المالية المقبولة ومطابقة بنودها وتشخيص المخاطر؛ مع توضيح ما إذا كانت مدققة أو مراجعة، ودون الاعتماد على لقطة أسعار السوق.","الإصدار الأول — بيانات مالية غير سعرية")+
 '<div class="toolbar"><input class="field search" id="stockSearch" placeholder="ابحث بكود السهم أو اسمه…" value="'+esc(state.query)+'"></div>'+
 basisWarning+
 section("مؤشرات القوائم المالية المنشورة",auditedCards||'<div class="note-box">لا توجد عينة مدققة مطابقة لبحثك.</div>',"مصدر أصلي · فترة التقرير وأساس العرض موضحان لكل شركة")+
 section("التشخيص المالي والمخاطر الأساسية",scorecards,"يعمل فقط عند اعتماد حقوق الجمع والتخزين والمعالجة؛ لا تقييم عادل أو توصية شراء")+
 '<div class="note-box warn" style="margin-top:13px">هذه العينات لا تمثل تغطية كاملة للسوق ولا تصلح وحدها لترتيب الشركات بين قطاعات مختلفة. المؤشرات التي تحمل تحذيرات لا تُفسر كأداء تشغيلي متكرر. التدفق النقدي الحر غير متاح عند غياب إنفاق رأسمالي نقدي موثق.</div>';
}
function companyResearchPage(){
 const issuerSource=state.data.sourcePermissions?.sources?.find(x=>x.id==="issuer_ir");
 const newsSource=state.data.sourcePermissions?.sources?.find(x=>x.id==="raylcharts_news");
 const newsRights=["collect","store","process","display","redistribute"].every(use=>newsSource?.uses?.[use]==="approved");
 const newsPublished=publishedDatasets().has("data/news-feed.json");
 const tickerCoverage=ticker=>!newsRights||!newsPublished?"<section class=\"egx-news-company-coverage egx-news-company-empty\"><b>تغطية الأخبار غير متاحة حاليًا</b><p>تغذية RAYL محجوبة حتى اعتماد حقوق الجمع والتخزين والمعالجة والعرض ونشر البيانات الموثقة.</p></section>":window.EGXNewsDesk?.renderTickerCoverage?window.EGXNewsDesk.renderTickerCoverage(state.data.news,ticker):"<section class=\"egx-news-company-coverage egx-news-company-empty\">محرك عرض تغطية الأخبار غير متاح.</section>";
 const rights=Object.fromEntries(["collect","store","process"].map(use=>[use,issuerSource?.uses?.[use]==="approved"]));
 const canDisplayFinancialData=["store","process","display"].every(use=>issuerSource?.uses?.[use]==="approved");
 const all=canDisplayFinancialData?Object.values(state.data.auditedMetrics?.records||{}).filter(x=>x&&typeof x.ticker==="string"):[];
 const records=window.EGXV1Modules?.filterFinancialRecords(all,state.query)||[];
 const metricLabels={revenue:"الإيرادات",gross_profit:"مجمل الربح",operating_profit:"ربح التشغيل",net_profit:"صافي الربح",total_assets:"إجمالي الأصول",total_liabilities:"إجمالي الالتزامات",equity:"حقوق الملكية",operating_cash_flow:"التدفق النقدي التشغيلي",capital_expenditure:"الإنفاق الرأسمالي",gross_margin_pct:"هامش مجمل الربح",operating_margin_pct:"هامش التشغيل",net_margin_pct:"هامش صافي الربح",return_on_assets_pct:"العائد على الأصول",return_on_equity_pct:"العائد على حقوق الملكية",current_ratio:"نسبة التداول",liabilities_to_assets_pct:"الالتزامات / الأصول",operating_cash_to_net_profit:"التدفق التشغيلي / صافي الربح"};
 const allEvents=[["company",state.data.companyEvents],["issuer",state.data.issuerEvents],["corporate",state.data.corporateActions]].map(([key,data])=>[key,Array.isArray(data?.events)?data.events:[]]);
 const cards=records.map(record=>{
  const metrics=canDisplayFinancialData?(record.metrics||[]).map(item=>'<div class="metric-row"><span>'+esc(metricLabels[item.code]||item.code)+'</span><strong>'+(item.status==="unavailable"||item.value===null?"غير متاح":fmt(item.value,3)+(item.unit?" "+esc(item.unit):""))+'</strong></div>').join(""):'<div class="note-box warn">المؤشرات المالية محجوبة حتى اعتماد التخزين والمعالجة والعرض من المصدر.</div>';
  const warnings=canDisplayFinancialData?(record.quality_flags||[]).map(flag=>'<span class="tag warn">'+esc(flag)+'</span>').join(" "):"";
  const links=canDisplayFinancialData?(record.source_urls||[]).filter(url=>typeof url==="string"&&/^https:\/\//.test(url)).map((url,i)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener">المستند الأصلي '+(i+1)+' ↗</a>').join(" · "):"";
  const reconciliationCandidate=state.data.financialReconciliation?.records?.[record.ticker];
  const rec=canDisplayFinancialData&&record.canonical_id&&reconciliationCandidate?.canonical_id&&String(record.canonical_id).trim().toUpperCase()===String(reconciliationCandidate.canonical_id).trim().toUpperCase()?reconciliationCandidate:null;
  const recLabel=!canDisplayFinancialData?"محجوبة بحقوق المصدر":rec?.status==="pass"?"مطابقة ناجحة":rec?.status==="pass_with_unavailable"?"مطابقة للفحوص المتاحة":rec?.status==="review_required"?"تحتاج مراجعة":rec?.status==="invalid"?"فشل التحقق":"غير متاح";
  const related=window.EGXV1Modules?.filterEventsForInstrument(Object.fromEntries(allEvents),record)||Object.fromEntries(allEvents.map(([key])=>[key,{events:[]}]));
  const eventCount=Object.values(related).reduce((n,x)=>n+x.events.length,0);
  const eventPanel=eventCount&&window.EGXV1Modules?window.EGXV1Modules.renderEvents(related):'<div class="note-box">لا توجد أحداث منشورة مرتبطة بهذا السهم ضمن السجلات المتاحة. لا يعني ذلك عدم وجود إفصاحات.</div>';
  const diagnostics=window.EGXV1Modules?.renderFundamentalScorecards([record],rights)||'<div class="note-box warn">محرك التشخيص المالي غير متاح.</div>';
  return '<article class="section-card" style="margin-bottom:14px"><div class="section-head"><div><h2>'+esc(record.issuer||record.ticker)+'</h2><small>'+esc(record.ticker)+' · '+esc(record.period?.start||"—")+' إلى '+esc(record.period?.end||"—")+' · '+(record.reporting_basis==="consolidated"?"قوائم مجمعة":record.reporting_basis==="standalone"?"قوائم منفردة":"أساس غير محدد")+'</small></div><span class="tag '+(record.audit_status==="audited"?"teal":"warn")+'">'+(record.audit_status==="audited"?"قوائم مدققة":"قوائم مراجعة")+'</span></div><div class="section-body"><div class="grid two-col"><div><b>مؤشرات القوائم</b><div class="metric-list">'+(metrics||'<div class="empty">لا توجد مؤشرات مالية منشورة.</div>')+'</div></div><div><b>مطابقة القوائم والدليل</b><div class="metric-list"><div class="metric-row"><span>حالة المطابقة</span><strong>'+recLabel+'</strong></div><div class="metric-row"><span>العملة</span><strong>'+esc(record.currency||"—")+'</strong></div><div class="metric-row"><span>وحدة القياس</span><strong>'+fmt(record.unit_scale,0)+'</strong></div><div class="metric-row"><span>الفترة</span><strong>'+esc(record.period?.kind||"—")+'</strong></div></div><p class="muted">'+(links||"لا يوجد رابط مستند أصلي منشور.")+'</p></div></div>'+(warnings?'<div style="margin-top:10px">'+warnings+'</div>':"")+'<details style="margin-top:12px"><summary>التشخيص المالي ومخاطر الميزانية</summary>'+diagnostics+'</details><details style="margin-top:12px"><summary>الأحداث والإفصاحات المرتبطة ('+eventCount+')</summary>'+eventPanel+'</details>'+tickerCoverage(record.ticker)+'</div></article>';
 }).join("");
 return pageHead("ISSUER RESEARCH","ملف الشركة","ملف بحثي يجمع القوائم المالية المدققة، مطابقة البنود، التحذيرات، المستندات الأصلية والأحداث المنشورة — دون أسعار أو توصيات.",canDisplayFinancialData?"السجلات المنشورة: "+fmt(all.length,0):"البيانات المالية محجوبة بحقوق المصدر")+
 '<div class="toolbar"><input class="field search" id="stockSearch" placeholder="ابحث باسم الشركة أو كود السهم…" value="'+esc(state.query)+'"></div>'+
 (records.length?records.join(""):(/^[A-Z0-9._-]{1,24}$/i.test(state.query.trim())?'<article class="section-card" style="margin-bottom:14px"><div class="section-head"><div><h2>ملف السهم <b dir="ltr">'+esc(state.query.trim())+'</b></h2><small>عرض التغطية الإخبارية الموثقة دون اختلاق بيانات تعريف أو بيانات مالية.</small></div><span class="tag warn">البيانات المالية محجوبة</span></div><div class="section-body">'+tickerCoverage(state.query.trim())+'</div></article>':'<div class="note-box warn">لا يوجد سجل مالي منشور يطابق البحث. قد تكون بيانات الشركة محجوبة بحقوق المصدر أو غير متاحة في العينة الحالية؛ غياب السجل لا يعني عدم وجود قوائم مالية.</div>'))+
 '<div class="note-box warn">هذا الملف يعرض السجلات المنشورة والمتحقق من عقدها فقط. لا تُستكمل الفترات أو المؤشرات المفقودة بالتخمين، ولا تُقارن الشركات بين قطاعات أو أسس عرض مختلفة تلقائيًا.</div>';
}
function signals(){
 const tickers=state.data.signals?.tickers||{};
 const entries=Object.entries(tickers).filter(([t])=>!state.query||t.toLowerCase().includes(state.query.toLowerCase()));
 const rows=entries.slice(0,250).map(([t,s])=>{
 const l=getLevels(t);return '<tr><td><span class="ticker">'+esc(t)+'</span></td><td>'+(s.va?"<span class='tag teal'>اختراق منطقة قيمة</span>":"—")+'</td><td>'+fmt(s.hh20,3)+'</td><td>'+fmt(s.vah,3)+'</td><td>'+fmt(s.poc,3)+'</td><td>'+fmt(s.st?.s,3)+'</td><td>'+fmt(l.close,3)+'</td><td>'+fmt(l.sup?.[0]?.p,3)+'</td><td>'+fmt(l.res?.[0]?.p,3)+'</td></tr>';
 });
 return pageHead("TECHNICAL SIGNALS","الإشارات الفنية","عرض مكونات الإشارات ومستويات السعر — الإشارة ليست أمر شراء أو بيع.","حتى جلسة "+esc(state.data.signals?.asof||"—"))+
 '<div class="toolbar"><input class="field search" id="stockSearch" placeholder="ابحث بكود السهم…" value="'+esc(state.query)+'"></div>'+
 section("مكونات الإشارة والمستويات",table(["السهم","ملاحظة آلية","قمة 20 جلسة","VAH","POC","مستوى Supertrend","الإغلاق","أقرب دعم","أقرب مقاومة"],rows),"لا توجد توصية تنفيذية")+
 '<div class="note-box" style="margin-top:13px">تُعرض القيم المحسوبة كما هي في الملفات المستوردة. يجب التحقق من تعريف كل إشارة وفترة القياس قبل استخدامها في أي اختبار أو قرار.</div>';
}
function patterns(){
 const d=state.data.patterns||{}, rows=d.rows||[];
 return pageHead("PATTERN RESEARCH","النماذج السعرية","نتائج القياس التاريخي للنماذج كما وردت في ملف المصدر.","جلسة القياس: "+esc(d.asof||"—"))+
 '<div class="grid pattern-grid">'+rows.map(r=>{
  const measured=String(r.verdict||"").trim()!=="مش مقاس";
  const metrics=measured
   ? '<div class="pattern-stats"><span>العينة</span><b>'+fmt(r.n,0)+'</b></div><div class="pattern-stats"><span>نسبة الإصابة</span><b>'+pct(hasNumber(r.hit)?Number(r.hit)*100:null)+'</b></div><div class="pattern-stats"><span>متوسط 5 جلسات</span><b>'+pct(r.ex5)+'</b></div><div class="pattern-stats"><span>متوسط 20 جلسة</span><b>'+pct(r.ex20)+'</b></div>'
   : '<div class="note-box warn" style="margin-top:12px">غير معتمد للقياس — المصدر يحدد هذا النموذج بأنه «مش مقاس». تم إخفاء مقاييس الأداء حتى لا تُفهم كأرقام موثوقة.</div><div class="pattern-stats"><span>القيم الخام المسجلة بالعينة</span><b>'+fmt(r.n,0)+'</b></div>';
  return '<article class="pattern-card"><div class="pattern-stats"><span class="tag">'+esc(r.family||"نموذج")+'</span><span class="tag '+(r.side==="شراء"?"teal":"red")+'">'+esc(r.side||"—")+'</span></div><h3 style="margin-top:12px">'+esc(r.name_ar||r.label)+'</h3><p>'+esc(r.why||r.verdict||"لا يوجد تفسير إضافي")+'</p>'+metrics+'</article>';
 }).join("")+'</div>'+
 '<div class="note-box warn" style="margin-top:14px">مهم: لا يجوز تفسير غياب القياس على أنه نجاح أو فشل، كما أن نتائج الماضي لا تضمن الأداء المستقبلي. لا تُستخدم أي نتيجة إلا بعد توثيق قاعدة اكتشاف النموذج وإعادة قياسها على عينة مستقلة.</div>';
}
function probability(){
 const d=state.data.probability||{}, scores=Object.values(d.scores||{}).sort((a,b)=>(b.probability_pct||0)-(a.probability_pct||0));
 return pageHead("QUANT MODEL","الاحتمالات الكمية","مخرجات نموذج إحصائي واحتمالات تاريخية — وليست توقعات مؤكدة.","النموذج: "+ltr(esc(d.version||"—")))+
 '<div class="grid stats-grid">'+stat("حجم عينة التدريب",fmt(d.fit_rows,0),"صفوف تدريب")+
 stat("حجم عينة الاختبار",fmt(d.holdout_rows,0),"صفوف خارج العينة")+
 stat("المعدل الأساسي",pct(d.base_rate_pct),"قبل تفسير أي درجة")+
 stat("عدد الدرجات",fmt(scores.length,0),"صفوف مخرجات النموذج")+'</div>'+
 section("أعلى الدرجات المسجلة",table(["السهم","الإغلاق عند القياس","الاحتمال","النطاق","المعدل المرصود في النطاق","مساحة المقاومة"],scores.slice(0,30).map(s=>'<tr><td><span class="ticker">'+esc(s.ticker)+'</span></td><td>'+fmt(s.close,3)+'</td><td><b>'+pct(s.probability_pct)+'</b></td><td>'+fmt(s.band,0)+'</td><td>'+pct(s.band_observed_pct)+'</td><td>'+pct(s.room_to_resistance_pct)+'</td></tr>')),"ترتيب وصفي فقط")+
 '<div class="note-box warn" style="margin-top:13px">النموذج في المصدر يستهدف الوصول إلى +2% خلال جلسة واحدة. يجب قراءة وصف التدريب والاختبار والانحيازات والقيود قبل تفسير أي احتمال. النسبة ليست احتمال ربح مضمونًا.</div>'+
 '<div class="section-card" style="margin-top:14px"><div class="section-head"><h2>تعريف النموذج</h2></div><div class="section-body"><p style="color:var(--muted);font-size:11px;line-height:2">'+prose(d.model||"غير موثق")+'</p><p style="color:var(--muted);font-size:11px;line-height:2">الهدف: '+prose(d.recipe?.target||"غير متاح")+'</p></div></div>';
}
function decisionRadar(){
 const allRows=getRows();
 const ranked=window.EGXDecisionEngine?.evaluate(allRows,state.data.signals,state.data.levels,state.data.status,state.data.tickerMaster,state.data.forecastRegistry,state.data.dataQuality)||[];
 const top=ranked.slice(0,50);
 const leaders=ranked.slice(0,8);
 const asof=state.data.screener?.session||state.data.status?.session||"—";
 const strongest=ranked.filter(x=>x.score>=70).length;
 const verified=ranked.filter(x=>x.identityVerified).length;
 const eligible=ranked.filter(x=>x.tradable).length;
 const calibrated=ranked.filter(x=>x.modelHorizonStatus==="validated_for_at_least_one_horizon").length;
 const qualityBlocked=ranked.filter(x=>x.dataQualityTechnicalStatus==="blocked").length;
 const qualityReview=ranked.filter(x=>x.dataQualityTechnicalStatus==="pass"||x.dataQualityTechnicalStatus==="review").length;
 const qualityUnavailable=ranked.filter(x=>x.dataQualityTechnicalStatus==="unavailable").length;
 const candidateCards=leaders.map((x,i)=>{
  const reasons=x.reasons.length?x.reasons.map(v=>'<li>'+esc(v)+'</li>').join(""):'<li>لا توجد أدلة فنية كافية في الحقول المتاحة.</li>';
  const risks=x.risks.length?x.risks.map(v=>'<li class="negative">'+esc(v)+'</li>').join(""):'<li class="positive">لا توجد مخاطر فنية مسجلة ضمن القواعد الحالية.</li>';
  const blockers=x.tradeEligibilityReasons.length?x.tradeEligibilityReasons.map(v=>'<li>'+esc(v)+'</li>').join(""):'<li class="positive">اجتاز بوابة القرار.</li>';
  const qualityLabel=x.dataQualityStatus==="blocked"?"موقوف — مشكلة بيانات":x.dataQualityStatus==="review"?"مراجعة مطلوبة":x.dataQualityStatus==="pass"?"معتمد فنيًا":"التدقيق غير متاح";
  const qualityReasons=x.dataQualityReasons.length?x.dataQualityReasons.map(v=>'<li>'+esc(v)+'</li>').join(""):'<li>لا توجد ملاحظات فنية في السلسلة.</li>';
  const sourceRow=allRows.find(r=>r.ticker===x.ticker)||{ticker:x.ticker,name:x.name};
  return '<details class="candidate-card"><summary><span class="candidate-rank">#'+(i+1)+'</span>'+tickerCell(sourceRow)+'<span class="candidate-score">'+fmt(x.score,0)+'/100</span><span class="candidate-grade">'+esc(x.grade)+'</span></summary><div class="candidate-detail"><div class="candidate-metrics"><div><small>السعر المرجعي</small><b>'+fmt(x.price,3)+'</b></div><div><small>تغطية الأدلة</small><b>'+fmt(x.evidence,0)+'%</b></div><div><small>المساحة للمقاومة</small><b>'+pct(x.roomToResistancePct)+'</b></div><div><small>عائد/مخاطرة فني</small><b>'+(hasNumber(x.rewardRiskRatio)?fmt(x.rewardRiskRatio,2)+" : 1":"—")+'</b></div><div><small>السيولة</small><b>'+money(x.turnover)+'</b></div><div><small>جودة التاريخ</small><b>'+esc(qualityLabel)+'</b></div></div><div class="grid three-col"><div class="candidate-list"><b>أسباب التقييم</b><ul>'+reasons+'</ul></div><div class="candidate-list"><b>المخاطر الفنية</b><ul>'+risks+'</ul></div><div class="candidate-list"><b>تدقيق جودة البيانات التاريخية</b><ul>'+qualityReasons+'</ul></div><div class="candidate-list blocker-list"><b>لماذا لا توجد توصية دخول؟</b><ul>'+blockers+'</ul></div></div><div class="candidate-foot">نسبة العائد/المخاطرة هنا مقارنة هندسية بين أقرب مقاومة وأقرب دعم، وليست توقعًا أو وقف خسارة معتمدًا. الأهداف الحسابية المرجعية: +2% عند '+fmt(x.target2,3)+' و+3% عند '+fmt(x.target3,3)+' — ليست توقعات سعرية ولا توصيات.</div></div></details>';
 }).join("");
 const rows=top.map(x=>'<tr><td>'+tickerCell(allRows.find(r=>r.ticker===x.ticker)||{ticker:x.ticker,name:x.name})+'</td><td><b>'+fmt(x.price,3)+'</b></td><td><b>'+fmt(x.score,0)+'/100</b></td><td>'+esc(x.grade)+'</td><td>'+pct(x.roomToResistancePct)+'</td><td>'+(hasNumber(x.rewardRiskRatio)?fmt(x.rewardRiskRatio,2)+" : 1":"—")+'</td><td>'+fmt(x.target2,3)+'</td><td>'+fmt(x.target3,3)+'</td><td>'+money(x.turnover)+'</td><td>'+esc(x.dataQualityStatus)+'</td><td><span class="tag warn">'+(x.tradable?'مؤهل مبدئيًا':'الدخول موقوف')+'</span></td></tr>');
 const horizons=[["سريع","1–5 جلسات"],["قصير","1–4 أسابيع"],["متوسط","1–3 أشهر"],["ممتد","3–6 أشهر"],["طويل","أكثر من 6 أشهر"]];
 const horizonCards=horizons.map(([name,range])=>'<div class="note-box"><b>'+name+'</b><br>'+range+'<br><span class="muted">النموذج غير معاير — لا توجد نسبة ربح معتمدة</span></div>').join("");
 return pageHead("PROFIT-FIRST INTELLIGENCE","رادار فرص الربح","ترتيب المرشحين حسب قوة الإعداد الفني، مع مقارنة المساحة الصاعدة إلى المقاومة بمسافة الهبوط إلى الدعم، وكشف أسباب التقييم وموانع الدخول.","جلسة البيانات: "+esc(asof))+
 '<div class="grid stats-grid">'+stat("الأسهم المفحوصة",fmt(ranked.length,0),"من لقطة الفلتر")+stat("إعدادات قوية فنيًا",fmt(strongest,0),"درجة فنية 70 فأكثر — ليست احتمال ربح")+stat("هويات موثقة",fmt(verified,0),"من إجمالي "+fmt(ranked.length,0)+" سهم")+stat("مؤهلة للدخول",fmt(eligible,0),"بعد اجتياز جميع بوابات الأمان")+'</div>'+
 '<div class="grid stats-grid">'+stat("أسهم بنموذج ربح معاير",fmt(calibrated,0),"أفق زمني باختبار مستقل")+stat("بوابة الدخول",eligible?"مفتوحة لبعض الأسهم":"مغلقة","لا تُفتح دون اجتياز كل الشروط","")+stat("موقوفة بجودة البيانات",fmt(qualityBlocked,0),"سلاسل تاريخية غير سليمة")+stat("تحتاج مراجعة / غير متاحة",fmt(qualityReview+qualityUnavailable,0),"قبل أي اعتماد")+'</div>'+
 '<div class="section-card" style="margin-bottom:14px"><div class="section-head"><h2>تفاصيل أقوى 8 مرشحين فنيًا</h2><small>اضغط على السهم لعرض الأدلة والمخاطر وموانع الدخول</small></div><div class="section-body candidate-stack">'+(candidateCards||'<div class="empty">لا توجد بيانات كافية لعرض المرشحين.</div>')+'</div></div>'+
 '<div class="section-card" style="margin-bottom:14px"><div class="section-head"><h2>آفاق البحث عن المكسب</h2><small>كل أفق يحتاج نموذجًا واختبارًا مستقلًا</small></div><div class="section-body"><div class="grid three-col">'+horizonCards+'</div></div></div>'+
 '<div class="note-box warn" style="margin-bottom:14px">مبدأ المنصة: الدرجة الفنية ليست احتمال ربح. لا نصدر توصية شراء قبل قياس احتمال العائد الإيجابي والعائد السعري الإجمالي قبل الرسوم ومخاطر الوصول إلى وقف الخسارة، مع التحقق من هوية السهم وحداثة البيانات. الأهداف الحسابية +2% و+3% مراجع سعرية فقط وليست توقعات.</div>'+
 section("قائمة المرشحين — ترتيب فني",table(["السهم","السعر المرجعي","قوة الإعداد","التصنيف","المساحة للمقاومة","عائد/مخاطرة فني","مرجع +2%","مرجع +3%","قيمة التداول","جودة التاريخ","حالة القرار"],rows),"ترتيب بحثي أولي — جلسة "+esc(asof))+
 '<div class="grid two-col" style="margin-top:14px">'+section("كيف سنختار فرصة الربح?",'<div class="section-body"><ul class="list-clean"><li><span>احتمال عائد إيجابي</span><b>يُقاس خارج العينة</b></li><li><span>العائد السعري الإجمالي المتوقع</span><b>وفق العائد السعري دون خصم رسوم أو انزلاق</b></li><li><span>مخاطر وقف الخسارة أولًا</span><b>تُقاس منفصلة</b></li><li><span>استمرارية الاتجاه والسيولة</span><b>تُراجع لكل أفق</b></li><li><span>نقطة الدخول والخروج</span><b>تُختبر بأسعار قابلة للتنفيذ</b></li></ul></div>')+
 section("بوابة منع الدخول",'<div class="section-body"><ul class="list-clean"><li><span>حداثة البيانات وهوية السهم</span><b>تحقق إلزامي</b></li><li><span>تغطية الأدلة الفنية</span><b>75% على الأقل</b></li><li><span>نموذج أفق معاير</span><b>مطلوب</b></li><li><span>العائد السعري الإجمالي المتوقع</span><b>موجب</b></li><li><span>مخاطر الخسارة</span><b>ضمن حدود معتمدة</b></li></ul></div>')+'</div>'+
 '<div class="note-box" style="margin-top:14px">لن يتم استبعاد سهم جيد لمجرد أن فرصته تحتاج وقتًا أطول. سيُقارن كل سهم عبر الآفاق الزمنية المختلفة، ويُفضّل الأفق الذي يقدم أفضل عائد سعري إجمالي متوقع مقابل المخاطرة، بعد اجتياز الاختبارات الإحصائية. لا توجد حتى الآن بيانات كافية لاعتماد هذه الاحتمالات في الإنتاج.</div>';
}
function performance(){
 const d=state.data.backtest||{};
 const measured=d.status==="validated"&&Array.isArray(d.horizons)?d.horizons:[];
 const rows=measured.map(h=>'<tr><td>'+esc(h.label||h.id)+'</td><td>'+fmt(h.sampleSize,0)+'</td><td>'+pct(h.positiveReturnRatePct)+'</td><td>'+pct(h.averagePriceReturnPct)+'</td><td>'+pct(h.stopFirstRatePct)+'</td></tr>');
 const single=measured.length===1?measured[0]:null;
 const totalSamples=measured.reduce((s,h)=>s+(Number(h.sampleSize)||0),0);
 const horizonNote=single?"نتائج أفق "+esc(single.label||single.id):measured.length>1?"تُعرض المعدلات منفصلة لكل أفق أسفل الصفحة":"لا توجد عينة إنتاج معتمدة";
 return pageHead("TRACK RECORD","قياس أداء المنصة","سجل قابل للمراجعة لكل ترشيح سابق: هل تحقق الصعود فعلًا؟ وما العائد السعري والمخاطر؟","حالة القياس: "+(d.status==="validated"?"معتمد":"غير مقاس"))+
 '<div class="grid stats-grid">'+stat("حجم العينة",measured.length?fmt(totalSamples,0):"—",horizonNote)+
 stat("نسبة العائد الإيجابي",single?pct(single.positiveReturnRatePct):"—",single?"داخل الأفق المعروض":measured.length?"لا نخلط نتائج الآفاق المختلفة":"لن تُحسب قبل اختبار تاريخي موثق")+
 stat("متوسط العائد السعري",single?pct(single.averagePriceReturnPct):"—",single?"عائد سعري قبل الرسوم":measured.length?"يُراجع لكل أفق منفصل":"عائد سعري قبل الرسوم")+
 stat("احتمال الوقف أولًا",single?pct(single.stopFirstRatePct):"—",single?"من حالات الأفق المعروض":measured.length?"يُراجع لكل أفق منفصل":"يقاس من بيانات OHLCV بعد التحقق")+'</div>'+
 section("نتائج الاختبار حسب الأفق",table(["الأفق","عدد الحالات","نسبة العائد الإيجابي","متوسط العائد السعري","الوقف قبل الهدف"],rows.length?rows:['<tr><td colspan="5" class="empty">لا توجد نتائج تاريخية معتمدة بعد.</td></tr>']),"يُعرض فقط ما اجتاز بوابة التحقق")+
 '<div class="grid two-col" style="margin-top:14px">'+section("قواعد القياس",'<div class="section-body"><ul class="list-clean"><li><span>الدخول</span><b>افتتاح الجلسة التالية للإشارة</b></li><li><span>العائد</span><b>سعري فقط قبل الرسوم</b></li><li><span>العمولات ورسوم المنصات</span><b>لا تُخصم</b></li><li><span>الهدف والوقف في الشمعة نفسها</span><b>يُحسب الوقف أولًا</b></li><li><span>التقييم</span><b>Walk-forward خارج العينة</b></li></ul></div>')+
 section("بوابة اعتماد الأداء",'<div class="section-body"><div class="note-box warn">لا توجد حاليًا قاعدة OHLCV تاريخية موحدة ومعتمدة موصولة بالمحرك الجديد. لذلك لا نعرض نسبة نجاح أو عائدًا تقديريًا. يلزم توثيق هوية السهم، تعديلات الشركات، توقيت الإشارة، وعدم استخدام بيانات مستقبلية.</div></div>')+'</div>';
}

function dataQualityPage(){
 if(!state.data.dataQuality)return pageHead("DATA QUALITY CONTROL","جودة البيانات التاريخية","حالة تدقيق جودة البيانات ومصدرها.")+'<div class="note-box warn">تم تعليق عرض نتائج تدقيق السلاسل التاريخية لحين إثبات صلاحيات معالجة البيانات وعرض المؤشرات المشتقة.</div>';
 const q=state.data.dataQuality||{}, registry=q.tickers||{}, entries=Object.entries(registry).map(([ticker,x])=>({ticker,...x}));
 const blocked=entries.filter(x=>x.technicalStatus==="blocked").sort((a,b)=>(b.sessionsSinceLastTrade||0)-(a.sessionsSinceLastTrade||0));
 const historical=entries.filter(x=>x.historicalReview?.length).sort((a,b)=>(b.maxCloseMovePctAll||0)-(a.maxCloseMovePctAll||0));
 const cleanTechnical=entries.filter(x=>x.technicalStatus==="pass"&&!(x.historicalReview||[]).length).length;
 const unavailable=getRows().filter(r=>!registry[r.ticker]).length;
 const quarantine=state.data.researchExclusions||{};
 const eventRows=(quarantine.events||[]).map(e=>'<tr><td><b>'+esc(e.ticker)+'</b></td><td>'+esc(e.from)+' — '+esc(e.to)+'</td><td>'+esc(e.classification)+'</td><td>'+esc(e.reason)+'</td><td><a href="'+esc(e.source)+'" target="_blank" rel="noopener">مصدر المراجعة</a></td></tr>');
 const row=x=>{
  const recent=(x.suspiciousEvents||[]).filter(e=>e.recent).slice(-3).map(e=>esc(e.date)+": إغلاق "+fmt(e.closeMovePct,2)+"%، نطاق "+fmt(e.intradayRangePct,2)+"%، فجوات "+fmt(e.missingSessions,0)).join("<br>");
  const reasons=(x.reasons||[]).slice(0,3).map(esc).join("؛ ");
  return '<tr><td><b>'+esc(x.ticker)+'</b></td><td>'+esc(x.status)+'</td><td>'+esc(x.lastDate||"—")+'</td><td>'+fmt(x.sessionsSinceLastTrade,0)+'</td><td>'+fmt(x.maxGapSessionsRecent,0)+'</td><td>'+pct(x.maxCloseMovePctRecent)+'</td><td>'+pct(x.maxIntradayRangePctRecent)+'</td><td>'+reasons+(recent?'<div class="muted" style="margin-top:6px;font-size:10px">'+recent+'</div>':"")+'</td></tr>';
 };
 const headers=["السهم","الحالة","آخر تداول","جلسات منذ آخر تداول","أكبر فجوة حديثة","أكبر قفزة إغلاق حديثة","أكبر نطاق حديث","سبب الفحص / الأحداث"];
 const blockedRows=blocked.map(row),historicalRows=historical.map(row);
 return pageHead("DATA QUALITY CONTROL","جودة البيانات التاريخية","فحص مستقل لكل سلسلة سعرية قبل السماح بدخول السهم إلى نماذج التقييم. السهم لا يُحذف من المنصة عند إيقافه؛ يظهر سبب الإيقاف للمراجعة.","تاريخ البيانات: "+esc(q.asof||"غير متاح"))+
 '<div class="grid stats-grid">'+stat("سلاسل تاريخية مفحوصة",fmt(q.totals?.tickerCount,0),"من مستودع الشموع")+
 stat("موقوفة فنيًا",fmt(q.totals?.blocked,0),"تقادم أو فجوات أو قفزات حديثة")+
 stat("ملاحظات تاريخية",fmt(historical.length,0),"قفزات أو فجوات أو نطاقات شديدة")+
 stat("سليمة فنيًا دون شذوذ مرصود",fmt(cleanTechnical,0),"لكنها غير معتمدة رأسماليًا")+'</div>'+
 '<div class="grid stats-grid">'+stat("أسهم بلا تاريخ في المستودع",fmt(unavailable,0),"من شاشة الفلتر")+
 stat("شموع غير صالحة",fmt(q.totals?.invalidBars,0),"تحتاج فحص المصدر")+
 stat("أساس الإجراءات الرأسمالية","غير معتمد","التداول الآلي يظل موقوفًا")+
 stat("حالة بوابة التداول","مغلقة","لا توجد موافقة على BUY")+'</div>'+
 '<div class="note-box warn" style="margin-bottom:14px">هذه البوابة ترصد الشذوذ ولا تحسم سببه. القفزة قد تكون إجراءً رأسماليًا حقيقيًا أو خللًا في البيانات. لا نعتمد السهم قبل مطابقة الحدث مع إفصاح رسمي والتحقق من أساس تعديل الأسعار وحقوق البيانات.</div>'+
 section("الأسهم الموقوفة حاليًا",table(headers,blockedRows.length?blockedRows:['<tr><td colspan="8" class="empty">لا توجد أسهم موقوفة.</td></tr>']),"المعيار: أكثر من 5 جلسات تقادم أو فجوة حديثة أو قفزة إغلاق 20% أو نطاق سعري 30%")+
 section("أسهم تحتاج مراجعة تاريخية",table(headers,historicalRows.length?historicalRows:['<tr><td colspan="8" class="empty">لا توجد ملاحظات تاريخية.</td></tr>']),"لا يعني وجود الملاحظة أن الحركة غير صحيحة؛ يلزم التحقق من الإفصاحات والإجراءات الرأسمالية")+
 section("نوافذ تاريخية مستبعدة من اختبار الحساسية",table(["السهم","الفترة","تصنيف المراجعة","سبب الاستبعاد","المصدر"],eventRows.length?eventRows:['<tr><td colspan="5">لا توجد نوافذ استبعاد مسجلة.</td></tr>']),"الاستبعاد هنا خاص بنسخة اختبار الحساسية؛ لا يحذف البيانات الخام ولا يثبت خطأ سعر البورصة.")+
 '<div class="note-box">منهج الفحص: 20 شمعة تداول حديثة، فهرس جلسات السوق بدل الاعتماد على أيام التقويم، عدم استخدام حقل الافتتاح لأنه proxy للإغلاق السابق، وعدم تحويل القيم المفقودة إلى صفر. حالة «سليم فنيًا» لا تعني أن السلسلة معدلة للتوزيعات والتجزئة أو مرخصة للاستخدام التجاري.</div>';
}

function earningsQuality(){
 const issuerSource=state.data.sourcePermissions?.sources?.find(x=>x.id==="issuer_ir");
 const canDisplayFinancialData=["store","process","display"].every(use=>issuerSource?.uses?.[use]==="approved");
 if(!canDisplayFinancialData)return pageHead("EARNINGS QUALITY","مراجعة جودة الأرباح","مراجعة وصفية لمؤشرات الأرباح والتدفقات النقدية من القوائم المدققة.")+'<div class="note-box warn">تقرير جودة الأرباح محجوب حتى اعتماد حقوق التخزين والمعالجة والعرض من المصدر.</div>';
 const report=state.data.earningsQuality;
 if(!report||!Array.isArray(report.issuers)){
  return pageHead("EARNINGS QUALITY","مراجعة جودة الأرباح","مراجعة وصفية لمؤشرات الأرباح والتدفقات النقدية من القوائم المدققة.")+
   '<div class="note-box warn">تقرير مراجعة جودة الأرباح غير متاح في هذه النسخة. لا يعني ذلك عدم وجود ملاحظات.</div>';
 }
 const issuers=report.issuers;
 const cards=issuers.map(item=>{
  const ratio=item.operatingCashToNetProfit||{};
  const fcf=item.freeCashFlow||{};
  const flags=(item.observations||[]).map(obs=>'<li><b>'+esc(obs.code)+'</b><span>'+esc(obs.description)+'</span></li>').join("");
  const source=(item.sourceUrls||[]).filter(url=>typeof url==="string"&&(url.startsWith("https://")||url.startsWith("http://"))).map((url,i)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">المصدر '+(i+1)+'</a>').join(" · ");
  const cashValue=hasNumber(ratio.value)?pct(Number(ratio.value)*100):"غير متاح";
  const fcfValue=fcf.status==="unavailable"||!hasNumber(fcf.value)?"غير متاح":fmt(Number(fcf.value)/1e6,2)+" مليون جنيه";
  const audited=item.auditStatus==="audited";
  return '<article class="audited-financial-card"><div class="audited-financial-head"><div><b>'+esc(item.issuer||item.ticker)+'</b><small>'+esc(item.ticker)+' · '+esc(item.reportingBasis==="consolidated"?"قوائم مجمعة":item.reportingBasis==="standalone"?"قوائم منفردة":"أساس غير محدد")+' · '+esc(item.period?.end||"—") + '</small></div><span class="tag '+(audited?"teal":"warn")+'">'+(audited?"قوائم مدققة":"حالة التدقيق غير مؤكدة")+'</span></div>'+
   '<div class="audited-financial-grid"><div class="audited-financial-metric"><span>التدفق التشغيلي / صافي الربح</span><b>'+cashValue+'</b><small>'+esc(ratio.interpretation||"لا يوجد تفسير متاح")+'</small></div><div class="audited-financial-metric"><span>التدفق النقدي الحر</span><b>'+fcfValue+'</b><small>'+esc(fcf.interpretation||"لا يوجد تفسير متاح")+'</small></div></div>'+
   '<div class="note-box" style="margin-top:12px"><b>ملاحظات المراجعة</b><ul class="list-clean">'+(flags||'<li>لا توجد أعلام وصفية مسجلة في الفهرس.</li>')+'</ul></div>'+
   '<div class="audited-financial-foot">أساس العرض: '+esc(item.reportingBasis||"غير محدد")+' · '+source+'</div></article>';
 }).join("");
 return pageHead("EARNINGS QUALITY","مراجعة جودة الأرباح","ملاحظات وصفية على التحويل النقدي والعناصر المحاسبية المؤثرة، دون درجات أو ترتيب للشركات.","العينة: "+fmt(report.issuerCount,0)+" شركات · "+esc(report.asOf||"—"))+
  '<div class="note-box warn" style="margin-bottom:14px">'+esc(report.coverageWarning||"العينة لا تمثل كامل السوق.")+' التقرير بحثي فقط، وليس رأيًا تدقيقيًا أو حكمًا على وجود تلاعب.</div>'+
  '<div class="grid stats-grid">'+stat("الشركات في العينة",fmt(report.issuerCount,0),"من فهرس القوائم المدققة")+
  stat("شركات التدفق الحر غير المتاح",fmt(issuers.filter(x=>x.freeCashFlow?.status==="unavailable").length,0),"لا يتم تقدير الإنفاق الرأسمالي المفقود")+
  stat("نطاق التقرير",esc(report.asOf||"—"),"آخر فترة مدرجة")+'</div>'+
  '<div style="margin-top:14px">'+cards+'</div>';
}


function technicalResearchPage(){
 const r=state.data.technicalResearch;
 if(!r)return pageHead("TECHNICAL RESEARCH","مركز التحليل الفني","سجل حالة محركات التحليل الفني والتحقق التاريخي.")+
  '<div class="note-box warn">تعذر تحميل سجل تدقيق التحليل الفني؛ لا يتم عرض أي نتائج غير متحقق منها.</div>';
 const modules=(r.modules||[]).map(m=>'<tr><td><b>'+esc(m.name)+'</b></td><td>'+esc(m.scope)+'</td><td><span class="tag teal">منفذ بحثيًا</span></td></tr>');
 const cov=r.metricTickerCoverage||{};
 const coverageRows=Object.entries(cov).map(([name,count])=>'<tr><td>'+esc(name)+'</td><td>'+fmt(count,0)+'</td><td>'+pct(count/Math.max(1,r.engineAudit.expected)*100)+'</td></tr>');
 const parityRows=[
  ["صفوف المؤشر المرجعي",r.technicalParity.screenerRows],
  ["سجلات بتاريخ مطابق",r.technicalParity.sameAsOf],
  ["سجلات قديمة",r.technicalParity.staleHistories],
  ["ملفات تاريخية مفقودة",r.technicalParity.missingFiles],
  ["أسعار قابلة للمقارنة ومتطابقة",r.technicalParity.priceMatched],
  ["أسعار قابلة للمقارنة ومختلفة",r.technicalParity.priceMismatched]
 ].map(([label,value])=>'<tr><td>'+esc(label)+'</td><td>'+fmt(value,0)+'</td></tr>');
 const limitations=(r.limitations||[]).map(x=>'<li>'+esc(x)+'</li>').join("");
 return pageHead("TECHNICAL RESEARCH","مركز التحليل الفني","محركات وصفية موحدة للمؤشرات والاتجاه والزخم والتذبذب والشموع والنماذج السعرية والاختراقات ودراسة الأحداث. لا تتحول المخرجات إلى توصيات تداول.", "آخر تدقيق تاريخي: "+esc(r.engineAudit.asof))+
 '<div class="note-box warn" style="margin-bottom:14px"><b>حالة الاعتماد: بحثي فقط — غير معتمد إنتاجيًا.</b><br>'+esc(r.sourceNotice)+'</div>'+
 '<div class="grid stats-grid">'+
 stat("ملفات الأسهم المحملة",fmt(r.engineAudit.loaded,0),"من أصل "+fmt(r.engineAudit.expected,0)+" ملف في الأرشيف التاريخي")+
 stat("عدد الشموع المفحوصة",fmt(r.engineAudit.totalBars,0),"سجلات HLCV دون سعر الافتتاح")+
 stat("اجتازت فحص المحرك",fmt(r.engineAudit.pass,0),"اجتياز حسابي أولي فقط")+
 stat("تحتاج مراجعة",fmt(r.engineAudit.review,0),"فجوات أو قيود تغطية")+
 '</div><div class="grid stats-grid">'+
 stat("موقوفة في فحص المحرك",fmt(r.engineAudit.blocked,0),"منها "+fmt(r.engineAudit.invalidBars,0)+" شمعة غير صالحة")+
 stat("اجتازت فحص جودة السوق الأشد",fmt(r.marketQuality.pass,0),"ليس اعتمادًا للتداول")+
 stat("مراجعة / موقوفة بجودة السوق",fmt(r.marketQuality.review,0)+" / "+fmt(r.marketQuality.blocked,0),"بوابة مستقلة وأكثر تحفظًا")+
 stat("اختبارات عاملية أولية اجتازت FDR",fmt(r.factorValidation.fdrPass,0),"من "+fmt(r.factorValidation.primaryTests,0)+" اختبارًا أساسيًا")+
 '</div>'+
 section("مكونات المحرك الموحد",table(["المكوّن","النطاق","حالة التنفيذ"],modules),"تُعرض المخرجات باعتبارها أوصافًا بحثية لا إشارات تنفيذية.")+
 section("تغطية المؤشرات حسب الأسهم",table(["المؤشر","أسهم لها قيمة","نسبة التغطية"],coverageRows),"تغطية ناتجة عن الأرشيف القديم حتى "+esc(r.engineAudit.asof))+
 section("مطابقة الحسابات مع المرجع",table(["مقياس المطابقة","العدد"],parityRows),"لا توجد أي عينة بتاريخ مشترك؛ لذلك لا يمكن حساب خطأ المؤشرات أو اعتماد تطابق الصيغ.")+
 '<div class="grid two-col">'+
 section("بوابات لا تزال مغلقة",'<div class="section-body"><div class="metric-list">'+
 '<div class="metric-row"><span>حقوق تخزين وعرض البيانات</span><b class="negative">غير مثبتة</b></div>'+
 '<div class="metric-row"><span>هوية الأسهم عبر الزمن</span><b class="negative">غير مكتملة</b></div>'+
 '<div class="metric-row"><span>أساس تعديل الأسعار والإجراءات الرأسمالية</span><b class="negative">غير معتمد</b></div>'+
 '<div class="metric-row"><span>إشارات تداول إنتاجية</span><b class="negative">موقوفة</b></div>'+
 '<div class="metric-row"><span>تداول آلي / بيع على المكشوف</span><b class="negative">غير متاح</b></div>'+
 '</div></div>')+
 section("التحقق الإحصائي",'<div class="section-body"><div class="metric-list">'+
 '<div class="metric-row"><span>اختبارات holdout الأساسية</span><b>'+fmt(r.factorValidation.primaryTests,0)+'</b></div>'+
 '<div class="metric-row"><span>نتائج اجتازت FDR</span><b>'+fmt(r.factorValidation.fdrPass,0)+'</b></div>'+
 '<div class="metric-row"><span>أحداث إجراءات رأسمالية adjustment-ready</span><b>'+fmt(r.corporateActions.adjustmentReady,0)+' من '+fmt(r.corporateActions.events,0)+'</b></div>'+
 '<div class="metric-row"><span>تغطية تأكيدية مستقلة مستقبلية</span><b class="negative">غير متاحة</b></div>'+
 '</div><p class="stat-note">لم يتم اعتماد أي مؤشر أو نموذج باعتباره ذا أفضلية تنبؤية مثبتة. النتائج التاريخية الوصفية لا تثبت قابلية التنفيذ.</p></div>')+
 '</div>'+
 '<div class="note-box warn" style="margin-top:14px"><b>قيود جوهرية</b><ul class="list-clean">'+limitations+'</ul></div>'+
 '<div class="note-box" style="margin-top:12px">المحركات البرمجية أصبحت محملة في المنصة، لكن تشغيل التحليل لكل سهم داخل الواجهة ينتظر مستودع OHLCV مستقلًا ومسموح الحقوق. لا نعيد نشر ملفات الأرشيف القديم داخل الموقع ولا نستخدمها كبيانات حديثة.</div>';
}

function newsDeskPage(){
 if(!newsRightsApproved())return pageHead("NEWS DESK","الأخبار ونشرة البورصة","حالة صلاحيات مصدر الأخبار.")+'<div class="note-box warn">تغذية RAYL محجوبة؛ لم تُعتمد جميع حقوق الجمع والتخزين والمعالجة والعرض وإعادة النشر.</div>';
 const feed=state.data.news;
 if(!feed)return pageHead("NEWS DESK","الأخبار ونشرة البورصة","لن يتم عرض أخبار قبل توثيق صلاحيات المصدر.")+'<div class="note-box warn">لا توجد تغذية أخبار منشورة؛ حقوق الجمع والتخزين والمعالجة والعرض وإعادة النشر غير معتمدة.</div>';
 if(!window.EGXNewsDesk?.render)return pageHead("NEWS DESK","الأخبار ونشرة البورصة","حالة تغذية الأخبار المنشورة.")+'<div class="note-box warn">محرك عرض الأخبار غير متاح؛ لم يتم عرض أي محتوى.</div>';
 return window.EGXNewsDesk.render(feed);
}
function issuerEventsPage(){
 const modules=window.EGXV1Modules;
 return pageHead("ISSUER EVENTS & DISCLOSURES","الأحداث والإفصاحات","سجل زمني لإفصاحات الشركات والتوزيعات والتغيرات المؤسسية والأحداث الجوهرية، مع إبقاء حالة الدليل والتوقيت واضحة.")+
 (modules?modules.renderEvents({company:state.data.companyEvents,issuer:state.data.issuerEvents,corporate:state.data.corporateActions}):'<div class="note-box warn">وحدة الأحداث غير محمّلة.</div>');
}
function riskPortfolioPage(){
 const modules=window.EGXV1Modules;
 return modules?modules.renderRiskPortfolio():pageHead("RISK & PORTFOLIO","المخاطر والمحافظ","حالة وحدود وحدات المخاطر والمحافظ في الإصدار الأول.")+'<div class="note-box warn">وحدة المخاطر غير محمّلة.</div>';
}

function methodology(){
 const published=publishedDatasets();
 const issuer=state.data.sourcePermissions?.sources?.find(x=>x.id==="issuer_ir");
 const events=["data/reference/company-event-register.json","data/reference/issuer-events-register.json","data/reference/corporate-actions-register.json"].filter(path=>published.has(path)).length;
 const uses=["collect","store","process","display","redistribute"];
 const permissionRows=uses.map(use=>'<tr><td>'+esc(USE_AR[use]||use)+'</td><td>'+esc(issuer?.uses?.[use]||"غير مسجل")+'</td></tr>');
 return pageHead("V1 METHODOLOGY","المنهجية ومصادر البيانات","قواعد قبول البيانات المالية والإفصاحات وحقوق استخدامها وحدود الاستنتاجات.","الإصدار الأول — دون أسعار")+
 '<div class="grid stats-grid">'+
 stat("مجموعات منشورة",fmt(published.size,0),"وفق قائمة النشر الحالية")+
 stat("مجموعات أحداث منشورة",fmt(events,0),"كل سجل يظل خاضعًا لفحص الدليل")+
 stat("مجموعة القوائم المالية",published.has("data/financial-statements")?"منشورة":"غير منشورة","النشر وحده لا يتجاوز صلاحيات المصدر")+
 stat("حالة مصدر علاقات المستثمرين",issuer?"مسجل":"غير مسجل","كل استخدام له قرار مستقل")+
 '</div><div class="grid two-col">'+
 section("حقوق استخدام مصدر القوائم",table(["الاستخدام","الحالة"],permissionRows),"لا نستنتج موافقة من غياب قيمة أو من موافقة استخدام آخر.")+
 section("قواعد قبول البيانات",'<div class="section-body"><ul class="list-clean"><li><span>المصدر والملف</span><b>دليل أصلي قابل للتتبع</b></li><li><span>الفترة وأساس التقرير</span><b>يُحفظان كما وردا</b></li><li><span>المدقق والمراجع</span><b>تمييز صريح دون خلط</b></li><li><span>المفقود وغير المتاح</span><b>لا يتحول إلى صفر</b></li><li><span>الحدث والإفصاح</span><b>لا يساوي تحقق bytes</b></li><li><span>التشخيص</span><b>ليس تقييمًا أو توصية</b></li></ul></div>')+
 '</div><div class="note-box warn" style="margin-top:14px"><b>حدود الإصدار الأول:</b> لا أسعار سوق أو OHLCV أو توقعات أو إشارات تداول أو قياس أداء تاريخي. الأخبار والمحافظ وإدارة المخاطر الإنتاجية غير مفعّلة ما لم تُسجل حقوقها واختباراتها المستقلة. هذه الصفحة تصف قواعد النشر ولا تمنح أي صلاحية جديدة.</div>';
}
function datasetPanel(){
 const publication=state.data.publicationStatus;
 if(!publication)return '<div class="note-box warn">سجل النشر غير متاح؛ لا يمكن إثبات حالة أي مجموعة بيانات.</div>';
 const records=[...(publication.datasets||[]),...(publication.withheld||[])];
 if(!records.length)return '<div class="note-box">لا توجد مجموعات بيانات مصنفة في سجل النشر الحالي.</div>';
 const keysByPath={
  "data/financial-statements":["auditedMetrics","financialReconciliation","earningsQuality"],
  "data/news-feed.json":["news"],
  "data/reference/company-event-register.json":["companyEvents"],
  "data/reference/issuer-events-register.json":["issuerEvents"],
  "data/reference/corporate-actions-register.json":["corporateActions"]
 };
 const rows=records.map(record=>{
  const keys=keysByPath[record.path]||[];
  const provenances=keys.map(key=>state.data[key]?.provenance).filter(Boolean);
  const source=provenances[0]||{};
  const prov={...(record.provenance||{}),...source};
  const digests=[...new Set(provenances.map(item=>item.sourceFileSha256).filter(Boolean))];
  const sources=Array.isArray(prov.upstreamSources)&&prov.upstreamSources.length?prov.upstreamSources:(record.declaredSources||[]);
  const sourceText=sources.length?sources.map(esc).join("، "):"غير مسجل";
  // A digest is shown only when the corresponding published dataset was loaded
  // through the exact allowlist. Publication metadata alone is not file access.
  const digestText=record.status==="published"&&digests.length?digests.map(esc).join(" · "):"غير مسجل";
  const blocked=record.basis==="excluded_from_v1_nonprice_scope"?esc(record.reason):blockedRightsText(record);
  const stateLabel=record.basis==="excluded_from_v1_nonprice_scope"?"مستبعد من نطاق V1":record.status==="published"?"منشور":record.status==="withheld"?"محجوب":"غير محدد";
  return '<tr><td><b>'+esc(record.path)+'</b></td><td>'+stateLabel+'</td><td>'+esc((record.uses||[]).map(use=>USE_AR[use]||use).join("، ")||"غير محدد")+'</td><td>'+sourceText+'</td><td>'+esc(prov.originRepository||"غير مسجل")+'</td><td>'+esc(prov.importedAt||"غير مسجل")+'</td><td><span dir="ltr">'+digestText+'</span></td><td>'+blocked+'</td></tr>';
 });
 return section("سجل المجموعات وبيانات المصدر",table(["المجموعة","حالة النشر","الاستخدامات","المصادر الأصلية","مستودع الأصل","تاريخ الاستيراد","بصمة SHA-256 الكاملة","الحقوق الناقصة"],rows),"تُعرض البيانات الوصفية من سجل النشر، وتُعرض بصمة الملف فقط للملفات المنشورة والمحملة عبر قائمة السماح. غير المسجل يظل غير متاح.");
}
function dataCenter(){
 const perm=state.data.sourcePermissions,upd=state.data.updateStatus;
 const head=pageHead("DATA CENTER","مركز البيانات","سجل المصادر ومفاتيح حقوقها وحالة آخر تحديث. كل قيمة في الصفحة مقروءة من ملف؛ لا شيء مكتوب هنا يدويًا.","الصلاحيات: قراءة فقط");
 if(!perm)return head+'<div class="note-box warn">ملف الصلاحيات غير متاح في هذه النسخة، لذلك لا تُعرض حالة أي مصدر. الملف المفقود لا يعني أن المصادر معتمدة.</div>';
 const uses=Array.isArray(perm.uses)?perm.uses:[],sources=Array.isArray(perm.sources)?perm.sources:[];
 const useLabels={collect:"الجمع",store:"التخزين",process:"المعالجة",display:"العرض",redistribute:"إعادة النشر"};
 const label={approved:"معتمد",denied:"مقفول",prohibited:"ممنوع"},tone={approved:"teal",denied:"warn",prohibited:"negative"};
 const countApproved=sources.reduce((n,s)=>n+uses.filter(u=>(s.uses||{})[u]==="approved").length,0);
 const countProhibited=sources.reduce((n,s)=>n+uses.filter(u=>(s.uses||{})[u]==="prohibited").length,0);
 const rows=sources.map(s=>'<div class="section-card" style="margin-bottom:10px"><div class="section-head"><h2>'+esc(s.name)+'</h2><small>'+esc(s.id)+'</small></div><div class="section-body"><div class="metric-list">'+uses.map(u=>{const d=(s.uses||{})[u]||"denied";return '<div class="metric-row"><span>'+esc(useLabels[u]||u)+'</span><b class="tag '+(tone[d]||"warn")+'">'+(label[d]||"مقفول")+'</b></div>';}).join('')+'</div></div></div>').join('');
 const updateState=upd&&upd.status?upd.status:"not_yet_recorded";
 const updateText=updateState==="not_yet_recorded"?"لم يُسجَّل بعد":updateState==="recorded"?"مسجّل من ملفات المصادر":esc(updateState);
 const updateNote=upd&&upd.note?esc(upd.note):"لا يوجد سجل تحديث بعد؛ وغياب السجل ليس تحديثًا ناجحًا.";
 return head+
 '<div class="grid stats-grid">'+stat("مصادر مسجّلة",fmt(sources.length,0),"كل مصدر بمفتاح مستقل")+
 stat("استخدامات معتمدة",fmt(countApproved,0),countApproved?"مسجّلة بدليل مكتوب":"لا شيء معتمد")+
 stat("استخدامات ممنوعة",fmt(countProhibited,0),"تمنعها شروط المصدر نفسه")+
 stat("حالة التحديث",updateText,updateNote)+'</div>'+
 section("مفاتيح الصلاحيات لكل مصدر",rows||'<div class="empty">لا توجد مصادر مسجّلة.</div>',"معتمد = دليل مكتوب على الملف · مقفول = مفيش إذن · ممنوع = شروط المصدر بتمنعه")+
 '<div class="note-box warn" style="margin-top:14px">المصدر المقفول لا يوقف مصدرًا آخر: كل مصدر له مفتاحه المستقل، ولكل استخدام قرار منفصل.</div>'+datasetPanel();
}

function priceScopeExcludedPage(title,description){
 return pageHead("OUTSIDE V1 NON-PRICE SCOPE",title,description)+
  '<div class="note-box warn" role="status"><b>غير متاح في الإصدار الأول الحالي.</b><br>تم استبعاد هذه الوظيفة عمدًا من الإصدار غير السعري. لا يتم تحميل بياناتها أو عرض لقطات قديمة، ويمكن إعادة تقييمها في إصدار لاحق بعد اجتياز حقوق المصدر والتحقق المستقل.</div>';
}
function render(){
 const pages={overview,screener:()=>priceScopeExcludedPage("فاحص الأسهم","الفلاتر الحالية تعتمد على السعر والسيولة ومؤشرات مشتقة من لقطة السوق؛ لن نعرضها كأداة جاهزة في هذا الإصدار."),fundamentals,companyResearch:companyResearchPage,technicalResearch:()=>priceScopeExcludedPage("مركز التحليل الفني","المخرجات الفنية تعتمد على سلاسل OHLCV وأساس تعديل الأسعار؛ لا تُعرض ضمن نطاق الإصدار الأول الحالي."),signals:()=>priceScopeExcludedPage("الإشارات الفنية","الإشارات ومستويات السعر مستبعدة من الإصدار الأول غير السعري."),patterns:()=>priceScopeExcludedPage("النماذج السعرية","قياسات النماذج تعتمد على بيانات الأسعار التاريخية، وهي خارج النطاق الحالي."),probability:()=>priceScopeExcludedPage("الاحتمالات الكمية","النموذج الحالي يعتمد على عوائد وأسعار تاريخية؛ لن تُعرض احتمالاته في الإصدار الأول غير السعري."),decisions:()=>priceScopeExcludedPage("رادار فرص الأسهم","رادار الفرص الحالي مرتبط بمدخلات سعرية؛ لا توجد توصيات أو فرص تداول منشورة في هذا الإصدار."),dataQuality:()=>priceScopeExcludedPage("جودة البيانات السعرية","تدقيق السلاسل السعرية وOHLCV مؤجل إلى نطاق مستقل بعد إثبات الحقوق وأساس الإجراءات الرأسمالية."),news:newsDeskPage,events:issuerEventsPage,riskPortfolio:riskPortfolioPage,performance:()=>priceScopeExcludedPage("قياس أداء المنصة","قياس الأداء التاريخي مرتبط بنتائج وبيانات سعرية لم تجتز بوابات الحقوق والتحقق؛ غير متاح في هذا الإصدار."),earningsQuality,methodology,dataCenter};
 const titles={overview:"نظرة عامة",screener:"فاحص الأسهم",fundamentals:"التحليل المالي",companyResearch:"ملف الشركة",technicalResearch:"مركز التحليل الفني",signals:"الإشارات الفنية",patterns:"النماذج السعرية",probability:"الاحتمالات",decisions:"رادار فرص الأسهم",dataQuality:"جودة البيانات",news:"الأخبار ونشرة البورصة",events:"الأحداث والإفصاحات",riskPortfolio:"المخاطر والمحافظ",performance:"قياس أداء المنصة",earningsQuality:"جودة الأرباح",methodology:"المنهجية ومصادر البيانات",dataCenter:"مركز البيانات"};
 if(!pages[state.page])state.page="overview";
 $("#pageTitle").textContent=titles[state.page];
 document.querySelectorAll(".main-nav a").forEach(a=>{const active=a.dataset.page===state.page;a.classList.toggle("active",active);if(active)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
 const content=$("#pageContent");
 // A withheld dataset must not disable unrelated navigation or module UI.
 // The publication builder removes every unapproved dataset from the artifact,
 // so each page names the dataset and the exact missing right it needs.
 content.innerHTML=pages[state.page]();
 const sortControl=$("#sortSelect");if(sortControl)sortControl.value=state.sort;
 const directionControl=$("#directionSelect");if(directionControl)directionControl.value=String(state.direction);
 const notice=missingDatasetsNotice(PAGE_DATASETS[state.page]);
 if(notice)content.insertAdjacentHTML("afterbegin",notice);
}
async function init(){
 try{
  const response=await fetch(DATA_FILES.publicationStatus,{cache:"no-store"});
  if(!response.ok)throw new Error("publication_status_http_"+response.status);
  state.data.publicationStatus=await response.json();
 }catch(error){
  console.error("Publication status unavailable; data loading blocked.",error);
 }
 // Governance metadata remains readable while source-derived market datasets are withheld.
 await Promise.all(["sourcePermissions","updateStatus"].map(async key=>{
  try{const response=await fetch(DATA_FILES[key],{cache:"no-store"});if(!response.ok)throw new Error(response.status);state.data[key]=await response.json();}
  catch(error){console.warn("Governance metadata load failed:",key,error);}
 }));
 // Load only dataset groups explicitly retained by the publication builder.
 // Older/malformed status files have no allowlist and therefore load no market data.
 const published=new Set(Array.isArray(state.data.publicationStatus?.publishedDatasets)?state.data.publicationStatus.publishedDatasets:[]);
 const datasetForKey={
  news:"data/news-feed.json",
  companyEvents:"data/reference/company-event-register.json",
  issuerEvents:"data/reference/issuer-events-register.json",
  corporateActions:"data/reference/corporate-actions-register.json",
  auditedMetrics:"data/financial-statements",
  financialReconciliation:"data/financial-statements",
  earningsQuality:"data/financial-statements"
 };
 await Promise.all(Object.entries(DATA_FILES).filter(([key])=>datasetForKey[key]&&published.has(datasetForKey[key])&&(key!=="news"||newsRightsApproved())).map(async([key,url])=>{
  try{const response=await fetch(url,{cache:"no-store"});if(!response.ok)throw new Error(response.status);state.data[key]=await response.json();}
  catch(error){console.warn("Published dataset failed to load:",key,error);}
 }));
 alertSnapshot();render();
}
$("#pageContent").addEventListener("click",event=>{const target=event.target?.closest?.("[data-news-ticker]");if(!target)return;const ticker=String(target.getAttribute("data-news-ticker")||"").trim();if(!/^[A-Z0-9._-]{1,24}$/i.test(ticker))return;state.query=ticker;if(state.page!=="companyResearch")location.hash="companyResearch";else render();});
$("#pageContent").addEventListener("input",event=>{if(event.target?.id!=="stockSearch")return;const position=event.target.selectionStart??event.target.value.length;state.query=event.target.value;render();const next=$("#stockSearch");if(next){next.focus();if(typeof next.setSelectionRange==="function")next.setSelectionRange(position,position);}});
$("#pageContent").addEventListener("change",event=>{if(event.target?.id==="sortSelect"){state.sort=event.target.value;render();}if(event.target?.id==="directionSelect"){state.direction=Number(event.target.value)===1?1:-1;render();}});
window.addEventListener("hashchange",()=>{state.page=location.hash.slice(1)||"overview";if(state.page!=="companyResearch")state.query="";render();});
function closeMobileMenu(returnFocus=false){
 $("#sidebar").classList.remove("open");
 $("#scrim").classList.remove("show");
 $("#menuButton").setAttribute("aria-expanded","false");
 $("#scrim").setAttribute("aria-hidden","true");
 if(returnFocus)$("#menuButton").focus();
}
function openMobileMenu(){
 $("#sidebar").classList.add("open");
 $("#scrim").classList.add("show");
 $("#menuButton").setAttribute("aria-expanded","true");
 $("#scrim").setAttribute("aria-hidden","false");
 $("#sidebar").querySelector(".main-nav a")?.focus();
}
$("#menuButton").addEventListener("click",()=>{$("#sidebar").classList.contains("open")?closeMobileMenu():openMobileMenu();});
$("#scrim").addEventListener("click",()=>closeMobileMenu(true));
document.querySelectorAll(".main-nav a").forEach(a=>a.addEventListener("click",()=>closeMobileMenu()));
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&$("#sidebar").classList.contains("open"))closeMobileMenu(true);});
init();