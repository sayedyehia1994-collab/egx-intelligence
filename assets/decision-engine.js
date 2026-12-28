/* Explainable short-term setup ranking. It is NOT a return forecast. */
(function(global){
  "use strict";
  const num=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isFinite(Number(v))?Number(v):null;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const HORIZONS=[
    {id:"swing",label:"سريع",range:"1–5 جلسات"},
    {id:"short",label:"قصير",range:"1–4 أسابيع"},
    {id:"medium",label:"متوسط",range:"1–3 أشهر"},
    {id:"position",label:"ممتد",range:"3–6 أشهر"},
    {id:"long",label:"طويل",range:"أكثر من 6 أشهر"}
  ];
  function evaluate(rows,signals,levels,status,tickerMaster,forecastRegistry,dataQualityRegistry,fundamentalRegistry){
    const liquid=rows.map(r=>num(r.turnover)).filter(v=>v!==null).sort((a,b)=>a-b);
    const p60=liquid.length?liquid[Math.floor((liquid.length-1)*.60)]:null;
    const freshnessOk=Boolean(status?.freshness?.ok===true && status?.last_attempt_status==="success");
    const qualityTickers=dataQualityRegistry?.tickers||{};
    const corporateActionBasisVerified=dataQualityRegistry?.global?.corporateActionBasisVerified===true;
    const identityByTicker=new Map((tickerMaster?.instruments||[]).map(x=>[x.source_ticker,x]));
    return rows.map(r=>{
      const t=r.ticker, s=signals?.tickers?.[t]||{}, l=levels?.tickers?.[t]||{};
      let score=0, reasons=[], risks=[];
      const add=(condition,points,reason)=>{if(condition){score+=points;reasons.push(reason);}};
      const price=num(r.price), s20=num(r.sma20), s50=num(r.sma50), s200=num(r.sma200), rsi=num(r.rsi), adx=num(r.adx), relvol=num(r.relvol), turnover=num(r.turnover);
      add(price!==null&&s20!==null&&price>s20,8,"السعر أعلى متوسط 20 جلسة");
      add(price!==null&&s50!==null&&price>s50,9,"السعر أعلى متوسط 50 جلسة");
      add(price!==null&&s200!==null&&price>s200,9,"السعر أعلى متوسط 200 جلسة");
      add(s20!==null&&s50!==null&&s20>s50,8,"متوسط 20 أعلى من 50");
      add(s50!==null&&s200!==null&&s50>s200,8,"متوسط 50 أعلى من 200");
      add(rsi!==null&&rsi>=50&&rsi<=68,8,"زخم RSI إيجابي دون تشبع مرتفع");
      if(rsi!==null&&rsi>75)risks.push("RSI مرتفع؛ احتمال مطاردة سعر ممتد");
      if(rsi!==null&&rsi<40)risks.push("زخم ضعيف");
      add(adx!==null&&adx>=20,7,"قوة اتجاه ADX مناسبة");
      add(relvol!==null&&relvol>=1.2,8,"حجم تداول أعلى من متوسطه");
      add(turnover!==null&&p60!==null&&turnover>=p60,8,"سيولة ضمن أعلى 40% من الكون المرصود");
      add(s.ik?.s==="up"&&s.ik?.pos==="above",9,"اتجاه إيشيموكو صاعد والسعر أعلى السحابة");
      add(num(s.st?.d)===1,5,"اتجاه Supertrend إيجابي");
      add(num(s.va)===1,5,"اختراق منطقة قيمة مسجل في المصدر");
      const support=num(l.sup?.[0]?.p), resistance=num(l.res?.[0]?.p);
      const supportGap=price!==null&&support!==null&&support>0?(price-support)/price*100:null;
      const room=price!==null&&resistance!==null&&resistance>price?(resistance-price)/price*100:null;
      const downside=price!==null&&support!==null&&support>0&&support<price?(price-support)/price*100:null;
      const rewardRiskRatio=room!==null&&downside!==null&&downside>0?room/downside:null;
      add(supportGap!==null&&supportGap>=0&&supportGap<=3,8,"السعر قريب نسبيًا من أقرب دعم");
      if(supportGap!==null&&supportGap<0)risks.push("السعر أسفل أقرب دعم مسجل");
      add(room!==null&&room>=3,8,"مساحة فنية إلى المقاومة لا تقل عن 3%");
      if(room!==null&&room<2)risks.push("المقاومة القريبة تحد من المساحة الصاعدة");
      score=clamp(score,0,100);
      const missing=[price,s20,s50,s200,rsi,adx,relvol,turnover].filter(v=>v===null).length;
      const evidence=clamp(Math.round((1-missing/8)*100),0,100);
      const identity=identityByTicker.get(t);
      const dataQuality=qualityTickers[t]||null;
      const dataQualityTechnicalStatus=dataQuality?.technicalStatus||"unavailable";
      const dataQualityReasons=Array.isArray(dataQuality?.reasons)?dataQuality.reasons:[];
      const dataQualityEligible=Boolean(dataQualityTechnicalStatus==="pass"&&corporateActionBasisVerified);
      const identityVerified=Boolean(identity?.identity_status==="verified" && identity?.canonical_instrument_id);
      const forecasts=forecastRegistry?.[t]||{};
      const horizonForecasts=HORIZONS.map(h=>{
        const f=forecasts[h.id]||{};
        const calibrated=Boolean(f.status==="validated"&&num(f.grossExpectancyPct)!==null&&f.grossExpectancyPct>0&&num(f.stopFirstProbabilityPct)!==null&&num(f.probabilityPositiveReturnPct)!==null);
        return {id:h.id,label:h.label,range:h.range,status:calibrated?"validated":"not_calibrated",probabilityPositiveReturnPct:calibrated?num(f.probabilityPositiveReturnPct):null,grossExpectancyPct:calibrated?num(f.grossExpectancyPct):null,stopFirstProbabilityPct:calibrated?num(f.stopFirstProbabilityPct):null};
      });
      const forecastGate=horizonForecasts.some(h=>h.status==="validated");
      // A technical setup and a return forecast are insufficient without point-in-time,
      // source-backed fundamental evidence. This gate consumes an explicit upstream
      // assessment; it deliberately does not invent a financial-health score here.
      const fundamental=fundamentalRegistry?.[t]||null;
      const decisionDate=String(status?.session||"");
      const publicationDate=String(fundamental?.publicationDate||"");
      const periodEnd=String(fundamental?.periodEnd||"");
      const validIsoDate=value=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const parsed=new Date(value+"T00:00:00Z");return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;};
      const fundamentalGate=Boolean(
        fundamental?.status==="validated" &&
        fundamental?.qualityStatus==="pass" &&
        fundamental?.sourceBacked===true &&
        fundamental?.canonicalInstrumentId===identity?.canonical_instrument_id &&
        validIsoDate(decisionDate) &&
        validIsoDate(publicationDate) &&
        validIsoDate(periodEnd) &&
        periodEnd<=publicationDate &&
        publicationDate<=decisionDate &&
        ["consolidated","standalone"].includes(fundamental?.reportingBasis) &&
        ["annual","quarterly","half_year","nine_month"].includes(fundamental?.periodKind) &&
        ["audited","reviewed"].includes(fundamental?.auditStatus) &&
        /^[A-Z]{3}$/.test(String(fundamental?.currency||"")) &&
        Number.isInteger(fundamental?.metricCount) &&
        fundamental.metricCount>0 &&
        Array.isArray(fundamental?.statementTypes) &&
        ["income_statement","balance_sheet","cash_flow"].every(type=>fundamental.statementTypes.includes(type)) &&
        Array.isArray(fundamental?.sourceUrls) &&
        fundamental.sourceUrls.length>0 &&
        fundamental.sourceUrls.every(url=>typeof url==="string"&&url.startsWith("https://")) &&
        Array.isArray(fundamental?.blockingFlags) &&
        fundamental.blockingFlags.length===0
      );
      const tradeEligibilityReasons=[];
      if(!dataQuality)tradeEligibilityReasons.push("تدقيق جودة السجل التاريخي غير متاح لهذا السهم");
      else if(dataQualityTechnicalStatus!=="pass")tradeEligibilityReasons.push(dataQualityTechnicalStatus==="blocked"?"بوابة جودة البيانات أوقفت السهم بسبب مشكلة في السلسلة التاريخية":"السلسلة التاريخية تحتاج مراجعة قبل اعتمادها");
      if(dataQualityReasons.length)dataQualityReasons.slice(0,3).forEach(reason=>tradeEligibilityReasons.push("جودة البيانات: "+reason));
      if(!corporateActionBasisVerified)tradeEligibilityReasons.push("أساس تعديل الأسعار والإجراءات الرأسمالية غير معتمد بعد");
      if(!freshnessOk)tradeEligibilityReasons.push("البيانات غير مؤكدة الحداثة");
      if(!identityVerified)tradeEligibilityReasons.push("هوية السهم غير معتمدة");
      if(!fundamental)tradeEligibilityReasons.push("لا يوجد تقييم أساسي موثق لهذا السهم");
      else if(!fundamentalGate)tradeEligibilityReasons.push("بوابة التحليل الأساسي لم تجتز التحقق من المصدر والتوقيت وجودة القوائم وقابلية المقارنة");
      if(evidence<75)tradeEligibilityReasons.push("تغطية الأدلة أقل من 75%");
      if(score<70)tradeEligibilityReasons.push("قوة الإعداد الفني أقل من الحد الأدنى");
      if(risks.length)tradeEligibilityReasons.push("توجد مخاطر فنية مسجلة");
      if(!forecastGate)tradeEligibilityReasons.push("لا يوجد نموذج أفق زمني معاير يثبت أفضلية عائد سعري إجمالي موجب");
      const tradable=Boolean(freshnessOk&&identityVerified&&fundamentalGate&&dataQualityEligible&&evidence>=75&&score>=70&&risks.length===0&&forecastGate);
      const grade=score>=75?"قوي فنيًا":score>=60?"تحت المراقبة":"ضعيف/غير مكتمل";
      return {ticker:t,name:r.name_ar||r.name||t,price,score,evidence,grade,tradable,reasons,risks,tradeEligibilityReasons,turnover,relvol,rsi,adx,support,resistance,supportGapPct:supportGap,roomToResistancePct:room,downsideToSupportPct:downside,rewardRiskRatio,target2:price!==null?price*1.02:null,target3:price!==null?price*1.03:null,dataQualityStatus:dataQuality?.status||"unavailable",dataQualityTechnicalStatus,dataQualityReasons,dataQualityEligible,corporateActionBasisVerified,horizonForecasts,modelHorizonStatus:forecastGate?"validated_for_at_least_one_horizon":"not_calibrated",fundamentalGate,fundamentalStatus:fundamental?.status||"unavailable",fundamentalQualityStatus:fundamental?.qualityStatus||"unavailable",fundamentalBlockingFlags:Array.isArray(fundamental?.blockingFlags)?fundamental.blockingFlags:[],fundamentalMetricCount:Number.isInteger(fundamental?.metricCount)?fundamental.metricCount:0,fundamentalPublicationDate:fundamental?.publicationDate||null,fundamentalPeriodEnd:fundamental?.periodEnd||null,fundamentalReportingBasis:fundamental?.reportingBasis||null,forecastConfidencePct:null,identityVerified,asof:l.asof||status?.session||null};
    }).sort((a,b)=>b.score-a.score||((b.turnover||0)-(a.turnover||0)));
  }
  global.EGXDecisionEngine={evaluate};
})(window);
