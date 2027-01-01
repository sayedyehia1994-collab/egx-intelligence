/* Owner-selected local OHLCV research import. No network or publication; persistence is explicit local IndexedDB only. */
(function(root){
 "use strict";
 const aliases={
  date:["date","sessiondate"],
  ticker:["ticker","symbol","code","security","instrument"],
  open:["open","o"],high:["high","h"],low:["low","l"],close:["close","c"],volume:["volume","vol","v"],
  currency:["currency","ccy"],adjustment:["adjustment","adjustmentbasis","pricebasis","basis"]
 };
 const norm=s=>String(s??"").replace(/^\uFEFF/,"").trim().toLowerCase().replace(/[ _-]/g,"");
 function splitLine(line,delimiter){
  const out=[];let value="",quoted=false,quoteClosed=false;
  for(let i=0;i<line.length;i++){
   const c=line[i];
   if(quoted){
    if(c==='"'){
     if(line[i+1]==='"'){value+='"';i++;}
     else{quoted=false;quoteClosed=true;}
    }else value+=c;
   }else if(c==='"'){
    if(value.length||quoteClosed)throw new Error("CSV contains a quote inside an unquoted field.");
    quoted=true;
   }else if(c===delimiter){
    out.push(value);value="";quoteClosed=false;
   }else{
    if(quoteClosed)throw new Error("CSV contains characters after a closing quote.");
    value+=c;
   }
  }
  if(quoted)throw new Error("CSV contains an unclosed quoted field.");
  out.push(value);return out;
 }
 function detectDelimiter(text){
  const line=text.replace(/^\uFEFF/,"").split(/\r?\n/).find(x=>x.trim())||"";
  const candidates=[",",";","\t"].map(d=>{try{return {d,n:splitLine(line,d).length};}catch{return {d,n:-1};}}).sort((a,b)=>b.n-a.n);
  if(candidates[0].n<2||candidates[0].n===candidates[1].n)throw new Error("Could not identify a clear CSV delimiter.");
  return candidates[0].d;
 }
 function parseDate(value){
  const s=String(value??"").trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s))throw new Error("Dates must use YYYY-MM-DD (no ambiguous timestamps).");
  const d=new Date(s+"T00:00:00Z");if(Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==s)throw new Error("Invalid calendar date: "+s);
  return s;
 }
 function parseNumber(value,label){
  const s=String(value??"").trim();
  if(!/^(?:\d+|\d*\.\d+)$/.test(s))throw new Error("Invalid or ambiguous numeric value in "+label+": "+s);
  const n=Number(s);if(!Number.isFinite(n))throw new Error("Non-finite numeric value in "+label);return n;
 }
 function parseCSV(text,meta={}){
  if(typeof text!=="string"||!text.trim())throw new Error("CSV file is empty.");
  if(new TextEncoder().encode(text).length>5*1024*1024)throw new Error("File exceeds the 5 MB local limit.");
  const delimiter=detectDelimiter(text),lines=text.replace(/^\uFEFF/,"").split(/\r?\n/).filter(x=>x.trim());
  const headers=splitLine(lines[0],delimiter).map(norm),index={};
  for(const key of Object.keys(aliases)){const found=headers.findIndex(h=>aliases[key].includes(h));if(found>=0)index[key]=found;}
  for(const key of ["date","open","high","low","close","volume"])if(index[key]===undefined)throw new Error("Missing required column: "+key);
  if(index.ticker===undefined&&!String(meta.ticker||"").trim())throw new Error("Enter a ticker because the file has no ticker column.");
  const bars=[],symbols=new Set(),currencies=new Set(),adjustments=new Set();
  for(let i=1;i<lines.length;i++){
   const cells=splitLine(lines[i],delimiter);if(cells.length!==headers.length)throw new Error("Column count mismatch on CSV row "+(i+1)+".");
   const get=k=>index[k]===undefined?"":cells[index[k]];
   const ticker=String(get("ticker")||meta.ticker||"").trim().toUpperCase();if(!ticker)throw new Error("Missing ticker on row "+(i+1)+".");symbols.add(ticker);
   const currencyRaw=String(get("currency")||meta.currency||"unknown").trim();const currency=currencyRaw.toLowerCase()==="unknown"?"unknown":currencyRaw.toUpperCase();currencies.add(currency);
   const adjustment=String(get("adjustment")||meta.adjustment||"unknown").trim().toLowerCase();adjustments.add(adjustment);
   const bar={date:parseDate(get("date")),open:parseNumber(get("open"),"open"),high:parseNumber(get("high"),"high"),low:parseNumber(get("low"),"low"),close:parseNumber(get("close"),"close"),volume:index.volume===undefined?null:parseNumber(get("volume"),"volume")};
   if(bar.open<=0||bar.high<=0||bar.low<=0||bar.close<=0||bar.low>bar.high||bar.low>bar.open||bar.open>bar.high||bar.low>bar.close||bar.close>bar.high)throw new Error("Invalid OHLC relationship on CSV row "+(i+1)+".");
   if(!Number.isSafeInteger(bar.volume)||bar.volume<0)throw new Error("Volume must be a non-negative safe integer on row "+(i+1)+".");
   bars.push(bar);
   if(bars.length>2000)throw new Error("File exceeds the 2,000-row local limit.");
  }
  if(symbols.size!==1)throw new Error("One ticker per file only; found "+symbols.size+".");
  if(currencies.size!==1)throw new Error("Mixed currencies are not accepted.");
  if(adjustments.size!==1)throw new Error("Mixed price-adjustment bases are not accepted.");
  if(!/^(?:unknown|[A-Z]{3})$/.test([...currencies][0]))throw new Error("Currency must be unknown or a three-letter currency code.");
  if(!["unknown","raw","adjusted"].includes([...adjustments][0]))throw new Error("Price-adjustment basis must be unknown, raw, or adjusted.");
  const validation=root.EGXTechnicalEngine.validateBars(bars);
  if(!validation.valid)throw new Error("Technical-engine validation failed: "+validation.errors.map(e=>e.message).join("; "));
  return {ticker:[...symbols][0],currency:[...currencies][0],adjustment:[...adjustments][0],bars,validation,delimiter};
 }
 async function importFile(file,meta={}){
  if(!file)throw new Error("Choose a CSV file.");
  if(file.size>5*1024*1024)throw new Error("File exceeds the 5 MB local limit.");
  const text=await file.text(),parsed=parseCSV(text,meta);
  const digest=await root.crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  const sha256=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
  const indicators=root.EGXTechnicalEngine.calculate(parsed.bars);
  return { ...parsed, filename:file.name,bytes:file.size,sha256,importedAt:new Date().toISOString(),
   provenance:{label:String(meta.sourceLabel||"").trim(),url:String(meta.sourceUrl||"").trim(),notes:String(meta.sourceNotes||"").trim()},
   indicators,coverage:{rows:parsed.bars.length,start:parsed.bars[0].date,end:parsed.bars.at(-1).date,latestClose:parsed.bars.at(-1).close} };
 }

 const DB_NAME="egx-private-ohlcv-research",DB_VERSION=1,STORE_NAME="datasets";
 function openDatabase(){
  if(!root.indexedDB)return Promise.reject(new Error("IndexedDB is not supported in this browser."));
  return new Promise((resolve,reject)=>{
   const request=root.indexedDB.open(DB_NAME,DB_VERSION);
   request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE_NAME))db.createObjectStore(STORE_NAME,{keyPath:"id"});};
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error||new Error("Could not open local database."));
   request.onblocked=()=>reject(new Error("Local database upgrade is blocked by another tab."));
  });
 }
 function transact(mode,operation){
  return openDatabase().then(db=>new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE_NAME,mode),store=tx.objectStore(STORE_NAME);let request,value,requestError=null;
   try{request=operation(store);}catch(error){try{tx.abort();}catch{}db.close();reject(error);return;}
   if(request&&"result" in request){
    request.onsuccess=()=>{value=request.result;};
    request.onerror=event=>{
     if(request.error?.name==="ConstraintError"){
      requestError=request.error;
      event.preventDefault();
      event.stopPropagation();
     }
    };
   }
   tx.oncomplete=()=>{db.close();if(requestError)reject(requestError);else resolve(value);};
   tx.onerror=()=>{const error=tx.error||requestError||new Error("Local database transaction failed.");db.close();reject(error);};
   tx.onabort=()=>{const error=tx.error||new Error("Local database transaction aborted.");db.close();reject(error);};
  }));
 }
 function validatePersistableDataset(dataset){
  if(!dataset||typeof dataset!=="object"||!/^\w[\w.-]{0,31}$/.test(String(dataset.ticker||""))||!Array.isArray(dataset.bars)||!dataset.bars.length)throw new Error("No valid dataset to save.");
  if(!/^[a-f0-9]{64}$/i.test(String(dataset.sha256||"")))throw new Error("Dataset SHA-256 digest is missing or invalid.");
  if(!/^(?:unknown|[A-Z]{3})$/.test(String(dataset.currency||"")))throw new Error("Dataset currency metadata is invalid.");
  if(!["unknown","raw","adjusted"].includes(dataset.adjustment))throw new Error("Dataset price-adjustment metadata is invalid.");
  const validation=root.EGXTechnicalEngine.validateBars(dataset.bars);
  if(!validation.valid)throw new Error("Dataset validation failed: "+validation.errors.map(e=>e.message).join("; "));
  for(let i=0;i<dataset.bars.length;i++){
   const volume=dataset.bars[i]?.volume;
   if(!Number.isSafeInteger(volume)||volume<0)throw new Error("Volume must be a non-negative safe integer on row "+(i+1)+".");
  }
  if(!dataset.coverage||dataset.coverage.rows!==dataset.bars.length||dataset.coverage.start!==dataset.bars[0].date||dataset.coverage.end!==dataset.bars.at(-1).date)throw new Error("Dataset coverage metadata does not match its bars.");
  return validation;
 }
 function saveDataset(imported){
  try{validatePersistableDataset(imported);}catch(error){return Promise.reject(error);}
  const record={id:imported.ticker+":"+imported.sha256,ticker:imported.ticker,currency:imported.currency,adjustment:imported.adjustment,
   bars:imported.bars,provenance:imported.provenance,metadata:{schemaVersion:1,importedAt:imported.importedAt,filename:imported.filename,bytes:imported.bytes,sha256:imported.sha256,rows:imported.coverage.rows,start:imported.coverage.start,end:imported.coverage.end}};
  return transact("readwrite",store=>store.add(record)).then(()=>record).catch(error=>{if(error?.name==="ConstraintError")throw new Error("هذه النسخة من الملف محفوظة بالفعل لهذا السهم؛ لم يتم استبدال أي بيانات.");throw error;});
 }
 function listDatasets(){
  return transact("readonly",store=>store.getAll()).then(records=>(records||[])
   .sort((a,b)=>String(b.metadata?.importedAt||"").localeCompare(String(a.metadata?.importedAt||"")))
   .map(record=>{
    try{
     validatePersistableDataset({...record,sha256:record.metadata?.sha256,coverage:{rows:record.metadata?.rows,start:record.metadata?.start,end:record.metadata?.end}});
     return {...record,integrity:{valid:true}};
    }catch(error){
     return {...record,integrity:{valid:false,message:error.message||"Saved dataset failed integrity validation."}};
    }
   }));
 }
 function loadDataset(id){
  return transact("readonly",store=>store.get(String(id))).then(record=>{
   if(!record)throw new Error("Saved local dataset was not found.");
   const validation=validatePersistableDataset({...record,sha256:record.metadata?.sha256,coverage:{rows:record.metadata?.rows,start:record.metadata?.start,end:record.metadata?.end}});
   return {...record,validation,indicators:root.EGXTechnicalEngine.calculate(record.bars)};
  });
 }
 function deleteDataset(id){
  if(!String(id||""))return Promise.reject(new Error("Invalid dataset id."));
  return transact("readwrite",store=>store.delete(String(id)));
 }

 function panel(){
  Promise.resolve().then(()=>root.__refreshLocalOhlcvSaved?.());
  return '<section class="section-card" id="localOhlcvImport" style="margin-top:14px"><div class="section-head"><h2>استيراد OHLCV محلي — بحث خاص</h2><span class="tag warn">تخزين محلي اختياري</span></div><div class="section-body">'+
  '<div class="note-box warn">استورد فقط ملفًا تملك حق استخدامه. الأداة لا تمنح ترخيصًا ولا تتحقق من هوية السهم أو تعديل الإجراءات الرأسمالية. لا يوجد رفع أو نشر. الحفظ الاختياري يستخدم IndexedDB داخل هذا المتصفح فقط.</div>'+
  '<div class="grid two-col" style="margin-top:12px"><label>ملف CSV<input id="ohlcvFile" type="file" accept=".csv,text/csv"></label><label>رمز السهم (إذا لم يوجد بالملف)<input id="ohlcvTicker" maxlength="32" placeholder="مثال: COMI"></label>'+
  '<label>العملة عند غيابها من الملف<select id="ohlcvCurrency"><option value="unknown">غير مؤكدة</option><option value="EGP">EGP</option></select></label><label>أساس السعر عند غيابه<select id="ohlcvAdjustment"><option value="unknown">غير معروف</option><option value="raw">خام</option><option value="adjusted">معدل</option></select></label>'+
  '<label>اسم المصدر / وصفه<input id="ohlcvSource" maxlength="160" placeholder="مصدر الملف"></label><label>رابط المصدر (اختياري)<input id="ohlcvUrl" type="url" maxlength="500" placeholder="https://..."></label></div>'+
  '<label style="display:block;margin-top:10px">ملاحظات المصدر<input id="ohlcvNotes" maxlength="500" placeholder="تاريخ الحصول على الملف أو ملاحظات التغطية"></label>'+
  '<button type="button" class="primary-button" id="runOhlcvImport" style="margin-top:12px">تحقق واحسب المؤشرات محليًا</button><div id="ohlcvResult" aria-live="polite" style="margin-top:12px"></div>'+
  '<div id="savedOhlcvDatasets" style="margin-top:14px"><b>مجموعات البيانات المحفوظة على هذا المتصفح</b><div class="stat-note">جارٍ تحميل القائمة المحلية…</div></div>'+
  '<small class="stat-note">حد أقصى 5 MB و2,000 صف. التاريخ YYYY-MM-DD، سهم واحد، ترتيب زمني تصاعدي، دون ملء فجوات أو حذف تكرارات تلقائيًا. الحذف من بيانات هذا المتصفح فقط.</small></div></section>';
 }
 function init(){
  if(root.__localOhlcvImportBound)return;root.__localOhlcvImportBound=true;let lastImported=null;
  const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const val=id=>document.getElementById(id)?.value||"";
  async function renderSaved(){
   const saved=document.getElementById("savedOhlcvDatasets");if(!saved)return;
   try{
    const records=await listDatasets();
    saved.innerHTML="<b>مجموعات البيانات المحفوظة على هذا المتصفح</b>"+(records.length?records.map(r=>{
     const m=r.metadata||{},valid=r.integrity?.valid===true;
     return '<div class="note-box'+(valid?'':' warn')+'" style="margin-top:8px"><b>'+esc(r.ticker||"رمز غير معروف")+'</b> · '+esc(m.rows??"—")+' جلسة · '+esc(m.start||"—")+' إلى '+esc(m.end||"—")+'<br><small>'+esc(m.filename||"اسم الملف غير متاح")+' · SHA-256: '+esc(String(m.sha256||"غير متاح").slice(0,16))+'…</small><br>'+
      (valid?'<button type="button" data-load-ohlcv="'+esc(r.id)+'">تحميل للتحليل</button>':'<span>محجوبة: '+esc(r.integrity?.message||"فشل فحص سلامة البيانات")+'</span>')+
      ' <button type="button" data-delete-ohlcv="'+esc(r.id)+'">حذف محلي</button></div>';
    }).join(""):'<div class="stat-note">لا توجد مجموعات محفوظة بعد.</div>');
   }catch(error){saved.innerHTML="<b>مجموعات البيانات المحلية</b><div class=\"note-box warn\">"+esc(error.message||error)+"</div>";}
  }
  root.__refreshLocalOhlcvSaved=renderSaved;
  renderSaved();
  document.addEventListener("click",async event=>{
   const target=event.target;
   if(target?.id==="saveOhlcvDataset"){
    target.disabled=true;
    try{await saveDataset(lastImported);document.getElementById("ohlcvResult").insertAdjacentHTML("beforeend",'<div class="note-box">تم الحفظ محليًا على هذا المتصفح فقط.</div>');await renderSaved();}
    catch(error){document.getElementById("ohlcvResult").insertAdjacentHTML("beforeend",'<div class="note-box warn">'+esc(error.message||error)+'</div>');}
    finally{target.disabled=false;}return;
   }
   if(target?.dataset?.loadOhlcv){
    target.disabled=true;
    try{const record=await loadDataset(target.dataset.loadOhlcv),last=record.indicators.rows.at(-1);document.getElementById("ohlcvResult").innerHTML='<div class="note-box"><b>'+esc(record.ticker)+'</b> · '+record.metadata.rows+' جلسة · آخر إغلاق: '+Number(record.bars.at(-1).close).toFixed(3)+' · SMA20: '+(last.sma["20"]??"غير متاح")+' · RSI14: '+(last.rsi??"غير متاح")+'<br>بيانات محلية محفوظة، لا يوجد رفع أو نشر.</div>';}
    catch(error){document.getElementById("ohlcvResult").textContent=error.message||String(error);}
    finally{target.disabled=false;}return;
   }
   if(target?.dataset?.deleteOhlcv){
    const id=target.dataset.deleteOhlcv;
    if(typeof root.confirm!=="function"||root.confirm("حذف مجموعة البيانات المحلية نهائيًا من هذا المتصفح؟")){
     target.disabled=true;try{await deleteDataset(id);await renderSaved();}catch(error){saved.textContent=error.message||String(error);}finally{target.disabled=false;}
    }return;
   }
   if(target?.id!=="runOhlcvImport")return;
   const result=document.getElementById("ohlcvResult"),button=target;button.disabled=true;result.textContent="جارٍ فحص الملف محليًا…";
   try{
    const imported=await importFile(document.getElementById("ohlcvFile")?.files?.[0],{ticker:val("ohlcvTicker"),currency:val("ohlcvCurrency"),adjustment:val("ohlcvAdjustment"),sourceLabel:val("ohlcvSource"),sourceUrl:val("ohlcvUrl"),sourceNotes:val("ohlcvNotes")});
    lastImported=imported;await renderSaved();const latest=imported.indicators.rows.at(-1),fmt=x=>x===null||x===undefined?"غير متاح":Number(x).toFixed(3);
    result.innerHTML='<div class="note-box"><b>'+esc(imported.ticker)+'</b> · '+imported.coverage.rows+' جلسة · '+imported.coverage.start+' إلى '+imported.coverage.end+'<br>آخر إغلاق: '+fmt(imported.coverage.latestClose)+' · SMA20: '+fmt(latest.sma["20"])+' · SMA50: '+fmt(latest.sma["50"])+' · RSI14: '+fmt(latest.rsi)+' · ATR14: '+fmt(latest.atr)+' · ADX14: '+fmt(latest.adx)+' · RVOL20: '+fmt(latest.relativeVolume)+'<br>SHA-256: <code>'+imported.sha256+'</code><br>المصدر: '+esc(imported.provenance.label||"غير محدد")+' · العملة: '+esc(imported.currency)+' · الأساس: '+esc(imported.adjustment)+'<br><b>ملاحظة:</b> لم يتم حفظ الملف بعد. اضغط حفظ محلي إذا أردت الاحتفاظ به على هذا المتصفح.</div><button type="button" id="saveOhlcvDataset" style="margin-top:8px">حفظ مجموعة البيانات محليًا</button>';
   }catch(error){lastImported=null;result.innerHTML='<div class="note-box warn">'+esc(error.message||error)+'</div>';}
   finally{button.disabled=false;}
  });
 }
 root.EGXLocalOHLCVImport={parseCSV,importFile,panel,init,saveDataset,listDatasets,loadDataset,deleteDataset};
 if(typeof document!=="undefined")init();
})(typeof window!=="undefined"?window:globalThis);
