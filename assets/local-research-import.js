(function(root){
  "use strict";
  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const MAX_ROWS = 2000;
  const HEADER_ALIASES = {
    date: ["date", "sessiondate", "timestamp", "datetime", "time", "ts", "tsms"],
    open: ["open", "o"],
    high: ["high", "h"],
    low: ["low", "l"],
    close: ["close", "c", "last"],
    volume: ["volume", "vol", "v", "shares"],
    symbol: ["symbol", "ticker", "code", "reuterscode"],
    currency: ["currency", "ccy"],
    adjustment: ["adjustment", "adjustmentbasis", "pricebasis", "basis"]
  };

  function normalizeHeader(value){
    return String(value ?? "").replace(/^\uFEFF/, "").trim().toLowerCase().replace(/[\s._-]+/g, "");
  }
  function csvRows(text){
    if(typeof text !== "string") throw new TypeError("CSV content must be text");
    const input=text.replace(/^\uFEFF/,"");
    const rows=[];let row=[],field="",quoted=false;
    for(let i=0;i<input.length;i++){
      const ch=input[i];
      if(quoted){
        if(ch==='"'&&input[i+1]==='"'){field+='"';i++;}
        else if(ch==='"')quoted=false;
        else field+=ch;
      }else if(ch==='"'){
        if(field.length!==0)throw new Error("unexpected quote inside an unquoted CSV field");
        quoted=true;
      }else if(ch===","){
        row.push(field);field="";
      }else if(ch==="\n"||ch==="\r"){
        if(ch==="\r"&&input[i+1]==="\n")i++;
        row.push(field);field="";
        if(row.some(cell=>String(cell).trim()!==""))rows.push(row);
        row=[];
      }else field+=ch;
    }
    if(quoted)throw new Error("CSV ends inside a quoted field");
    if(field.length||row.length){row.push(field);if(row.some(cell=>String(cell).trim()!==""))rows.push(row);}
    return rows;
  }
  function parseDate(value){
    const raw=String(value??"").trim();
    if(/^\d{4}-\d{2}-\d{2}$/.test(raw)){
      const date=new Date(raw+"T00:00:00Z");
      return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===raw?raw:null;
    }
    if(/^\d{13}$/.test(raw)||/^\d{10}$/.test(raw)){
      const n=Number(raw)*(raw.length===10?1000:1);
      if(!Number.isSafeInteger(n)||n<=0)return null;
      return new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(n));
    }
    if(!/(Z|[+-]\d{2}:?\d{2})$/i.test(raw))return null;
    const n=Date.parse(raw);
    if(!Number.isFinite(n))return null;
    return new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(n));
  }
  function parseNumber(value,label,optional=false){
    const raw=String(value??"").trim();
    if(!raw&&optional)return null;
    if(!raw)throw new Error(label+" is missing");
    const parsed=Number(raw.replace(/,/g,""));
    if(!Number.isFinite(parsed))throw new Error(label+" is not a finite number");
    return parsed;
  }
  function resolveColumns(headers){
    const normalized=headers.map(normalizeHeader),found={};
    for(const [key,aliases] of Object.entries(HEADER_ALIASES)){
      const matches=normalized.map((value,index)=>aliases.includes(value)?index:-1).filter(index=>index>=0);
      if(matches.length>1)throw new Error("CSV contains duplicate columns for "+key);
      if(matches.length===1)found[key]=matches[0];
    }
    for(const key of ["date","open","high","low","close"]){
      if(found[key]===undefined)throw new Error("required CSV column missing: "+key);
    }
    return found;
  }

  function parseLocalOhlcvCsv(text,{ticker="",currency="EGP",adjustmentBasis="unknown"}={}){
    const rows=csvRows(text);
    if(rows.length<2)throw new Error("CSV must contain a header and at least one data row");
    if(rows.length-1>MAX_ROWS)throw new RangeError("CSV exceeds the 2,000-row local research limit");
    const columns=resolveColumns(rows[0]);
    const selectedTicker=String(ticker||"").trim().toUpperCase();
    const bars=[],symbols=new Set(),currencies=new Set(),adjustments=new Set();
    const warnings=[];
    for(let i=1;i<rows.length;i++){
      const row=rows[i];
      if(row.length>rows[0].length)throw new Error("CSV row "+(i+1)+" contains more columns than the header");
      const get=key=>columns[key]===undefined?"":String(row[columns[key]]??"").trim();
      const date=parseDate(get("date"));
      if(!date)throw new Error("invalid session date at CSV row "+(i+1));
      const open=parseNumber(get("open"),"open at row "+(i+1));
      const high=parseNumber(get("high"),"high at row "+(i+1));
      const low=parseNumber(get("low"),"low at row "+(i+1));
      const close=parseNumber(get("close"),"close at row "+(i+1));
      const volume=parseNumber(get("volume"),"volume at row "+(i+1),true);
      if(volume!==null&&(!Number.isSafeInteger(volume)||volume<0))throw new Error("volume must be a non-negative whole number at row "+(i+1));
      if([open,high,low,close].some(v=>v<=0)||high<Math.max(open,close,low)||low>Math.min(open,close,high)){
        throw new Error("invalid OHLC relationship at CSV row "+(i+1));
      }
      const symbol=get("symbol").toUpperCase();
      if(symbol)symbols.add(symbol);
      const rowCurrency=get("currency").toUpperCase();
      if(rowCurrency)currencies.add(rowCurrency);
      const rawAdjustment=get("adjustment").toLowerCase();
      const rowAdjustment=["raw","unadjusted"].includes(rawAdjustment)?"raw":rawAdjustment;
      if(rowAdjustment)adjustments.add(rowAdjustment);
      bars.push({date,open,high,low,close,volume});
    }
    if(symbols.size>1)throw new Error("CSV contains more than one symbol; import one instrument at a time");
    if(currencies.size>1)throw new Error("CSV mixes currencies");
    if(adjustments.size>1)throw new Error("CSV mixes adjustment bases");
    const fileSymbol=[...symbols][0]||null;
    if(fileSymbol&&selectedTicker&&fileSymbol!==selectedTicker)throw new Error("selected ticker does not match the CSV symbol column");
    const resolvedTicker=fileSymbol||selectedTicker;
    if(!resolvedTicker)throw new Error("enter the ticker label when the CSV has no symbol column");
    if(bars.some((bar,index)=>index>0&&bar.date<=bars[index-1].date)){
      throw new Error("CSV sessions must be unique and strictly chronological; no sorting or deduplication is applied");
    }
    const fileCurrency=[...currencies][0]||null;
    const resolvedCurrency=fileCurrency||String(currency||"unknown").trim().toUpperCase();
    if(fileCurrency&&fileCurrency!=="EGP")throw new Error("local EGX analysis accepts EGP data only");
    if(!["EGP","UNKNOWN"].includes(resolvedCurrency))throw new Error("selected currency must be EGP or unknown");
    const fileAdjustment=[...adjustments][0]||null;
    const resolvedAdjustment=fileAdjustment||String(adjustmentBasis||"unknown").trim().toLowerCase();
    if(!fileAdjustment&&resolvedAdjustment==="unknown")warnings.push("Adjustment basis is unknown; no price adjustment is applied.");
    if(!fileCurrency)warnings.push("Currency is assumed from the selected value and is not verified by the source file.");
    if(bars.some(bar=>bar.volume===null))warnings.push("Some rows have no volume; relative-volume values may be unavailable.");
    return {ticker:resolvedTicker,currency:resolvedCurrency,adjustmentBasis:resolvedAdjustment,bars,rowCount:bars.length,warnings};
  }

  function analyzeLocalOhlcvCsv(text,options,engine){
    if(!engine||typeof engine.calculate!=="function"||typeof engine.validateBars!=="function")throw new TypeError("EGXTechnicalEngine is unavailable");
    const parsed=parseLocalOhlcvCsv(text,options);
    const validation=engine.validateBars(parsed.bars);
    if(!validation.valid)throw new Error("technical engine rejected the imported OHLCV rows");
    const calculated=engine.calculate(parsed.bars,{smaPeriods:[20,50,200],rsiPeriod:14,atrPeriod:14,adxPeriod:14,relativeVolumePeriod:20});
    return {...parsed,validation,calculated,mode:"browser_memory_only",networkRequests:0,persisted:false};
  }

  const esc=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const fmt=value=>value===null||value===undefined||!Number.isFinite(Number(value))?"—":Number(value).toLocaleString("en-US",{maximumFractionDigits:3});
  function renderPanel(){
    return '<section class="section-card local-research-import" style="margin-top:16px">'+
      '<div class="section-head"><h2>تحليل ملف أسعار محلي — خاص بجهازك</h2><small>لا رفع ولا تخزين</small></div>'+
      '<div class="section-body">'+
      '<div class="note-box">اختَر ملف CSV تملكه أو لديك حق استخدامه. تتم القراءة والحساب داخل المتصفح فقط؛ لا يُرسل الملف إلى الخادم ولا يُحفظ في المنصة. أغلق الصفحة لمسح بيانات الجلسة.</div>'+
      '<div class="grid two-col" style="margin:12px 0">'+
      '<label style="display:grid;gap:6px;color:var(--muted);font-size:11px">رمز السهم عند غياب عمود الرمز<input class="field" id="localResearchTicker" type="text" maxlength="32" placeholder="مثال: COMI.CA" autocomplete="off"></label>'+
      '<label style="display:grid;gap:6px;color:var(--muted);font-size:11px">العملة إذا لم يحددها الملف<select class="field" id="localResearchCurrency"><option value="EGP" selected>EGP — جنيه مصري</option><option value="unknown">غير محددة</option></select></label>'+
      '<label style="display:grid;gap:6px;color:var(--muted);font-size:11px">أساس الأسعار إذا لم يحدده الملف<select class="field" id="localResearchAdjustment"><option value="unknown" selected>غير معروف</option><option value="raw">خام / غير معدل</option><option value="adjusted">معدل</option></select></label>'+
      '<label style="display:grid;gap:6px;color:var(--muted);font-size:11px">ملف OHLCV<input class="field" id="localResearchFile" type="file" accept=".csv,text/csv"></label>'+
      '</div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="field" style="cursor:pointer;background:#17354a;border-color:#286b63;color:#bff7eb" id="localResearchClear" type="button">مسح التحليل المحلي</button><span id="localResearchStatus" class="stat-note" aria-live="polite">لم يتم تحميل ملف.</span></div>'+
      '<div id="localResearchOutput" style="margin-top:14px"><div class="empty">ارفع ملفًا محليًا لعرض المؤشرات الفنية.</div></div>'+
      '</div></section>';
  }
  function renderResult(result){
    const latest=result.calculated.rows[result.calculated.rows.length-1]||{};
    const metrics=[
      ["آخر إغلاق",fmt(result.bars[result.bars.length-1].close),result.bars[result.bars.length-1].date],
      ["SMA 20",fmt(latest.sma?.["20"]),result.bars.length<20?"الشموع غير كافية":"متوسط 20 جلسة"],
      ["SMA 50",fmt(latest.sma?.["50"]),result.bars.length<50?"الشموع غير كافية":"متوسط 50 جلسة"],
      ["RSI 14",fmt(latest.rsi),"زخم — ليس إشارة شراء/بيع"],
      ["ATR 14",fmt(latest.atr),"متوسط المدى الحقيقي"],
      ["ADX 14",fmt(latest.adx),"قوة الاتجاه دون تحديد اتجاهه"],
      ["Relative Volume 20",fmt(latest.relativeVolume),"مقارنة بمتوسط الجلسات السابقة"]
    ];
    const rows=result.calculated.rows.slice(-20).reverse().map(row=>'<tr><td>'+esc(row.date)+'</td><td>'+fmt(result.bars.find(b=>b.date===row.date)?.close)+'</td><td>'+fmt(row.sma?.["20"])+'</td><td>'+fmt(row.rsi)+'</td><td>'+fmt(row.atr)+'</td><td>'+fmt(row.adx)+'</td><td>'+fmt(row.relativeVolume)+'</td></tr>').join("");
    const warnings=result.warnings.concat(result.validation.warnings.map(w=>w.message));
    return '<div class="grid stats-grid">'+metrics.map(([label,value,note])=>'<div class="card"><div class="stat-label">'+esc(label)+'</div><div class="stat-value">'+esc(value)+'</div><div class="stat-note">'+esc(note)+'</div></div>').join("")+'</div>'+
      '<div class="metric-list" style="margin:12px 0"><div class="metric-row"><span>السهم / العملة</span><b>'+esc(result.ticker)+' · '+esc(result.currency)+'</b></div><div class="metric-row"><span>الفترة</span><b>'+esc(result.validation.start)+' → '+esc(result.validation.end)+'</b></div><div class="metric-row"><span>عدد الشموع</span><b>'+fmt(result.rowCount)+'</b></div><div class="metric-row"><span>أساس الأسعار</span><b>'+esc(result.adjustmentBasis)+'</b></div></div>'+
      (warnings.length?'<div class="note-box warn"><b>تنبيهات</b><ul class="list-clean">'+warnings.map(w=>'<li>'+esc(w)+'</li>').join("")+'</ul></div>':'')+
      '<div class="table-wrap"><table><thead><tr><th>التاريخ</th><th>الإغلاق</th><th>SMA20</th><th>RSI14</th><th>ATR14</th><th>ADX14</th><th>RVOL20</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
      '<div class="note-box" style="margin-top:10px">تحليل وصفي محلي فقط. لا يتحقق من حقوق المصدر أو هوية السهم أو اكتمال جلسات السوق أو أساس التعديل. لا تُستخدم النتيجة كإشارة تداول معتمدة.</div>';
  }

  function bind(container,engine){
    const file=container.querySelector("#localResearchFile");
    const ticker=container.querySelector("#localResearchTicker");
    const currency=container.querySelector("#localResearchCurrency");
    const adjustment=container.querySelector("#localResearchAdjustment");
    const status=container.querySelector("#localResearchStatus");
    const output=container.querySelector("#localResearchOutput");
    const clear=container.querySelector("#localResearchClear");
    if(!file||!ticker||!currency||!adjustment||!status||!output||!clear)return;
    const reset=()=>{file.value="";output.innerHTML='<div class="empty">ارفع ملفًا محليًا لعرض المؤشرات الفنية.</div>';status.textContent="تم مسح التحليل المحلي من الذاكرة.";};
    clear.addEventListener("click",reset);
    file.addEventListener("change",async()=>{
      const selected=file.files?.[0];
      if(!selected)return;
      if(selected.size>MAX_FILE_BYTES){status.textContent="حجم الملف أكبر من 5 ميجابايت.";output.innerHTML="";return;}
      status.textContent="جارٍ فحص الملف داخل المتصفح…";
      output.innerHTML="";
      try{
        const text=await selected.text();
        const result=analyzeLocalOhlcvCsv(text,{ticker:ticker.value,currency:currency.value,adjustmentBasis:adjustment.value},engine);
        output.innerHTML=renderResult(result);
        status.textContent="تم التحليل محليًا: "+result.rowCount+" شمعة. لم يتم إرسال أي طلب شبكة.";
      }catch(error){
        status.textContent="تعذر التحليل: "+error.message;
        output.innerHTML='<div class="note-box warn">'+esc(error.message)+'</div>';
      }
    });
  }

  root.EGXLocalResearch={parseLocalOhlcvCsv,analyzeLocalOhlcvCsv,renderPanel,bind,limits:{maxFileBytes:MAX_FILE_BYTES,maxRows:MAX_ROWS}};
})(typeof window!=="undefined"?window:globalThis);
