import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";

const finite = v => typeof v === "number" && Number.isFinite(v);
const round = (v,n=2) => finite(v) ? Number(v.toFixed(n)) : null;
const num = (v,i) => Array.isArray(v) ? v[i] : undefined;

export function buildMarketDataQuality(index, documents, {
  maxStaleSessions=5,
  maxGapSessions=5,
  recentBars=20,
  maxRecentCloseMovePct=20,
  maxRecentIntradayRangePct=30
}={}) {
  const names=Array.isArray(index?.tickers)?index.tickers:Object.keys(documents||{});
  const dates=Array.isArray(index?.dates)?index.dates:[];
  const lastSessionIndex=dates.length-1;
  const tickers={};
  const totals={pass:0,review:0,blocked:0,missingSeries:0,invalidBars:0,arrayLengthMismatches:0};
  for(const ticker of names){
    const doc=documents[ticker];
    if(!doc){totals.missingSeries++;tickers[ticker]={status:"blocked",technicalStatus:"blocked",tradeEligible:false,observationCount:0,reasons:["السلسلة التاريخية غير موجودة"]};totals.blocked++;continue;}
    const arrays=["i","o","h","l","c","v"];
    const lengths=arrays.map(k=>Array.isArray(doc[k])?doc[k].length:0);
    const arrayLengthMismatch=new Set(lengths).size>1;
    const n=Math.min(...lengths);
    const bars=[];
    let invalidBars=0,duplicateOrOutOfOrder=0;
    const invalidBarSamples=[];
    let previousIndex=-1;
    for(let j=0;j<n;j++){
      const idx=doc.i[j],open=doc.o[j],high=doc.h[j],low=doc.l[j],close=doc.c[j],volume=doc.v[j];
      if(!Number.isInteger(idx)||idx<0||idx>=dates.length||idx<=previousIndex){duplicateOrOutOfOrder++;continue;}
      previousIndex=idx;
      const invalidReasons=[];
      if(open!==null&&open!==undefined){if(!finite(open))invalidReasons.push("open_not_finite");else if(open<=0)invalidReasons.push("open_not_positive");}
      if(!finite(high))invalidReasons.push("high_not_finite");else if(high<=0)invalidReasons.push("high_not_positive");
      if(!finite(low))invalidReasons.push("low_not_finite");else if(low<=0)invalidReasons.push("low_not_positive");
      if(!finite(close))invalidReasons.push("close_not_finite");else if(close<=0)invalidReasons.push("close_not_positive");
      if(!finite(volume))invalidReasons.push("volume_not_finite");else if(volume<0)invalidReasons.push("volume_negative");
      if(finite(high)&&finite(low)&&high<low)invalidReasons.push("high_below_low");
      if(finite(high)&&finite(close)&&high<close)invalidReasons.push("high_below_close");
      if(finite(low)&&finite(close)&&low>close)invalidReasons.push("low_above_close");
      if(invalidReasons.length){
        invalidBars++;
        if(invalidBarSamples.length<20)invalidBarSamples.push({
          row:j,index:idx,date:dates[idx],
          values:{open:open??null,high:high??null,low:low??null,close:close??null,volume:volume??null},
          reasons:invalidReasons
        });
        continue;
      }
      bars.push({index:idx,date:dates[idx],open,high,low,close,volume});
    }
    const reasons=[];
    if(arrayLengthMismatch)reasons.push("أطوال مصفوفات OHLCV غير متطابقة؛ تم رفض السلسلة بدلًا من تجاهل الصفوف الزائدة");
    const last=bars.at(-1);
    const sessionsSinceLastTrade=last?Math.max(0,lastSessionIndex-last.index):null;
    let maxGapSessionsAll=0,maxGapSessionsRecent=0,maxCloseMoveAll=0,maxCloseMoveRecent=0,maxIntradayRangeAll=0,maxIntradayRangeRecent=0;
    const events=[];
    for(let j=1;j<bars.length;j++){
      const prev=bars[j-1],cur=bars[j];
      const gap=Math.max(0,cur.index-prev.index-1);
      const move=prev.close>0?Math.abs((cur.close/prev.close-1)*100):0;
      const range=prev.close>0?(cur.high-cur.low)/prev.close*100:0;
      maxGapSessionsAll=Math.max(maxGapSessionsAll,gap);
      maxCloseMoveAll=Math.max(maxCloseMoveAll,move);
      maxIntradayRangeAll=Math.max(maxIntradayRangeAll,range);
      const isRecent=j>=Math.max(1,bars.length-recentBars);
      if(isRecent){
        maxGapSessionsRecent=Math.max(maxGapSessionsRecent,gap);
        maxCloseMoveRecent=Math.max(maxCloseMoveRecent,move);
        maxIntradayRangeRecent=Math.max(maxIntradayRangeRecent,range);
      }
      if(gap>maxGapSessions || move>maxRecentCloseMovePct || range>maxRecentIntradayRangePct){
        events.push({date:cur.date,missingSessions:gap,closeMovePct:round(move),intradayRangePct:round(range),recent:isRecent});
      }
    }
    if(!bars.length)reasons.push("لا توجد شموع تاريخية صالحة");
    if(invalidBars)reasons.push("توجد شموع OHLCV غير صالحة");
    if(duplicateOrOutOfOrder)reasons.push("فهارس تاريخية مكررة أو غير مرتبة");
    if(sessionsSinceLastTrade===null||sessionsSinceLastTrade>maxStaleSessions)reasons.push("آخر تداول أقدم من حد الحداثة المسموح");
    if(maxGapSessionsRecent>maxGapSessions)reasons.push("فجوة حديثة تتجاوز حد الجلسات المفقودة");
    if(maxCloseMoveRecent>maxRecentCloseMovePct)reasons.push("قفزة إغلاق حديثة تتطلب مراجعة");
    if(maxIntradayRangeRecent>maxRecentIntradayRangePct)reasons.push("نطاق سعري حديث غير معتاد يتطلب مراجعة");
    const technicalStatus=reasons.length?"blocked":"pass";
    const historicalReview=[];
    if(maxGapSessionsAll>maxGapSessions)historicalReview.push("فجوات تاريخية طويلة");
    if(maxCloseMoveAll>maxRecentCloseMovePct)historicalReview.push("قفزات تاريخية قد ترتبط بإجراءات رأسمالية أو انقطاعات");
    if(maxIntradayRangeAll>maxRecentIntradayRangePct)historicalReview.push("نطاقات تاريخية شديدة");
    const status=technicalStatus==="blocked"?"blocked":historicalReview.length?"review":"pass";
    if(status==="blocked")totals.blocked++;else if(status==="review")totals.review++;else totals.pass++;
    if(invalidBars)totals.invalidBars+=invalidBars;
    if(arrayLengthMismatch)totals.arrayLengthMismatches++;
    tickers[ticker]={
      status,technicalStatus,tradeEligible:false,
      observationCount:bars.length,firstDate:bars[0]?.date||null,lastDate:last?.date||null,
      sessionsSinceLastTrade,maxGapSessionsAll,maxGapSessionsRecent,
      maxCloseMovePctAll:round(maxCloseMoveAll),maxCloseMovePctRecent:round(maxCloseMoveRecent),
      maxIntradayRangePctAll:round(maxIntradayRangeAll),maxIntradayRangePctRecent:round(maxIntradayRangeRecent),
      arrayLengthMismatch,arrayLengths:Object.fromEntries(arrays.map((key,i)=>[key,lengths[i]])),
      invalidBars,invalidBarSamples,invalidBarSamplesTruncated:invalidBars>invalidBarSamples.length,
      duplicateOrOutOfOrder,historicalReview,reasons:[...reasons,...historicalReview],
      suspiciousEvents:events.slice(-20)
    };
  }
  return {
    schemaVersion:1,status:"research_data_quality_audit_not_corporate_action_certified",
    generatedAt:new Date().toISOString(),asof:index?.asof||dates.at(-1)||null,
    source:{repository:"sayedyehia1994-collab/egx-screener-site",dataset:"chart-data-index.json + chart-data/*.json",openFieldUsedForShapeValidation:true,openFieldUsedForRangeValidation:false,openFieldSemantics:"previous_close_proxy_or_unverified_source_open_not_a_verified_session_open"},
    thresholds:{maxStaleSessions,maxGapSessions,recentBars,maxRecentCloseMovePct,maxRecentIntradayRangePct},
    global:{corporateActionBasisVerified:false,pointInTimeUniverseAvailable:false,licensedForAutomatedTradeDecision:false,
      tradeGate:"blocked_until_corporate_actions_data_rights_and_models_are_verified"},
    totals:{tickerCount:names.length,...totals},
    tickers
  };
}

async function main(){
  const args=process.argv.slice(2),value=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
  const inputDir=resolve(value("--input-dir","../egx-screener-site"));
  const out=resolve(value("--out","data/reference/market-data-quality.json"));
  const index=JSON.parse(await readFile(join(inputDir,"chart-data-index.json"),"utf8"));
  const names=Array.isArray(index.tickers)?index.tickers:Object.keys(index.tickers||{});
  const documents={};
  for(let start=0;start<names.length;start+=20){
    const batch=await Promise.all(names.slice(start,start+20).map(async ticker=>{
      try{return [ticker,JSON.parse(await readFile(join(inputDir,"chart-data",ticker+".json"),"utf8"))];}
      catch{return [ticker,null];}
    }));
    for(const [ticker,doc] of batch)documents[ticker]=doc;
  }
  const report=buildMarketDataQuality(index,documents);
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({out,asof:report.asof,totals:report.totals,global:report.global},null,2));
}
if(import.meta.url===new URL(process.argv[1],"file:").href)await main();
