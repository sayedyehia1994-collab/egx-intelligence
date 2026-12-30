/* Read-only coverage map: never implies a live feed or grants source rights. */
(function(root){
 "use strict";
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const status={
  partial_snapshot_only:["جزئي — لقطة فقط","warn"],partial_samples_only:["جزئي — عينات","warn"],
  engine_ready_data_blocked:["المحرك موجود — البيانات حاجزة","warn"],curated_partial_manual:["جزئي — مراجعة يدوية","warn"],
  research_only_blocked_adjustments:["بحث فقط — التعديل محجوب","negative"],reference_only:["مرجع فقط — لا توجد تغذية أسعار","warn"],
  not_integrated:["غير مربوط","negative"],not_connected_empty_feed:["غير متصل — الخلاصة فارغة","negative"],
  partial_engine_data_blocked:["محرك جزئي — البيانات ناقصة","warn"]
 };
 const sourceLabels={egx:"EGX",cbe_t_bills:"CBE",ecsd:"ECSD",fra:"FRA",issuers:"الشركات",mcdr:"MCDR"};
 function render(data){
  const d=data||{},items=Array.isArray(d.capabilities)?d.capabilities:[],sources=Array.isArray(d.sources)?d.sources:[];
  const counts={};items.forEach(x=>counts[x.status]=(counts[x.status]||0)+1);
  const cards=items.map(x=>{
   const st=status[x.status]||["غير محدد","warn"];
   const links=(x.modules||[]).map(m=>'<a class="tag" href="#'+encodeURIComponent(m)+'">'+esc(m)+'</a>').join(" ");
   const src=(x.sources||[]).map(id=>{const s=sources.find(z=>z.id===id);return s?'<a href="'+esc(s.url||"#")+'" target="_blank" rel="noopener">'+esc(sourceLabels[id]||s.name)+'</a>':esc(id);}).join(" · ");
   return '<article class="section-card coverage-card"><div class="section-head"><h2>'+esc(x.name)+'</h2><span class="tag '+st[1]+'">'+st[0]+'</span></div><div class="section-body"><p>'+esc(x.detail)+'</p><div class="coverage-label">النواقص المطلوب إغلاقها</div><ul class="list-clean">'+(x.gaps||[]).map(g=>'<li>'+esc(g)+'</li>').join("")+'</ul><div class="coverage-foot"><span>أقسام المنصة: '+links+'</span><small>المراجع: '+src+'</small></div></div></article>';
  }).join("");
  const sourceCards=sources.map(s=>'<div class="metric-row"><span><b>'+esc(s.name)+'</b><small> · '+esc(s.role)+'</small></span><span class="tag warn">مراجعة يدوية فقط — لا إذن آلي مثبت</span></div>').join("");
  return '<div class="page-head"><div><div class="eyebrow">FULL MARKET COVERAGE</div><h1>مركز التغطية الشاملة</h1><p>خريطة تربط كل فئة سوقية بالمحركات الموجودة ومصادرها والفجوات الفعلية. هذا ليس ادعاءً بوجود تغذية مباشرة.</p></div><div class="head-meta">مراجعة '+esc(d.asOf||"غير محدد")+'</div></div>'+
   '<div class="note-box warn">'+esc(d.notice||"حالة التغطية لا تثبت حداثة البيانات أو حقوق استخدامها.")+'</div>'+
   '<div class="grid stats-grid"><div class="card"><div class="stat-label">مجالات التغطية</div><div class="stat-value">'+items.length+'</div><div class="stat-note">أسهم وأدوات دين وإفصاحات وغيرها</div></div><div class="card"><div class="stat-label">تغطية جزئية أو عينات</div><div class="stat-value">'+((counts.partial_snapshot_only||0)+(counts.partial_samples_only||0)+(counts.curated_partial_manual||0))+'</div><div class="stat-note">لا تعني اكتمال السوق</div></div><div class="card"><div class="stat-label">مرجع فقط أو غير مربوط</div><div class="stat-value">'+((counts.reference_only||0)+(counts.not_integrated||0)+(counts.not_connected_empty_feed||0))+'</div><div class="stat-note">لا توجد تغذية تحليلية كاملة</div></div><div class="card"><div class="stat-label">مصادر رسمية مرجعية</div><div class="stat-value">'+sources.length+'</div><div class="stat-note">وصول يدوي؛ صلاحيات الأتمتة غير مثبتة</div></div></div>'+
   '<div class="grid two-col coverage-grid">'+cards+'</div>'+
   '<section class="section-card" style="margin-top:14px"><div class="section-head"><h2>المصادر الرسمية المرجعية</h2><small>روابط للمراجعة، وليست موصلات API</small></div><div class="section-body">'+sourceCards+'</div></section>'+
   '<section class="section-card" style="margin-top:14px"><div class="section-head"><h2>عائلات الأدوات المالية وعقود بياناتها</h2><small>لا نخلط مقاييس السهم بأدوات الدين</small></div><div class="section-body"><div class="grid two-col">'+(d.instrumentFamilies||[]).map(x=>'<div class="metric-row"><span><b>'+esc(x.name)+'</b><small> · '+esc(x.id)+'</small><small>الحقول الأساسية: '+esc((x.requiredIdentity||[]).join("، "))+'</small></span><span class="tag">'+esc(x.cashFlowModel)+'</span></div>').join("")+'</div></div></section>'+
   '<section class="section-card" style="margin-top:14px"><div class="section-head"><h2>قاموس أحداث التوزيع والاستحقاق</h2><small>تواريخ مستقلة لكل حدث</small></div><div class="section-body">'+(d.eventTaxonomy||[]).map(x=>'<div class="metric-row"><span><b>'+esc(x.name)+'</b><small> · '+esc(x.id)+'</small></span><small>'+esc((x.dates||[]).join(" ← "))+'</small></div>').join("")+'</div></section>'+
   '<section class="section-card" style="margin-top:14px"><div class="section-head"><h2>قواعد الربط المحاسبي والسوقي</h2></div><div class="section-body"><ul class="list-clean">'+(d.rules||[]).map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul></div></section>';
 }
 root.EGXCoverageCenter={render};
})(window);
