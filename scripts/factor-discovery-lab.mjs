import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { normalizeSeries } from "./run-historical-backtest.mjs";

const mean = a => a.length ? a.reduce((s,x)=>s+x,0)/a.length : null;
const quantile = (a,q) => { if(!a.length)return null; const s=[...a].sort((x,y)=>x-y); const p=(s.length-1)*q,lo=Math.floor(p),hi=Math.ceil(p); return s[lo]+(s[hi]-s[lo])*(p-lo); };
const sma=(b,i,n)=>i+1<n?null:mean(b.slice(i-n+1,i+1).map(x=>x.close));
const rsi=(b,i,n=14)=>{ if(i<n)return null; let up=0,dn=0; for(let k=i-n+1;k<=i;k++){const d=b[k].close-b[k-1].close;if(d>0)up+=d;else dn-=d;} return dn===0?100:100/(1+dn/up); };
const finite=Number.isFinite;

export function measureLookbackWindow(bars,endIndex,lookbackBars,windowBars=lookbackBars+1){
 const window=bars.slice(endIndex-windowBars+1,endIndex+1);
 let maxInterbarGapDays=0;
 for(let i=1;i<window.length;i++)maxInterbarGapDays=Math.max(maxInterbarGapDays,(Date.parse(window[i].date)-Date.parse(window[i-1].date))/86400000);
 return {lookbackBars,windowBars,calendarSpanDays:(Date.parse(window.at(-1).date)-Date.parse(window[0].date))/86400000,maxInterbarGapDays};
}
function summarizeLookbackQuality(rows){
 const summarize=key=>{
  const values=rows.map(row=>row.lookbackQuality[key]),spans=values.map(x=>x.calendarSpanDays),gaps=values.map(x=>x.maxInterbarGapDays);
  const distribution=a=>a.length?({p50:Number(quantile(a,.5).toFixed(2)),p90:Number(quantile(a,.9).toFixed(2)),p95:Number(quantile(a,.95).toFixed(2)),p99:Number(quantile(a,.99).toFixed(2)),max:Number(a.reduce((maximum,value)=>Math.max(maximum,value),-Infinity).toFixed(2))}):({p50:null,p90:null,p95:null,p99:null,max:null});
  return {lookbackBars:values[0]?.lookbackBars??null,calendarSpanDays:distribution(spans),maxInterbarGapDays:distribution(gaps),
   observationsWithSpanOver35Days:spans.filter(x=>x>35).length,observationsWithSpanOver45Days:spans.filter(x=>x>45).length,
   observationsWithSpanOver60Days:spans.filter(x=>x>60).length,observationsWithInterbarGapOver5Days:gaps.filter(x=>x>5).length,
   observationsWithInterbarGapOver10Days:gaps.filter(x=>x>10).length,observationsWithInterbarGapOver20Days:gaps.filter(x=>x>20).length};
 };
 return {observations:rows.length,policy:"diagnostic_only_no_observations_excluded",core20BarWindow:summarize("core20BarWindow"),sma200BarWindow:summarize("sma200BarWindow")};
}
const avg=(b,i,n,key)=>mean(b.slice(i-n+1,i+1).map(x=>x[key]));
const stdev=(a)=>{if(a.length<2)return null;const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2)));};

