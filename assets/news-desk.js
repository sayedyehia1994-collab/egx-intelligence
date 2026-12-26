/* Source-attributed news desk. Empty feed stays explicitly empty; no fabricated headlines. */
(function(root){
 "use strict";
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const safeUrl=v=>{try{const u=new URL(v);return u.protocol==="https:"?u.href:"";}catch{return "";}};
 function render(feed){
  const f=feed||{}, items=Array.isArray(f.items)?f.items:[], queue=Array.isArray(f.editorial_queue)?f.editorial_queue:[];
  const cards=items.filter(x=>x&&x.status==="verified").map(x=>{
   const link=safeUrl(x.source_url), tickers=(Array.isArray(x.tickers)?x.tickers:[]).map(t=>'<span class="tag teal">'+esc(t)+'</span>').join(" ");
   const video=safeUrl(x.video_url);
   return '<article class="news-card"><div class="news-meta"><span class="tag">'+esc(x.category||"خبر")+'</span><span>'+esc(x.published_at||"تاريخ النشر غير متاح")+'</span></div><h3>'+esc(x.title||"خبر بدون عنوان")+'</h3><p>'+esc(x.summary||"")+'</p><div class="news-tickers">'+tickers+'</div><div class="news-source">المصدر: '+esc(x.source||"غير محدد")+' · '+(link?'<a href="'+link+'" target="_blank" rel="noopener">المصدر الأصلي ↗</a>':"رابط المصدر غير متاح")+'</div>'+(video?'<video controls preload="none" src="'+video+'" class="news-video"></video>':"")+'</article>';
  });
  const queueHtml=queue.map(x=>'<div class="metric-row"><span>'+esc(x.title||"مادة قيد المراجعة")+'</span><strong>'+esc(x.status||"بانتظار التحقق")+'</strong></div>').join("");
  return '<div class="page-head"><div><div class="eyebrow">EGX INTELLIGENCE NEWSROOM</div><h1>الأخبار ونشرة البورصة المصرية</h1><p>أخبار موثقة مرتبطة بأكواد الأسهم، مع إنتاج تحريري مستقل للمنصة.</p></div><div class="head-meta">آخر تحديث: '+esc(f.updated_at||"غير متاح")+'</div></div>'+
  '<div class="grid stats-grid"><div class="card"><div class="stat-label">أخبار موثقة</div><div class="stat-value">'+cards.length+'</div><div class="stat-note">لا تشمل المواد غير المتحقق منها</div></div><div class="card"><div class="stat-label">مصادر مسجلة</div><div class="stat-value">'+(Array.isArray(f.sources)?f.sources.length:0)+'</div><div class="stat-note">مع رابط وتوقيت للمصدر</div></div><div class="card"><div class="stat-label">مواد تحريرية قيد المراجعة</div><div class="stat-value">'+queue.length+'</div><div class="stat-note">لا تُنشر قبل التحقق</div></div><div class="card"><div class="stat-label">الفيديوهات الأصلية</div><div class="stat-value">'+items.filter(x=>x.status==="verified"&&x.production_type==="egx_original"&&x.video_url).length+'</div><div class="stat-note">إنتاج EGX Intelligence</div></div></div>'+
 (cards.length?'<div class="news-grid">'+cards.join("")+'</div>':'<div class="section-card"><div class="section-head"><h2>موجز السوق اليوم</h2><span class="tag amber">لا توجد تغذية موصولة</span></div><div class="section-body"><div class="empty">لا توجد أخبار موثقة واردة في قاعدة الأخبار حتى الآن. هذا لا يعني عدم وجود أخبار في السوق؛ لم يتم ربط مصدر تلقائي بعد، ولن نعرض عناوين أو أرقامًا مختلقة.</div></div></div>')+
 '<div class="grid two-col" style="margin-top:14px"><section class="section-card"><div class="section-head"><h2>استوديو الأخبار الذكي</h2><span class="tag">تحرير وإنتاج أصلي</span></div><div class="section-body"><ol class="list-clean"><li><span>استقبال رابط/فيديو متاح</span><b>مصدر قابل للوصول</b></li><li><span>تفريغ المحتوى واستخراج الأسهم</span><b>عند توافر الوصول</b></li><li><span>التحقق من الوقائع والأرقام</span><b>إفصاح/بيانات رسمية</b></li><li><span>كتابة سيناريو مستقل</span><b>بهوية EGX</b></li><li><span>إنتاج ونشر الفيديو</span><b>بعد مراجعة الحقوق</b></li></ol><div class="note-box" style="margin-top:12px">لا نعيد رفع فيديو الغير بشعارنا. ننتج فيديو جديدًا من معلومات تم التحقق منها، ونوثق المصادر.</div></div></section>'+
 '<section class="section-card"><div class="section-head"><h2>قائمة المراجعة التحريرية</h2><small>المواد غير المنشورة</small></div><div class="section-body">'+(queueHtml||'<div class="empty">لا توجد مواد قيد المراجعة.</div>')+'</div></section></div>';
 }
 root.EGXNewsDesk={render};
})(typeof window!=="undefined"?window:globalThis);
