import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { normalizeSeries } from "./run-historical-backtest.mjs";

const mean = a => a.length ? a.reduce((s,x)=>s+x,0)/a.length : null;
const quantile = (a,q) => { if(!a.length)return null; const s=[...a].sort((x,y)=>x-y); const p=(s.length-1)*q,lo=Math.floor(p),hi=Math.ceil(p); return s[lo]+(s[hi]-s[lo])*(p-lo); };
const sma=(b,i,n)=>i+1<n?null:mean(b.slice(i-n+1,i+1).map(x=>x.close));
const rsi=(b,i,n=14)=>{ if(i<n)return null; let up=0,dn=0; for(let k=i-n+1;k<=i;k++){const d=b[k].close-b[k-1].close;if(d>0)up+=d;else dn-=d;} return dn===0?100:100/(1+dn/up); };
const finite=Number.isFinite;
const HARD_REGIME_CLASSIFICATIONS=new Set([
 "reported_final_delisting",
 "inactive_market_mandatory_delisting_process",
 "special_trading_mechanism_review"
]);
function overlapsHardRegime(startDate,endDate,events){
 return events.some(event=>startDate<=event.to&&endDate>=event.from);
}

function measureLookbackWindow(bars,endIndex,lookbackBars,windowBars=lookbackBars+1){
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
 return {observations:rows.length,policy:"hard_regime_200_bar_feature_lookback_and_signal_to_exit_paths_excluded",core20BarWindow:summarize("core20BarWindow"),sma200BarWindow:summarize("sma200BarWindow")};
}
const avg=(b,i,n,key)=>mean(b.slice(i-n+1,i+1).map(x=>x[key]));
const stdev=(a)=>{if(a.length<2)return null;const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2)));};