export function buildObservations(index,docs,{horizon=5,minIndex=200}={}){
 const rows=[]; const names=Array.isArray(index?.tickers)?index.tickers:Object.values(index?.tickers||{});
 let loaded=0,invalid=0,tooShort=0;
 for(const ticker of names){const doc=docs[ticker];if(!doc)continue;loaded++;
  const bars=normalizeSeries(index,doc).bars;if(bars.length<minIndex+horizon+1){tooShort++;continue;}
  for(let i=minIndex;i+horizon+1<bars.length;i++){
   const c=bars[i].close,ma20=sma(bars,i,20),ma50=sma(bars,i,50),ma200=sma(bars,i,200);
   const r=rsi(bars,i),vol20=avg(bars,i,20,"volume"),vol5=avg(bars,i,5,"volume");
   const ranges=bars.slice(i-19,i+1).map(x=>x.high-x.low);
   const returns=bars.slice(i-19,i+1).map((x,j)=>j?x.close/bars[i-20+j].close-1:0).slice(1);
   const atrPct=mean(ranges)/c*100,volatility20=stdev(returns)*Math.sqrt(20)*100;
   const range=bars[i].high-bars[i].low;
   const entry=bars[i+1].close,exit=bars[i+1+horizon].close;
   if(!(entry>0&&exit>0&&finite(entry)&&finite(exit))) {invalid++;continue;}
   const features={
    momentum5:(c/bars[i-5].close-1)*100,
    momentum20:(c/bars[i-20].close-1)*100,
    distanceSma20:(c/ma20-1)*100,
    distanceSma50:(c/ma50-1)*100,
    distanceSma200:(c/ma200-1)*100,
    rsi14:r,
    volumeRatio20:vol20>0?bars[i].volume/vol20:null,
    volumeAcceleration5v20:vol20>0?vol5/vol20:null,
    atrPct,
    volatility20Pct:volatility20,
    closeLocation:range>0?(c-bars[i].low)/range:null,
    turnoverProxy:c*bars[i].volume
   };
   if(!Object.values(features).every(v=>v===null||finite(v))){invalid++;continue;}
   const lookbackQuality={core20BarWindow:measureLookbackWindow(bars,i,20),sma200BarWindow:measureLookbackWindow(bars,i,200,200)};
   const ret=(exit/entry-1)*100;
   rows.push({ticker,date:bars[i].date,year:Number(bars[i].date.slice(0,4)),signalIndex:i,features,lookbackQuality,forwardReturnPct:ret,positive:ret>0,hit3Pct:ret>=3,entryDate:bars[i+1].date,exitDate:bars[i+1+horizon].date});
  }
 }
 return {rows,audit:{tickersExpected:names.length,tickerFilesLoaded:loaded,shortHistoryTickers:tooShort,invalidObservations:invalid,observations:rows.length,featureLookbackQuality:summarizeLookbackQuality(rows)}};
}
const featureNames=["momentum5","momentum20","distanceSma20","distanceSma50","distanceSma200","rsi14","volumeRatio20","volumeAcceleration5v20","atrPct","volatility20Pct","closeLocation","turnoverProxy"];
function stats(rows){const n=rows.length,rets=rows.map(x=>x.forwardReturnPct);return {n,avgReturnPct:n?Number(mean(rets).toFixed(4)):null,medianReturnPct:n?Number(quantile(rets,.5).toFixed(4)):null,positiveRatePct:n?Number((100*rows.filter(x=>x.positive).length/n).toFixed(2)):null,hit3RatePct:n?Number((100*rows.filter(x=>x.hit3Pct).length/n).toFixed(2)):null};}
export const LOOKBACK_QUALITY_GATES={core20MaxCalendarSpanDays:45,core20MaxInterbarGapDays:10,sma200MaxCalendarSpanDays:365,sma200MaxInterbarGapDays:10};
export function lookbackQualityReasons(row,gates=LOOKBACK_QUALITY_GATES){
 const q=row.lookbackQuality,reasons=[];
 if(q.core20BarWindow.calendarSpanDays>gates.core20MaxCalendarSpanDays)reasons.push("core20_calendar_span");
 if(q.core20BarWindow.maxInterbarGapDays>gates.core20MaxInterbarGapDays)reasons.push("core20_interbar_gap");
 if(q.sma200BarWindow.calendarSpanDays>gates.sma200MaxCalendarSpanDays)reasons.push("sma200_calendar_span");
 if(q.sma200BarWindow.maxInterbarGapDays>gates.sma200MaxInterbarGapDays)reasons.push("sma200_interbar_gap");
 return reasons;
}
export function filterLookbackQualityRows(rows,gates=LOOKBACK_QUALITY_GATES){
 const reasonsByRow=rows.map(row=>({row,reasons:lookbackQualityReasons(row,gates)}));
 const eligible=reasonsByRow.filter(x=>x.reasons.length===0).map(x=>x.row);
 const reasonCounts={core20_calendar_span:0,core20_interbar_gap:0,sma200_calendar_span:0,sma200_interbar_gap:0};
 for(const x of reasonsByRow)for(const reason of x.reasons)reasonCounts[reason]++;
 const byYear={};
 for(const x of reasonsByRow){const y=String(x.row.year);const item=byYear[y]??={observations:0,eligible:0,excluded:0};item.observations++;if(x.reasons.length)item.excluded++;else item.eligible++;}
 return {observations:rows.length,eligible:eligible.length,excluded:rows.length-eligible.length,reasonCounts,byYear,eligibleRows:eligible};
}
function evaluateFeature(train,validation,diagnostic,name,nonOverlap){
 const vals=train.map(x=>x.features[name]).filter(finite);
 const cuts=vals.length?[.2,.4,.6,.8].map(q=>quantile(vals,q)):[];
 const bucket=x=>{const v=x.features[name];if(!finite(v)||cuts.length!==4||!cuts.every(finite))return -1;const found=cuts.findIndex(c=>v<=c);return found===-1?4:found;};
 const summarizeSet=rows=>{const bins=Array.from({length:5},(_,b)=>stats(rows.filter(x=>bucket(x)===b)));const valid=rows.filter(x=>bucket(x)>=0);return {overall:stats(valid),quintiles:bins,topMinusBottomAvgPct:bins[4].avgReturnPct!==null&&bins[0].avgReturnPct!==null?Number((bins[4].avgReturnPct-bins[0].avgReturnPct).toFixed(4)):null};};
 return {feature:name,trainingCutoffs:cuts.map(x=>Number(x.toFixed(6))),training:summarizeSet(train),validation:summarizeSet(validation),previouslyViewedDiagnostic:summarizeSet(diagnostic),previouslyViewedDiagnosticNonOverlapping:summarizeSet(nonOverlap)};
}
function rankFactors(factors){return [...factors].sort((a,b)=>(b.training.topMinusBottomAvgPct??-Infinity)-(a.training.topMinusBottomAvgPct??-Infinity)).map((x,i)=>({rank:i+1,feature:x.feature,trainingSpreadPct:x.training.topMinusBottomAvgPct,validationSpreadPct:x.validation.topMinusBottomAvgPct,previouslyViewedDiagnosticSpreadPct:x.previouslyViewedDiagnostic.topMinusBottomAvgPct,diagnosticTopQuintile:x.previouslyViewedDiagnostic.quintiles[4],diagnosticBottomQuintile:x.previouslyViewedDiagnostic.quintiles[0]}));}
export function runFactorStudy(index,docs,{horizon=5,minIndex=200}={}){
 const built=buildObservations(index,docs,{horizon,minIndex}),rows=built.rows;
 const train=rows.filter(x=>x.year>=2019&&x.year<=2022),validation=rows.filter(x=>x.year===2023),diagnostic=rows.filter(x=>x.year>=2024&&x.year<=2026);
 const diagnosticNonOverlap=diagnostic.filter(x=>(x.signalIndex-minIndex)%(horizon+1)===0);
 const factors=featureNames.map(name=>evaluateFeature(train,validation,diagnostic,name,diagnosticNonOverlap));
 const baseline={training:stats(train),validation:stats(validation),previouslyViewedDiagnostic:stats(diagnostic),previouslyViewedDiagnosticNonOverlapping:stats(diagnosticNonOverlap)};
 const ranking=rankFactors(factors);
 const qualityAudit=filterLookbackQualityRows(rows,LOOKBACK_QUALITY_GATES),qualityRows=qualityAudit.eligibleRows;
 const qTrain=qualityRows.filter(x=>x.year>=2019&&x.year<=2022),qValidation=qualityRows.filter(x=>x.year===2023),qDiagnostic=qualityRows.filter(x=>x.year>=2024&&x.year<=2026);
 const qDiagnosticNonOverlap=qDiagnostic.filter(x=>(x.signalIndex-minIndex)%(horizon+1)===0);
 const qualityFactors=featureNames.map(name=>evaluateFeature(qTrain,qValidation,qDiagnostic,name,qDiagnosticNonOverlap));
 const qualityGated={thresholds:LOOKBACK_QUALITY_GATES,audit:{observations:qualityAudit.observations,eligible:qualityAudit.eligible,excluded:qualityAudit.excluded,reasonCounts:qualityAudit.reasonCounts,byYear:qualityAudit.byYear},baseline:{training:stats(qTrain),validation:stats(qValidation),previouslyViewedDiagnostic:stats(qDiagnostic),previouslyViewedDiagnosticNonOverlapping:stats(qDiagnosticNonOverlap)},factors:qualityFactors,ranking:rankFactors(qualityFactors)};
 return {schema_version:1,status:"exploratory_factor_discovery_not_validated",dataset:{source_repository:"sayedyehia1994-collab/egx-screener-site",asof:index.asof||null,dateRange:{from:index.dates?.[0]||null,to:index.dates?.at(-1)||null},tickerCount:(Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{})).length,audit:built.audit},protocol:{signalUsesDataThroughSignalClose:true,entry:"next available ticker-traded-bar close",exit:"close after five subsequent ticker-traded bars",horizonTickerBars:horizon,developmentYears:"2019-2022",validationYear:2023,previouslyViewedDiagnosticYears:"2024-2026",holdoutStatus:"not_untouched_previously_viewed_diagnostic_only",binning:"quintile cutoffs learned on development data only and frozen for validation/diagnostic",lookbackQualityGate:"separate sensitivity only; source observations remain unchanged",outcome:"forward gross price return; positive means >0%; hit3 means >=3%",features:featureNames},baseline,factors,ranking,qualityGated,limitations:["This is factor discovery, not a trading strategy or BUY signal.","2024-2026 was already inspected in prior strategy research and is diagnostic only, not an untouched holdout.","The quality-gated result is a sensitivity variant with explicit calendar-span and interbar-gap thresholds; the unfiltered baseline remains visible and no raw observations are changed.","Forward observations overlap across dates and are clustered by ticker; nominal sample sizes overstate independent information.","Current surviving ticker universe creates survivorship bias; no point-in-time constituent universe.","Returns are gross price-only; fees, slippage, corporate actions and executable liquidity are not independently validated.","Turnover is only close multiplied by volume, not verified traded value.","Historical open is a previous-close proxy and is not used.","No multiple-testing correction is applied; apparent winners require a genuinely untouched future period or a pre-registered follow-up."]};
}
async function main(){
 const args=process.argv.slice(2),val=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
 const dir=resolve(val("--input-dir","../egx-screener-site")),out=resolve(val("--out","/tmp/egx-factor-discovery.json"));
 const index=JSON.parse(await readFile(join(dir,"chart-data-index.json"),"utf8"));
 const names=Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{});index.tickers=names;
 const docs={};for(let start=0;start<names.length;start+=20){const batch=await Promise.all(names.slice(start,start+20).map(async t=>[t,JSON.parse(await readFile(join(dir,"chart-data",t+".json"),"utf8"))]));for(const [t,d] of batch)docs[t]=d;}
 const report=runFactorStudy(index,docs);await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({output:out,status:report.status,dataset:report.dataset,baseline:report.baseline,ranking:report.ranking},null,2));
}
if(process.argv[1]&&new URL(import.meta.url).pathname===resolve(process.argv[1]))main().catch(e=>{console.error(e);process.exitCode=1;});
