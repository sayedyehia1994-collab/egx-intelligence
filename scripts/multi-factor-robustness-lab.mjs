import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { buildObservations } from "./factor-discovery-lab.mjs";
import { assertHistoricalResearchProcessingAllowed } from "./evaluate-historical-research-source-permissions.mjs";

const RULES=[
 {id:"momentum_volume",factors:["momentum20","volumeAcceleration5v20"]},
 {id:"momentum_volume_volatility",factors:["momentum20","volumeAcceleration5v20","volatility20Pct"]},
 {id:"volume_volatility_atr",factors:["volumeAcceleration5v20","volatility20Pct","atrPct"]},
 {id:"momentum_rsi_volume",factors:["momentum20","rsi14","volumeAcceleration5v20"]},
 {id:"momentum_volatility_rsi",factors:["momentum20","volatility20Pct","rsi14"]}
];
const FRESHNESS_GATES=[
 {id:"strict_35d_7d_gap",maxCalendarSpanDays:35,maxInterbarGapDays:7},
 {id:"moderate_45d_10d_gap",maxCalendarSpanDays:45,maxInterbarGapDays:10},
 {id:"relaxed_60d_20d_gap",maxCalendarSpanDays:60,maxInterbarGapDays:20}
];
const SMA200_REGIME_FRESHNESS={maxCalendarSpanDays:365,maxInterbarGapDays:20};
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const quantile=(a,q)=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),p=(s.length-1)*q,lo=Math.floor(p),hi=Math.ceil(p);return s[lo]+(s[hi]-s[lo])*(p-lo);};
const finite=Number.isFinite;
function metrics(rows){
 const r=rows.map(x=>x.forwardReturnPct);
 return {n:r.length,avgReturnPct:r.length?Number(mean(r).toFixed(4)):null,
  medianReturnPct:r.length?Number(quantile(r,.5).toFixed(4)):null,
  positiveRatePct:r.length?Number((100*rows.filter(x=>x.positive).length/r.length).toFixed(2)):null,
  hit3RatePct:r.length?Number((100*rows.filter(x=>x.hit3Pct).length/r.length).toFixed(2)):null,
  p10ReturnPct:r.length?Number(quantile(r,.1).toFixed(4)):null,
  p90ReturnPct:r.length?Number(quantile(r,.9).toFixed(4)):null,
  worstObservedReturnPct:r.length?Number(r.reduce((m,x)=>Math.min(m,x),Infinity).toFixed(4)):null,
  bestObservedReturnPct:r.length?Number(r.reduce((m,x)=>Math.max(m,x),-Infinity).toFixed(4)):null};
}
function cutoffs(train,factor){const v=train.map(x=>x.features[factor]).filter(finite);return {q60:quantile(v,.6),q80:quantile(v,.8)};}
function matches(row,rule,cuts){return rule.factors.every(f=>finite(row.features[f])&&row.features[f]>=cuts[f].q60);}
function regime(rows){return {
 aboveSma200:metrics(rows.filter(x=>x.features.distanceSma200>0)),
 atOrBelowSma200:metrics(rows.filter(x=>x.features.distanceSma200<=0))
};}
function summarize(rows,rule,cuts){
 const chosen=rows.filter(x=>matches(x,rule,cuts));
 const nonOverlap=chosen.filter(x=>(x.signalIndex-200)%6===0);
 const yearly={};
 for(const x of chosen)(yearly[x.year]??=[]).push(x);
 const freshSma200=chosen.filter(x=>x.lookbackQuality.sma200BarWindow.calendarSpanDays<=SMA200_REGIME_FRESHNESS.maxCalendarSpanDays&&
  x.lookbackQuality.sma200BarWindow.maxInterbarGapDays<=SMA200_REGIME_FRESHNESS.maxInterbarGapDays);
 return {selected:metrics(chosen),nonOverlappingEverySixthSignal:metrics(nonOverlap),
  regime:regime(chosen),
  regimeFreshness:{gate:SMA200_REGIME_FRESHNESS,eligibleRows:freshSma200.length,
   retentionPct:chosen.length?Number((100*freshSma200.length/chosen.length).toFixed(2)):null,
   aboveSma200:metrics(freshSma200.filter(x=>x.features.distanceSma200>0)),
   atOrBelowSma200:metrics(freshSma200.filter(x=>x.features.distanceSma200<=0))},
  byYear:Object.fromEntries(Object.entries(yearly).sort(([a],[b])=>a.localeCompare(b)).map(([y,x])=>[y,metrics(x)]))};
}
export function runMultiFactorRobustness(index,docs,{horizon=5,minIndex=200,minValidationN=100,exclusions={}}={}){
 const built=buildObservations(index,docs,{horizon,minIndex,exclusions}),rows=built.rows;
 const inPartition=(row,fromYear,toYear)=>{const exitYear=Number((row.exitDate||"").slice(0,4));return row.year>=fromYear&&row.year<=toYear&&Number.isInteger(exitYear)&&exitYear>=fromYear&&exitYear<=toYear;};
 const rawTrain=rows.filter(x=>x.year>=2019&&x.year<=2022),rawValidation=rows.filter(x=>x.year===2023),rawDiagnostic=rows.filter(x=>x.year>=2024&&x.year<=2026);
 const train=rawTrain.filter(x=>inPartition(x,2019,2022)),validation=rawValidation.filter(x=>inPartition(x,2023,2023)),diagnostic=rawDiagnostic.filter(x=>inPartition(x,2024,2026));
 const baseline={training:metrics(train),validation:metrics(validation),
  previouslyViewedPeriodDiagnostic:metrics(diagnostic),
  validationNonOverlap:metrics(validation.filter(x=>(x.signalIndex-minIndex)%(horizon+1)===0)),
  diagnosticNonOverlap:metrics(diagnostic.filter(x=>(x.signalIndex-minIndex)%(horizon+1)===0))};
 const candidates=RULES.map(rule=>{
  const cuts=Object.fromEntries(rule.factors.map(f=>[f,cutoffs(train,f)]));
  const tr=summarize(train,rule,cuts),va=summarize(validation,rule,cuts),ho=summarize(diagnostic,rule,cuts);
  return {id:rule.id,factors:rule.factors,cutoffs:cuts,training:tr,validation:va,
   previouslyViewedPeriodDiagnostic:ho,
   validationEligible:va.selected.n>=minValidationN&&va.nonOverlappingEverySixthSignal.n>=20};
 });
 const ranked=[...candidates].filter(x=>x.validationEligible)
  .sort((a,b)=>(b.validation.selected.avgReturnPct??-Infinity)-(a.validation.selected.avgReturnPct??-Infinity))
  .map((x,i)=>({rank:i+1,id:x.id,factors:x.factors,validation:x.validation.selected,
   validationNonOverlap:x.validation.nonOverlappingEverySixthSignal}));
 const freshnessSensitivity=FRESHNESS_GATES.map(gate=>{
  const fresh=row=>row.lookbackQuality.core20BarWindow.calendarSpanDays<=gate.maxCalendarSpanDays&&
   row.lookbackQuality.core20BarWindow.maxInterbarGapDays<=gate.maxInterbarGapDays;
  const freshTrain=train.filter(fresh),freshValidation=validation.filter(fresh),freshDiagnostic=diagnostic.filter(fresh);
  const freshCandidates=RULES.map(rule=>{
   const cuts=Object.fromEntries(rule.factors.map(f=>[f,cutoffs(freshTrain,f)]));
   const va=summarize(freshValidation,rule,cuts),ho=summarize(freshDiagnostic,rule,cuts);
   return {id:rule.id,factors:rule.factors,cutoffs:cuts,validation:va,
    previouslyViewedPeriodDiagnostic:ho,
    validationEligible:va.selected.n>=minValidationN&&va.nonOverlappingEverySixthSignal.n>=20};
  });
  return {gate,sampleCounts:{
   training:{baseline:train.length,fresh:freshTrain.length,retentionPct:train.length?Number((100*freshTrain.length/train.length).toFixed(2)):null},
   validation:{baseline:validation.length,fresh:freshValidation.length,retentionPct:validation.length?Number((100*freshValidation.length/validation.length).toFixed(2)):null},
   previouslyViewedPeriodDiagnostic:{baseline:diagnostic.length,fresh:freshDiagnostic.length,retentionPct:diagnostic.length?Number((100*freshDiagnostic.length/diagnostic.length).toFixed(2)):null}
  },candidates:freshCandidates};
 });
 return {schema_version:1,status:"exploratory_multi_factor_robustness_not_validated",
  dataset:{source_repository:"sayedyehia1994-collab/egx-screener-site",asof:index.asof||null,
   dateRange:{from:index.dates?.[0]||null,to:index.dates?.at(-1)||null},
   tickerCount:(Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{})).length,audit:built.audit},
  protocol:{signalUsesDataThroughSignalClose:true,entry:"next available ticker-traded-bar close",
   exit:"close after five subsequent ticker-traded bars",horizonTickerBars:horizon,
   developmentYears:"2019-2022",validationYear:2023,
   previouslyViewedDiagnosticYears:"2024-2026",
   preRegisteredRules:RULES,listingStatusPolicy:"hard final-delisting and inactive-market regime windows are excluded before feature generation",threshold:"all rule factors must be at or above their 60th percentile, with cutoffs learned only from development data",
   additionalRiskViews:["median return","10th percentile","worst observed trade","positive-return rate","3% target hit rate","above/below SMA200 regime","calendar year"],
   nonOverlap:"one observation per six ticker signal bars; deterministic ticker-local spacing",
   freshnessSensitivity:{window:"core20BarWindow",gates:FRESHNESS_GATES,policy:"sensitivity only; cutoffs are refit on filtered development rows; the unfiltered primary sample remains unchanged"},
   sma200RegimeFreshness:{window:"sma200BarWindow",gate:SMA200_REGIME_FRESHNESS,role:"fresh-only regime breakdown alongside the unfiltered regime view"},
   selection:"rank eligible candidates on 2023 validation only; do not select using 2024-2026 diagnostic results",
   outcome:"forward gross price return, before fees and slippage"},
  partitionIntegrity:{trainingCrossBoundaryExcluded:rawTrain.length-train.length,validationCrossBoundaryExcluded:rawValidation.length-validation.length,diagnosticCrossBoundaryExcluded:rawDiagnostic.length-diagnostic.length,rule:"both signal date and exit date must fall within the same declared partition"},
  baseline,candidates,validationRanking:ranked,freshnessSensitivity,
  decision:"No candidate is approved as a BUY signal or production forecast.",
  limitations:[
   "Exploratory research only; the 2024-2026 period was inspected in prior work and is not an untouched holdout.",
   "Rules are pre-registered for this run but motivated by prior exploratory analysis; selection bias remains.",
   "Non-overlapping observations reduce serial overlap but do not make different tickers or observations fully independent.",
   "Known hard delisting and inactive-market regimes are excluded; the surviving-ticker universe still creates survivorship bias and a complete point-in-time constituent history is unavailable.",
   "Returns are gross price-only; fees, slippage, corporate actions and executable liquidity are not independently validated.",
   "Worst observed trade is not portfolio drawdown; no capital-constrained portfolio simulation is included.",
   "Thresholds can create unequal sample sizes and tied values; inspect counts and regime/year breakdowns.",
   "No multiple-testing correction, probability calibration or net-expectancy validation is applied.",
   "Freshness gates are descriptive robustness sensitivities, not a selected production threshold; the 2024-2026 period remains previously viewed.",
   "The SMA200 regime freshness gate is a sensitivity only; the unfiltered regime breakdown is retained for comparison."
  ]};
}
async function main(){
  await assertHistoricalResearchProcessingAllowed();
 const args=process.argv.slice(2),val=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
 const dir=resolve(val("--input-dir","../egx-screener-site")),out=resolve(val("--out","/tmp/egx-multifactor-robustness.json"));
 const index=JSON.parse(await readFile(join(dir,"chart-data-index.json"),"utf8"));
 const exclusions=JSON.parse(await readFile(resolve(val("--exclusions","data/reference/research-exclusion-events.json")),"utf8"));
 const names=Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{});index.tickers=names;
 const docs={};for(let start=0;start<names.length;start+=20){
  const batch=await Promise.all(names.slice(start,start+20).map(async t=>[t,JSON.parse(await readFile(join(dir,"chart-data",t+".json"),"utf8"))]));
  for(const [t,d] of batch)docs[t]=d;
 }
 const report=runMultiFactorRobustness(index,docs,{exclusions});
 await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({output:out,status:report.status,dataset:report.dataset,baseline:report.baseline,ranking:report.validationRanking},null,2));
}
if(process.argv[1]&&new URL(import.meta.url).pathname===resolve(process.argv[1]))main().catch(e=>{console.error(e);process.exitCode=1;});