export function buildObservations(index,docs,{horizon=5,minIndex=200,exclusions={}}={}){
 const rows=[]; const names=Array.isArray(index?.tickers)?index.tickers:Object.values(index?.tickers||{});
 const hardEvents=(exclusions?.events||[]).filter(event=>HARD_REGIME_CLASSIFICATIONS.has(event.classification)&&event.ticker&&event.from&&event.to);
 const hardEventsByTicker=new Map();
 for(const event of hardEvents){if(!hardEventsByTicker.has(event.ticker))hardEventsByTicker.set(event.ticker,[]);hardEventsByTicker.get(event.ticker).push(event);}
 let hardRegimeExcludedObservations=0;
 let loaded=0,invalid=0,tooShort=0;
 for(const ticker of names){const doc=docs[ticker];if(!doc)continue;loaded++;
  const bars=normalizeSeries(index,doc).bars;if(bars.length<minIndex+horizon+1){tooShort++;continue;}
  const tickerHardEvents=hardEventsByTicker.get(ticker)||[];
  for(let i=minIndex;i+horizon+1<bars.length;i++){
   const featureStartDate=bars[Math.max(0,i-199)].date,signalDate=bars[i].date,exitDate=bars[i+1+horizon].date;
   if(overlapsHardRegime(featureStartDate,exitDate,tickerHardEvents)){hardRegimeExcludedObservations++;continue;}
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
 return {rows,audit:{tickersExpected:names.length,tickerFilesLoaded:loaded,shortHistoryTickers:tooShort,invalidObservations:invalid,observations:rows.length,
 hardRegimeEventsLoaded:hardEvents.length,hardRegimeExcludedObservations,
 hardRegimePolicy:"exclude 200-bar feature-lookback through signal-to-exit paths overlapping reported final delisting, inactive-market mandatory-delisting, or special-trading-mechanism windows",
 featureLookbackQuality:summarizeLookbackQuality(rows)}};
}
const featureNames=["momentum5","momentum20","distanceSma20","distanceSma50","distanceSma200","rsi14","volumeRatio20","volumeAcceleration5v20","atrPct","volatility20Pct","closeLocation","turnoverProxy"];
function stats(rows){const n=rows.length,rets=rows.map(x=>x.forwardReturnPct);return {n,avgReturnPct:n?Number(mean(rets).toFixed(4)):null,medianReturnPct:n?Number(quantile(rets,.5).toFixed(4)):null,positiveRatePct:n?Number((100*rows.filter(x=>x.positive).length/n).toFixed(2)):null,hit3RatePct:n?Number((100*rows.filter(x=>x.hit3Pct).length/n).toFixed(2)):null};}
function evaluateFeature(train,validation,test,name,nonOverlap){
 const vals=train.map(x=>x.features[name]).filter(finite);
 const cuts=[.2,.4,.6,.8].map(q=>quantile(vals,q));
 const bucket=x=>{const v=x.features[name];if(!finite(v))return -1;return cuts.findIndex(c=>v<=c)===-1?4:cuts.findIndex(c=>v<=c);};
 const summarizeSet=rows=>{const bins=Array.from({length:5},(_,b)=>stats(rows.filter(x=>bucket(x)===b)));const valid=rows.filter(x=>bucket(x)>=0);return {overall:stats(valid),quintiles:bins,topMinusBottomAvgPct:bins[4].avgReturnPct!==null&&bins[0].avgReturnPct!==null?Number((bins[4].avgReturnPct-bins[0].avgReturnPct).toFixed(4)):null};};
 return {feature:name,trainingCutoffs:cuts.map(x=>Number(x.toFixed(6))),training:summarizeSet(train),validation:summarizeSet(validation),holdout:summarizeSet(test),holdoutNonOverlapping:summarizeSet(nonOverlap)};
}
export function runFactorStudy(index,docs,{horizon=5,minIndex=200,exclusions={}}={}){
 const built=buildObservations(index,docs,{horizon,minIndex,exclusions}),rows=built.rows;
 const train=rows.filter(x=>x.year>=2019&&x.year<=2022),validation=rows.filter(x=>x.year===2023),holdout=rows.filter(x=>x.year>=2024&&x.year<=2026);
 const nonOverlap=holdout.filter(x=>(x.signalIndex-minIndex)%(horizon+1)===0);
 const factors=featureNames.map(name=>evaluateFeature(train,validation,holdout,name,nonOverlap));
 const baseline={training:stats(train),validation:stats(validation),holdout:stats(holdout),holdoutNonOverlapping:stats(nonOverlap)};
 const ranked=[...factors].sort((a,b)=>(b.training.topMinusBottomAvgPct??-Infinity)-(a.training.topMinusBottomAvgPct??-Infinity)).map((x,i)=>({rank:i+1,feature:x.feature,trainingSpreadPct:x.training.topMinusBottomAvgPct,validationSpreadPct:x.validation.topMinusBottomAvgPct,holdoutSpreadPct:x.holdout.topMinusBottomAvgPct,holdoutTopQuintile:x.holdout.quintiles[4],holdoutBottomQuintile:x.holdout.quintiles[0]}));
 return {schema_version:1,status:"exploratory_factor_discovery_not_validated",dataset:{source_repository:"sayedyehia1994-collab/egx-screener-site",asof:index.asof||null,dateRange:{from:index.dates?.[0]||null,to:index.dates?.at(-1)||null},tickerCount:(Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{})).length,audit:built.audit},protocol:{signalUsesDataThroughSignalClose:true,entry:"next available ticker-traded-bar close",exit:"close after five subsequent ticker-traded bars",horizonTickerBars:horizon,
 hardRegimeExclusionClassifications:[...HARD_REGIME_CLASSIFICATIONS].sort(),
 hardRegimeExclusionPath:"exclude any 200-bar feature-lookback through exit interval overlapping a ticker-matched hard-regime quarantine",developmentYears:"2019-2022",validationYear:2023,previouslyViewedDiagnosticYears:"2024-2026",untouchedHoldoutAvailable:false,binning:"quintile cutoffs learned on development data only and frozen for validation and previously viewed retrospective diagnostics",outcome:"forward gross price return; positive means >0%; hit3 means >=3%",features:featureNames},baseline,factors,ranking:ranked,limitations:["This is factor discovery, not a trading strategy or BUY signal.","2024-2026 has been inspected in prior project research and is a previously viewed diagnostic period, not an untouched holdout; no untouched out-of-sample period is currently available.","Forward observations overlap across dates and are clustered by ticker; nominal sample sizes overstate independent information.","Current surviving ticker universe creates survivorship bias; no point-in-time constituent universe.","The 200-bar feature lookback through the forward exit path is excluded when it overlaps registered final-delisting, inactive-market mandatory-delisting, or special-trading-mechanism regimes; unregistered historical regimes may remain.","Returns are gross price-only; fees, slippage, corporate actions and executable liquidity are not independently validated.","Turnover is only close multiplied by volume, not verified traded value.","Historical open is a previous-close proxy and is not used.","No multiple-testing correction is applied; apparent winners require a second untouched period or a pre-registered follow-up."]};
}
async function main(){
 const args=process.argv.slice(2),val=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
 const dir=resolve(val("--input-dir","../egx-screener-site")),out=resolve(val("--out","/tmp/egx-factor-discovery.json"));
 const exclusionsPath=resolve(val("--exclusions","data/reference/research-exclusion-events.json"));
 const exclusions={events:JSON.parse(await readFile(exclusionsPath,"utf8")).events||[]};
 const index=JSON.parse(await readFile(join(dir,"chart-data-index.json"),"utf8"));
 const names=Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{});index.tickers=names;
 const docs={};for(let start=0;start<names.length;start+=20){const batch=await Promise.all(names.slice(start,start+20).map(async t=>[t,JSON.parse(await readFile(join(dir,"chart-data",t+".json"),"utf8"))]));for(const [t,d] of batch)docs[t]=d;}
 const report=runFactorStudy(index,docs,{exclusions});await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({output:out,status:report.status,dataset:report.dataset,baseline:report.baseline,ranking:report.ranking},null,2));
}
if(process.argv[1]&&new URL(import.meta.url).pathname===resolve(process.argv[1]))main().catch(e=>{console.error(e);process.exitCode=1;});
