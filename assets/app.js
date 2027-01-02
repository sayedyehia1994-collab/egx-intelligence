const DATA_FILES = {
  status: "./data/legacy-snapshot/status.json",
  publicationStatus: "./data/reference/publication-status.json",
  market: "./data/legacy-snapshot/market_summary.json",
  screener: "./data/legacy-snapshot/screener.json",
  signals: "./data/legacy-snapshot/signals.json",
  patterns: "./data/legacy-snapshot/patterns.json",
  fundamentals: "./data/legacy-snapshot/fundamentals.json",
  levels: "./data/legacy-snapshot/levels.json",
  probability: "./data/legacy-snapshot/probability.json",
  tickerMaster: "./data/reference/ticker-master.json",
  news: "./data/news-feed.json",
  backtest: "./data/backtest-results.json",
  dataQuality: "./data/reference/market-data-quality.json",
  researchExclusions: "./data/reference/research-exclusion-events.json",
  technicalResearch: "./data/reference/technical-research-status.json",
  auditedMetrics: "./data/financial-statements/derived/financial-metrics-index.json",
  financialReconciliation: "./data/financial-statements/derived/financial-reconciliation-index.json",
  earningsQuality: "./data/financial-statements/derived/earnings-quality-review.json",
  sourcePermissions: "./data/reference/source-permissions.json",
  updateStatus: "./data/reference/update-status.json"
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
const PAGE_DATASETS={overview:["data/legacy-snapshot"],screener:["data/legacy-snapshot"],fundamentals:["data/legacy-snapshot","data/financial-statements"],earningsQuality:["data/financial-statements"],technicalResearch:["data/reference/technical-research-status.json"],signals:["data/legacy-snapshot"],patterns:["data/legacy-snapshot"],probability:["data/legacy-snapshot"],decisions:["data/legacy-snapshot","data/reference/ticker-master.json"],dataQuality:["data/reference/market-data-quality.json"],performance:["data/backtest-results.json"],news:["data/news-feed.json"],methodology:[],dataCenter:[]};

const analysisEngineNotice = '<div class="note-box warn" style="margin-bottom:14px"><b>محرك التحليل الأساسي والفني — قيد الاعتماد.</b> تم تجهيز محرك جودة وربحية ومخاطر أساسية، وربطه بنتائج الاتجاه والزخم والنماذج الفنية. لا تُحسب الدرجات على بيانات فعلية قبل اعتماد حقوق المعالجة وجودة البيانات. درجة الفرصة تظل غير متاحة حتى وجود قيمة عادلة موثقة وسعر مرخص مطابق التاريخ؛ وعند غياب الحقوق أو فشل الجودة تكون الثقة صفرًا.</div>';
function financialResearchRightsApproved(){return window.EGXResearchRightsGate?.issuerFinancialDisplayApproved(state.data.sourcePermissions)===true;}
function marketResearchRightsApproved(){return window.EGXResearchRightsGate?.historicalTechnicalDisplayApproved(state.data.sourcePermissions)===true;}

function researchDecisionWorkspace(){
 const financial=financialResearchRightsApproved(),market=marketResearchRightsApproved();
 const registry=state.data.sourcePermissions?.sources||[];
 const source=id=>registry.find(item=>item.id===id)||{};
 const row=(label,value)=>'<div class="metric-row"><span>'+label+'</span>'+value+'</div>';
 const status=ok=>'<b class="'+(ok?'positive':'negative')+'">'+(ok?'معتمد بدليل مكتمل':'غير معتمد — محجوب')+'</b>';
 const useLabel={collect:"الجمع",store:"التخزين",process:"المعالجة",display:"عرض المخرجات",redistribute:"إعادة التوزيع"};
 const reasonBlock=id=>{
  const item=source(id),uses=item.uses||{},approval=item.approval;
  const required=id==="issuer_ir"?["store","process","display"]:["collect","store","process","display","redistribute"];
  const gaps=required.filter(key=>uses[key]!=="approved"||!approval||!Array.isArray(approval.uses)||!approval.uses.includes(key));
  const details=gaps.map(key=>useLabel[key]+": "+(uses[key]==="prohibited"?"محظور بشروط المصدر":uses[key]==="approved"?"الدليل لا يغطي الاستخدام":"غير معتمد")).join(" · ");
  return '<div class="metric-list" style="margin-top:10px"><b>'+esc(item.name||id)+'</b><p class="stat-note">'+esc(item.reason||"لا يوجد سبب موثق في سجل الصلاحيات.")+'</p><p class="stat-note"><b>الاستخدامات التي تمنع الاعتماد:</b> '+esc(details||"لا توجد فجوات مسجلة؛ يلزم التحقق من اكتمال الدليل.")+'</p></div>';
 };
 const blockedReasons=[
  !financial?"حقوق القوائم المالية: التخزين والمعالجة وعرض المؤشرات غير معتمدة بدليل مكتمل.":null,
  !market?"حقوق بيانات السوق التاريخية: يلزم اعتماد الجمع والتخزين والمعالجة والعرض وإعادة التوزيع لكل من المصدرين.":null,
  "لا يتم استدعاء محرك التحليل المدمج على أسهم فعلية قبل اجتياز بوابات الحقوق والجودة والهوية والفترة.",
  "لا توجد درجات جودة أو مخاطر أو ثقة فعلية معروضة؛ درجة الفرصة تظل غير متاحة حتى وجود تقييم موثق وسعر مرخص مطابق التاريخ."
 ].filter(Boolean);
 return '<div class="section-card" style="margin-bottom:14px"><div class="section-head"><h2>مختبر التحليل الفني وطبقة القرار</h2><small>محركات مفسرة · لا توصيات آلية</small></div><div class="section-body">'+
 '<div class="grid stats-grid">'+
 '<div class="stat-card"><span>عائلة الاتجاه</span><b>45%</b><small>SMA20 / SMA50 / SMA200 alignment</small></div>'+
 '<div class="stat-card"><span>هيكل السعر</span><b>30%</b><small>قمم وقيعان مؤكدة</small></div>'+
 '<div class="stat-card"><span>الزخم</span><b>25%</b><small>RSI واتساقه مع الاتجاه</small></div>'+
 '</div><div class="grid two-col" style="margin-top:12px">'+
 '<div class="metric-list"><b>تأكيدات ومخاطر فنية</b>'+
 row("قوة الاتجاه", "ADX — عامل سياقي وليس اتجاهًا مستقلًا")+
 row("المشاركة", "Relative Volume — تأكيد أو خفض للثقة")+
 row("التذبذب", "ATR% يدخل المخاطر المبدئية؛ Parkinson مقياس تذبذب مستقل")+
 row("التعارض", "تعارض الأدلة يخفض الثقة وقد ينتج تقييمًا محايدًا")+
 '</div><div class="metric-list"><b>محاور التحليل الأساسي</b>'+
 row("الربحية", "هوامش الربح والعائد على الأصول وحقوق الملكية")+
 row("السيولة والمديونية", "Current Ratio والالتزامات إلى الأصول")+
 row("جودة الأرباح", "التدفق التشغيلي مقارنة بصافي الربح")+
 row("الفرصة العادلة", "لا تُحسب دون تقييم موثق وسعر مطابق التاريخ")+
 '</div></div><div class="metric-list" style="margin-top:12px"><b>حالة أهلية المحركات</b>'+
 row("محرك التحليل الأساسي",status(financial))+
 row("محرك التحليل الفني",status(market))+
 row("طبقة القرار الفني","<b class=\"negative\">محجوبة — لا يوجد تحليل فني فعلي مؤهل للعرض</b>")+
 row("القرار البحثي المدمج","<b class=\"negative\">محجوب — لا تُنتج درجة أو تصنيف سهم قبل اكتمال المدخلات المعتمدة</b>")+
 '</div><div class="metric-list" style="margin-top:12px"><b>أسباب الحجب الحالية</b>'+
 blockedReasons.map((reason,index)=>'<div class="metric-row"><span>'+(index+1)+'</span><span>'+esc(reason)+'</span></div>').join("")+
 '</div>'+reasonBlock("issuer_ir")+reasonBlock("mubasher")+reasonBlock("tradingview_market_data")+
 '<p class="stat-note">الأوزان مواصفات منهجية وليست نتائج أسهم. لا يتم تشغيل التحليل الفعلي أو عرض أي score ما لم تعتمد حقوق المصدر ويجتاز السجل بوابات الهوية والجودة والتاريخ. الثقة مقياس تغطية واتفاق أدلة وليست احتمال عائد أو نجاح.</p></div></div>'+
 (typeof window!=="undefined"&&window.EGXResearchDecisionReport?.render?window.EGXResearchDecisionReport.render(null):"");
}
function researchRightsPanel(){
 const financial=financialResearchRightsApproved(),market=marketResearchRightsApproved();
 const registry=state.data.sourcePermissions?.sources||[];
 const sourceState=id=>(registry.find(x=>x.id===id)?.uses)||{};
 const financialState=sourceState("issuer_ir"),mubasherState=sourceState("mubasher"),tradingviewState=sourceState("tradingview_market_data");
 const status=(ok)=>'<b class="'+(ok?'positive':'negative')+'">'+(ok?'معتمد بدليل مكتمل':'غير معتمد — محجوب')+'</b>';
 const row=(name,value)=>'<div class="metric-row"><span>'+name+'</span>'+value+'</div>';
 const useText=u=>u==="approved"?"معتمد":u==="prohibited"?"محظور":"غير مثبت";
 return '<div class="section-card"><div class="section-head"><h2>بوابة حقوق البيانات</h2><small>Fail-closed · لا تُعرض نتائج قبل اكتمال الدليل</small></div><div class="section-body"><div class="metric-list">'+
 row("القوائم المالية ومؤشراتها المشتقة",status(financial))+
 row("المعالجة البحثية التاريخية للسوق",status(market))+
 row("حقوق مصدر القوائم — التخزين / المعالجة / العرض",["store","process","display"].map(k=>k+": "+useText(financialState[k])).join(" · "))+
 row("حقوق Mubasher — الجمع / التخزين / المعالجة / العرض / إعادة التوزيع",["collect","store","process","display","redistribute"].map(k=>k+": "+useText(mubasherState[k])).join(" · "))+
 row("حقوق TradingView — الجمع / التخزين / المعالجة / العرض / إعادة التوزيع",["collect","store","process","display","redistribute"].map(k=>k+": "+useText(tradingviewState[k])).join(" · "))+
 '</div><div class="metric-list" style="margin-top:14px"><b>حالة مخرجات التحليل المدمج</b>'+
 row("جودة الشركة الأساسية",financial?'بانتظار تشغيل محكوم بمدخلات معتمدة':'محجوبة — حقوق القوائم غير معتمدة')+
 row("المخاطر الأساسية والفنية",financial&&market?'بانتظار تشغيل محكوم بمدخلات معتمدة':'محجوبة — لا توجد مدخلات مكتملة الحقوق')+
 row("درجة الفرصة", "غير متاحة — لا توجد قيمة عادلة موثقة وسعر سوق مرخص مطابق التاريخ")+
 row("الثقة المدمجة",market?'لا تُحسب قبل مطابقة الهوية والجودة والفترة':'0 — حقوق معالجة بيانات السوق غير معتمدة')+
 row("أهلية التداول",'<b class="negative">موقوفة — المحرك بحثي وليس محرك تنفيذ</b>')+
 '</div><p class="stat-note">هذه حالات أهلية وليست نتائج تحليل فعلية. الملكية أو وجود نسخة من الأرشيف لا يثبت وحده حقوق المصدر. لا يتم تحميل أو حساب أو عرض مؤشرات فعلية من مصدر غير معتمد بدليل يغطي الاستخدام المحدد.</p></div></div>';
}

const publishedDatasets=()=>new Set(Array.isArray(state.data.publicationStatus?.publishedDatasets)?state.data.publicationStatus.publishedDatasets:[]);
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
 const publication=state.data.publicationStatus, el=$("#snapshotAlert");
 const publishedCount=Array.isArray(publication?.publishedDatasets)?publication.publishedDatasets.length:0;
 if(!publishedCount){
  el.className="snapshot-alert error";
  el.textContent="المنصة متاحة للتنقل؛ لا توجد مجموعة بيانات منشورة. "+(publication?.messageAr||"تعذر التحقق من سجل صلاحيات النشر، لذلك لم يتم تحميل بيانات السوق.");
  $("#dataDate").textContent="بيانات السوق غير منشورة";
  return;
 }
 const s=state.data.status;
 const archiveLag=(state.data.updateStatus?.sources||[]).find(x=>x.id==="owner_published_archive")?.lagDays;
 if(!s){el.className="snapshot-alert error";el.textContent="تعذر تحميل حالة البيانات. لن يتم عرض هذه اللقطة باعتبارها بيانات حديثة.";return;}
 const session=s.session||s.expected_session||"غير محدد";
 const ok=s.freshness?.ok===true && s.last_attempt_status==="success";
 el.className="snapshot-alert "+(ok?"ok":"");
 el.innerHTML=ok
 ? "لقطة مستوردة من الأرشيف المنشور — جلسة البيانات: <b>"+esc(session)+"</b>. حالة الفحص وقت الاستيراد: <b>ناجح</b>."+(hasNumber(archiveLag)?" عمر اللقطة: <b>"+fmt(archiveLag,0)+" يوم</b>.":"")+" هذه ليست تغذية لحظية، ويجب تحديثها قبل استخدامها لاتخاذ قرار."
 : "تنبيه: حالة البيانات لا تؤكد حداثة اللقطة. آخر جلسة مسجلة: <b>"+esc(session)+"</b>. راجع المصدر قبل الاعتماد على أي رقم.";
 $("#dataDate").textContent="جلسة "+session;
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
 const rows=getRows(), market=state.data.market||{}, status=state.data.status||{};
 const leaders=[...rows].sort((a,b)=>(b.turnover||0)-(a.turnover||0)).slice(0,8);
 const top=table(["السهم","السعر (جنيه)","التغير","قيمة التداول"],leaders.map(r=>'<tr><td>'+tickerCell(r)+'</td><td>'+fmt(r.price,3)+'</td><td class="'+(r.change>0?"positive":r.change<0?"negative":"neutral")+'">'+pct(r.change)+'</td><td>'+money(r.turnover)+'</td></tr>'));
 const trades=market.trading?.listed_stocks_incl_sme||{};
 const activity=market.investor_activity?.rows||{};
 const totalNet=activity.Total?.institutions?.net;
 return pageHead("MARKET INTELLIGENCE","لوحة متابعة السوق المصري","نظرة موحدة على الأسهم والسيولة والبيانات المالية والإشارات الفنية.","الكون: "+fmt(rows.length,0)+" سهم")+
 '<div class="grid stats-grid">'+
 stat("الأسهم في لقطة الفلتر",fmt(rows.length,0),"مصدرها TradingView scanner")+
 stat("قيمة تداول الأسهم",money(trades.egp_value),"وفق تقرير البورصة للجلسة "+fmtDate(market.session_date))+
 stat("حجم التداول",fmt(trades.volume,0),"سهم — يشمل الشركات الصغيرة والمتوسطة")+
 stat("صافي المؤسسات",fmt(totalNet,1)+" مليون","جنيه مصري — وفق تقرير السوق")+
 '</div><div style="margin-top:14px">'+marketPulse(rows)+'</div><div class="grid two-col">'+section("أعلى الأسهم من حيث قيمة التداول",top,"حسب اللقطة المستوردة")+
 section("حالة منظومة البيانات",'<div class="section-body"><div class="metric-list">'+
 '<div class="metric-row"><span>آخر جلسة</span><strong>'+esc(status.session||"—")+'</strong></div>'+
 '<div class="metric-row"><span>حالة التحديث المسجلة</span><strong class="'+(status.last_attempt_status==="success"?"positive":"negative")+'">'+esc(status.last_attempt_status||"—")+'</strong></div>'+
 '<div class="metric-row"><span>الأسهم المفحوصة في اللوحة</span><strong>'+fmt(status.panel_freshness?.panel_tickers,0)+'</strong></div>'+
 '<div class="metric-row"><span>أسهم قديمة وقت الفحص</span><strong>'+fmt(status.panel_freshness?.stale_tickers,0)+'</strong></div>'+
 '<div class="metric-row"><span>التحقق من تقرير السوق</span><strong>'+esc(market.verification?.status||"—")+'</strong></div></div><div class="note-box warn" style="margin-top:14px">البيانات الحالية نسخة مرجعية مستوردة من المشروع السابق. لا يوجد حتى الآن تحديث تلقائي مستقل داخل المشروع الجديد.</div></div>',"فحص المصدر القديم")+
 '</div><div style="margin-top:14px">'+section("مكونات المنصة",'<div class="section-body"><div class="grid three-col">'+
 '<div class="note-box"><b>الفحص المالي والفني</b><br>فلترة متعددة العوامل مع عرض القيم ومصدرها.</div>'+
 '<div class="note-box"><b>التحليل الأساسي</b><br>القوائم والنسب المالية مع تمييز البيانات المفقودة.</div>'+
 '<div class="note-box"><b>الإشارات والنماذج</b><br>إشارات قابلة للتفسير وقياسات تاريخية لا توصيات آلية.</div></div></div>')+'</div>';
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
 const marketRights=marketResearchRightsApproved(),financialRights=financialResearchRightsApproved();
 if(!marketRights&&!financialRights)return pageHead("FUNDAMENTAL ANALYSIS","التحليل المالي","عرض النسب ومؤشرات القوائم مشروط بحقوق المصدر.")+analysisEngineNotice+researchRightsPanel()+'<div class="note-box warn">تم حجب كل القيم المالية المشتقة في هذه الصفحة؛ لا تُعرض أرقام فعلية أو درجات بحثية قبل اعتماد الحقوق.</div>';
 const rows=(marketRights?getRows():[]).filter(r=>(String(r.ticker)+" "+String(r.name_ar||"")).toLowerCase().includes(state.query.toLowerCase()));
 const body=table(["السهم","القيمة السوقية","P/E","EPS","العائد النقدي","P/B","ROE","دين/حقوق ملكية"],rows.slice(0,200).map(r=>{
 const f=getFinancial(r.ticker);return '<tr><td>'+tickerCell(r)+'</td><td>'+money(f.market_cap??r.mcap)+'</td><td>'+fmt(f.pe??r.pe,2)+'</td><td>'+fmt(f.eps??r.eps,3)+'</td><td>'+pct(f.div_yield??r.div_yield)+'</td><td>'+fmt(f.pb??r.pb,2)+'</td><td>'+pct(f.roe??r.roe)+'</td><td>'+fmt(f.debt_equity,2)+'</td></tr>';
 }));
 const labels={gross_margin_pct:"هامش مجمل الربح",operating_margin_pct:"هامش التشغيل",net_margin_pct:"هامش صافي الربح",current_ratio:"نسبة التداول",liabilities_to_equity:"الالتزامات / حقوق الملكية",operating_cash_to_net_profit:"التدفق التشغيلي / صافي الربح",free_cash_flow:"التدفق النقدي الحر"};
 const warningLabels={material_fair_value_revaluation_gain:"يتضمن مكاسب إعادة تقييم جوهرية",non_recurring_bargain_purchase_gain:"يتضمن مكسب شراء تفاوضي غير متكرر",capex_cash_paid_unverified:"الإنفاق الرأسمالي النقدي غير متحقق منه"};
 const reconciliationLabels={balance_sheet_equation:"معادلة الميزانية",cash_flow_cash_bridge:"مطابقة رصيد النقدية",operating_cash_pre_working_capital_reconciliation:"التدفق التشغيلي قبل رأس المال العامل",operating_cash_working_capital_reconciliation:"تسوية رأس المال العامل",operating_cash_post_subtotal_deductions_reconciliation:"الخصومات بعد التدفق التشغيلي",operating_cash_working_capital_and_post_deductions_reconciliation:"تسوية رأس المال العامل والخصومات"};
 const allRecords=financialRights?Object.values(state.data.auditedMetrics?.records||{}):[];
 const records=allRecords.filter(x=>!state.query||x.ticker.toLowerCase().includes(state.query.toLowerCase())||x.issuer.toLowerCase().includes(state.query.toLowerCase()));
 const mixedReportingBases=new Set(allRecords.map(record=>record.reporting_basis)).size>1;
 const auditedCards=records.map(record=>{
  const metricCards=record.metrics.map(item=>{
   const value=item.value===null?"غير متاح":(["gross_margin_pct","operating_margin_pct","net_margin_pct"].includes(item.code)?pct(item.value):["current_ratio","liabilities_to_equity"].includes(item.code)?fmt(item.value,2):item.code==="operating_cash_to_net_profit"?pct(item.value*100):fmt(item.value,2));
   const warnings=item.warnings.map(flag=>'<small class="audited-warning">'+esc(warningLabels[flag]||flag)+'</small>').join("");
   const compare=item.comparability_warning?'<small class="audited-comparability">مقارنة سنوية محدودة</small>':"";
   return '<div class="audited-financial-metric"><span>'+esc(labels[item.code]||item.code)+'</span><b>'+value+'</b>'+warnings+compare+'</div>';
  }).join("");
  const reconciliation=state.data.financialReconciliation?.records?.[record.ticker];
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
  const unitLabel=record.unit_scale===1?"جنيه":record.unit_scale===1000?"ألف جنيه":record.unit_scale===1000000?"مليون جنيه":"وحدة × "+record.unit_scale;
  return '<article class="audited-financial-card"><div class="audited-financial-head"><div><b>'+esc(record.issuer)+'</b><small>'+esc(record.ticker)+' · '+basisLabel+' مدققة · '+esc(record.period.end)+'</small></div><span class="tag teal">مصدر مدقق</span></div><div class="audited-financial-grid">'+metricCards+'</div>'+reconciliationPanel+'<div class="audited-financial-foot">العملة: '+esc(record.currency)+' · وحدة القياس: '+esc(unitLabel)+' · <a href="'+esc(record.source_urls[0])+'" target="_blank" rel="noopener">فتح المصدر الأصلي</a></div></article>';
 }).join("");
 const basisWarning=mixedReportingBases?'<div class="note-box warn" style="margin-bottom:13px">تنبيه المقارنة: العينات تشمل قوائم مجمعة وأخرى منفردة. لا تقارن نسب الشركات مباشرة قبل توحيد أساس العرض ونطاق التوحيد، ومراعاة اختلاف القطاعات والفترات.</div>':"";
 return pageHead("FUNDAMENTAL ANALYSIS","التحليل المالي","النسب الأساسية من لقطة السوق، وبجوارها مؤشرات مستخرجة من قوائم مالية مدققة عند توافرها.","تاريخ لقطة النسب: "+esc(state.data.fundamentals?.asof||"—"))+
 analysisEngineNotice+
 '<div class="toolbar"><input class="field search" id="stockSearch" placeholder="ابحث بكود السهم أو اسمه…" value="'+esc(state.query)+'"></div>'+
 basisWarning+
 section("النسب المالية من لقطة السوق",marketRights?body:'<div class="note-box warn">محجوب لحين اعتماد حقوق معالجة وعرض بيانات السوق.</div>',"بيانات مرجعية · القيم المفقودة لا تتحول إلى صفر")+
 section("مؤشرات القوائم المالية المدققة",financialRights?(auditedCards||'<div class="note-box">لا توجد عينة مدققة مطابقة لبحثك.</div>'):'<div class="note-box warn">محجوب لحين اعتماد حقوق تخزين ومعالجة وعرض مستندات المصدر.</div>',"مصدر أصلي · 2025 · مؤشرات قابلة للتتبع وتحذيرات على مستوى كل مؤشر")+
 '<div class="note-box warn" style="margin-top:13px">هذه العينات لا تمثل تغطية كاملة للسوق ولا تصلح وحدها لترتيب الشركات بين قطاعات مختلفة. المؤشرات التي تحمل تحذيرات لا تُفسر كأداء تشغيلي متكرر. التدفق النقدي الحر غير متاح عند غياب إنفاق رأسمالي نقدي موثق.</div>';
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
 // Rights must be checked before reading legacy rows or invoking the ranking engine.
 // This page uses historical market-derived inputs, so pending rights means no
 // evaluation, ranking, score, candidate card, or target calculation.
 if(!marketResearchRightsApproved()){
  return pageHead("PROFIT-FIRST INTELLIGENCE","رادار فرص الربح","الترتيب الفني متوقف لحين اعتماد حقوق معالجة بيانات السوق التاريخية.")+
   researchDecisionWorkspace()+researchRightsPanel()+
   '<div class="note-box warn" role="status"><b>رادار الأسهم محجوب حاليًا.</b><br>لم يتم تحميل صفوف الأسهم إلى محرك الترتيب، ولم تُحسب درجات أو مرشحين أو أهداف سعرية. سيظل الرادار متوقفًا حتى اعتماد حقوق الجمع والتخزين والمعالجة والعرض لكل مصدر مطلوب.</div>';
 }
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
 if(window.EGXResearchRightsGate?.historicalTechnicalDisplayApproved(state.data.sourcePermissions)!==true)return pageHead("TECHNICAL RESEARCH","مركز التحليل الفني","حالة المحركات وطبقة القرار دون تشغيل الأرشيف التاريخي.")+researchDecisionWorkspace()+analysisEngineNotice+researchRightsPanel()+'<div class="note-box warn"><b>نتائج التحليل التاريخي محجوبة.</b><br>لن نعرض أعداد الأسهم أو الشموع أو تغطية المؤشرات أو نتائج العوامل المستخرجة من الأرشيف حتى يثبت حق التخزين والمعالجة والعرض لكل مصدر. المحركات والاختبارات الاصطناعية تظل قابلة للتطوير.</div>';
 const r=state.data.technicalResearch;
 if(!r)return pageHead("TECHNICAL RESEARCH","مركز التحليل الفني","سجل حالة محركات التحليل الفني والتحقق التاريخي.")+researchDecisionWorkspace()+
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
 analysisEngineNotice+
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

function methodology(){
 const st=state.data.status||{}, d=state.data.screener||{}, f=state.data.fundamentals||{}, q=state.data.dataQuality||{};
 return pageHead("DATA GOVERNANCE","المنهجية ومصادر البيانات","صفحة الشفافية: ما الذي تم استيراده، وما الذي لم يتم اعتماده بعد.","الإصدار الأول — هيكل مستقل")+
 '<div class="grid two-col">'+section("سجل البيانات المستوردة",'<div class="section-body"><div class="metric-list">'+
 '<div class="metric-row"><span>الفلتر</span><strong>'+esc(d.source||"—")+'</strong></div>'+
 '<div class="metric-row"><span>تاريخ لقطة الفلتر</span><strong>'+esc(d.asof||"—")+'</strong></div>'+
 '<div class="metric-row"><span>تاريخ القوائم المالية</span><strong>'+esc(f.asof||"—")+'</strong></div>'+
 '<div class="metric-row"><span>جلسة السوق</span><strong>'+esc(state.data.market?.session_date||"—")+'</strong></div>'+
 '<div class="metric-row"><span>حالة آخر تحديث في المصدر</span><strong>'+esc(st.last_attempt_status||"—")+'</strong></div>'+
 '</div></div>')+
 section("تدقيق جودة السجل التاريخي",'<div class="section-body"><div class="metric-list"><div class="metric-row"><span>تاريخ التدقيق</span><strong>'+esc(q.asof||"غير متاح")+'</strong></div><div class="metric-row"><span>عدد الأسهم</span><strong>'+fmt(q.totals?.tickerCount,0)+'</strong></div><div class="metric-row"><span>سلاسل موقوفة</span><strong>'+fmt(q.totals?.blocked,0)+'</strong></div><div class="metric-row"><span>تحتاج مراجعة</span><strong>'+fmt(q.totals?.review,0)+'</strong></div><div class="metric-row"><span>أساس الإجراءات الرأسمالية</span><strong>غير معتمد</strong></div></div><div class="note-box warn">التدقيق يفحص الفجوات والقفزات وجودة OHLCV. لا يثبت وحده صحة تعديلات التوزيعات أو التجزئة أو حقوق استخدام البيانات؛ لذلك تظل بوابة التداول مغلقة.</div></div>')+
 section("قواعد عدم التضليل",'<div class="section-body"><ul class="list-clean"><li><span>البيانات المفقودة</span><b>لا تتحول إلى صفر</b></li><li><span>السعر المتأخر</span><b>لا يوصف بأنه لحظي</b></li><li><span>المحرك غير المختبر</span><b>لا يدخل الإنتاج</b></li><li><span>البيانات التاريخية</span><b>لا تُستبدل بصمت</b></li><li><span>إشارة فنية</span><b>ليست توصية تداول</b></li></ul></div>')+'</div>'+
 '<div class="section-card" style="margin-top:14px"><div class="section-head"><h2>قيود يجب الحفاظ عليها</h2></div><div class="section-body"><div class="note-box warn">إعادة بناء الأرشيف على فرع archive-rebuild في المستودع القديم غير منشورة، وملف BUILD-NOTES يسجل وجود 61 اسماً بربط تاريخي غير موثوق و39 اسماً بلا بيانات تاريخية. لذلك لا نستخدم تلك النسخة كبيانات إنتاج ولا نعيد قياس درجات المؤشرات عليها دون مراجعة مستقلة.</div><p style="font-size:11px;color:var(--muted);line-height:2">مصادر التوثيق الأصلية: SOURCE.md وBUILD-NOTES.md وstatus.json وملفات البيانات في المستودع القديم. تم الاحتفاظ باللقطة داخل data/legacy-snapshot دون تعديل المصدر.</p></div></div>';
}

function datasetPanel(){
 const p=state.data.publicationStatus, upd=state.data.updateStatus;
 const published=publishedDatasets();
 const all=[...(p?.datasets||[]),...(p?.withheld||[])].sort((a,b)=>String(a.path).localeCompare(String(b.path)));
 const datasetRows=all.map(d=>{
  const isPub=published.has(d.path)||d.status==="published";
  const basis=isPub?(d.basis==="owner_display_decision"?"قرار مالك المنصة":"صلاحيات مصدر مسجّلة"):"لا يوجد أساس حق";
  const owner=d.ownerDecision?esc(d.ownerDecision.id):"—";
  const prov=d.provenance||{};
  const blocked=(d.upstreamBlocked||d.blocked||[]);
  const rights=blocked.length?blocked.map(b=>esc(b.sourceId)+" / "+(USE_AR[b.use]||b.use)+" = "+(CODE_AR[b.code]||b.code)).join("<br>"):"لا يوجد حق ناقص";
  return '<tr><td><b>'+esc(d.path)+'</b><div class="muted" style="font-size:10px">'+esc(prov.label||"—")+'</div></td><td><span class="tag '+(isPub?"teal":"warn")+'">'+(isPub?"منشور":"محجوب")+'</span></td><td>'+esc(basis)+'</td><td style="font-size:10px">'+owner+'</td><td>'+esc(prov.session||prov.asOf||"—")+'</td><td style="font-size:10px">'+rights+'</td></tr>';
 });
 const updRows=((upd&&upd.sources)||[]).map(s=>'<tr><td><b>'+esc(s.name||s.id)+'</b><div class="muted" style="font-size:10px">'+esc(s.id)+'</div></td><td style="font-size:10px">'+esc(statusAr(s.status))+'</td><td style="font-size:10px">'+isoTime(s.lastAttemptAt||"لم تُجرَّب")+'</td><td style="font-size:10px">'+isoTime(s.lastSuccessAt||"—")+'</td><td>'+esc(s.lastSession||"—")+'</td><td>'+fmt(s.lagDays,0)+'</td><td style="font-size:10px;white-space:normal;min-width:190px">'+arabizeUses(s.failureReason||"—")+'</td></tr>');
 return section("حالة مجموعات البيانات وأساس نشرها",table(["المجموعة","الحالة","أساس النشر","قرار المالك","الجلسة","الحق الناقص"],datasetRows.length?datasetRows:['<tr><td colspan="6" class="empty">لا توجد مجموعات مسجلة.</td></tr>']),"مقروء من publication-status.json")+
 section("سجل التحديث لكل مصدر",table(["المصدر","الحالة","آخر محاولة","آخر نجاح","آخر جلسة","تأخر (أيام)","سبب التوقف"],updRows.length?updRows:['<tr><td colspan="7" class="empty">ملف سجل التحديث غير متاح.</td></tr>']),upd&&upd.asOf?"تاريخ الملف: "+isoTime(upd.asOf):"")+
 '<div class="note-box warn" style="margin-top:14px">«لم تُجرَّب» تعني أن هذا المستودع لم يحاول التحديث من هذا المصدر، وليست نجاحًا. المصدر المحجوب يوقف بياناته فقط، ولا يوقف بقية المنصة.</div>';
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

// Legacy snapshot pages contain source-derived market history and must not
// invoke their renderers while historical market-processing/display rights are pending.
function marketPageRightsBlocked(page){
 if(["overview","screener","signals","patterns","probability","performance","dataQuality"].includes(page))return !marketResearchRightsApproved();
 if(["fundamentals","earningsQuality"].includes(page))return !financialResearchRightsApproved();
 return false;
}
function render(){
 const pages={overview,screener,fundamentals,technicalResearch:technicalResearchPage,signals,patterns,probability,decisions:decisionRadar,dataQuality:dataQualityPage,news:()=>state.data.news?window.EGXNewsDesk.render(state.data.news):pageHead("NEWS DESK","الأخبار ونشرة البورصة","لن يتم عرض أخبار قبل توثيق صلاحيات المصدر.")+'<div class="note-box warn">تم تعليق عرض موجز الأخبار لحين التحقق من حقوق الجمع والمعالجة والعرض.</div>',performance,earningsQuality,methodology,dataCenter};
 const titles={overview:"نظرة عامة",screener:"فاحص الأسهم",fundamentals:"التحليل المالي",technicalResearch:"مركز التحليل الفني",signals:"الإشارات الفنية",patterns:"النماذج السعرية",probability:"الاحتمالات",decisions:"رادار فرص الأسهم",dataQuality:"جودة البيانات",news:"الأخبار ونشرة البورصة",performance:"قياس أداء المنصة",earningsQuality:"جودة الأرباح",methodology:"المنهجية ومصادر البيانات",dataCenter:"مركز البيانات"};
 if(!pages[state.page])state.page="overview";
 $("#pageTitle").textContent=titles[state.page];
 document.querySelectorAll(".main-nav a").forEach(a=>a.classList.toggle("active",a.dataset.page===state.page));
 const content=$("#pageContent");
 // Block every legacy market-derived page before its renderer can read rows,
 // historical aggregates, signals, patterns, probabilities or performance data.
 if(marketPageRightsBlocked(state.page)){
  content.innerHTML=pageHead("RESEARCH WITHHELD",titles[state.page],"عرض هذا القسم متوقف لحين اعتماد حقوق معالجة وعرض بيانات السوق التاريخية.")+
   researchRightsPanel()+
   '<div class="note-box warn" role="status"><b>القسم محجوب حاليًا.</b><br>لم يتم تشغيل عارض هذا القسم أو قراءة بياناته السوقية أو حساب أي درجات أو ترتيبات. تظل الصفحات المستقلة عن بيانات السوق متاحة.</div>';
  return;
 }
 // A withheld dataset must not disable unrelated navigation or module UI.
 // The publication builder removes every unapproved dataset from the artifact,
 // so each page names the dataset and the exact missing right it needs.
 content.innerHTML=pages[state.page]();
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
  status:"data/legacy-snapshot",market:"data/legacy-snapshot",screener:"data/legacy-snapshot",
  signals:"data/legacy-snapshot",patterns:"data/legacy-snapshot",fundamentals:"data/legacy-snapshot",
  levels:"data/legacy-snapshot",probability:"data/legacy-snapshot",
  tickerMaster:"data/reference/ticker-master.json",news:"data/news-feed.json",
  backtest:"data/backtest-results.json",dataQuality:"data/reference/market-data-quality.json",
  researchExclusions:"data/reference/research-exclusion-events.json",
  technicalResearch:"data/reference/technical-research-status.json",
  auditedMetrics:"data/financial-statements",financialReconciliation:"data/financial-statements",
  earningsQuality:"data/financial-statements"
 };
 await Promise.all(Object.entries(DATA_FILES).filter(([key])=>{
  if(!datasetForKey[key]||!published.has(datasetForKey[key]))return false;
  if(key==="technicalResearch"&&!marketResearchRightsApproved())return false;
  if(["auditedMetrics","financialReconciliation","earningsQuality"].includes(key)&&!financialResearchRightsApproved())return false;
  return true;
 }).map(async([key,url])=>{
  try{const response=await fetch(url,{cache:"no-store"});if(!response.ok)throw new Error(response.status);state.data[key]=await response.json();}
  catch(error){console.warn("Published dataset failed to load:",key,error);}
 }));
 alertSnapshot();render();
}
window.addEventListener("hashchange",()=>{state.page=location.hash.slice(1)||"overview";state.query="";render();});
$("#menuButton").addEventListener("click",()=>{$("#sidebar").classList.add("open");$("#scrim").classList.add("show");});
$("#scrim").addEventListener("click",()=>{$("#sidebar").classList.remove("open");$("#scrim").classList.remove("show");});
document.querySelectorAll(".main-nav a").forEach(a=>a.addEventListener("click",()=>{$("#sidebar").classList.remove("open");$("#scrim").classList.remove("show");}));
init();