import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { buildObservations } from "./factor-discovery-lab.mjs";
import { assertHistoricalResearchProcessingAllowed } from "./evaluate-historical-research-source-permissions.mjs";

const PAIRS = [
  ["momentum20","volumeAcceleration5v20"],
  ["momentum20","volatility20Pct"],
  ["volumeAcceleration5v20","volatility20Pct"],
  ["momentum20","rsi14"],
  ["atrPct","volatility20Pct"]
];
const FRESHNESS_GATES = [
  {id:"strict_35d_7d_gap",maxCalendarSpanDays:35,maxInterbarGapDays:7},
  {id:"moderate_45d_10d_gap",maxCalendarSpanDays:45,maxInterbarGapDays:10},
  {id:"relaxed_60d_20d_gap",maxCalendarSpanDays:60,maxInterbarGapDays:20}
];
const mean = a => a.length ? a.reduce((s,x)=>s+x,0)/a.length : null;
const quantile = (a,q) => { if(!a.length)return null; const s=[...a].sort((x,y)=>x-y); const p=(s.length-1)*q,lo=Math.floor(p),hi=Math.ceil(p); return s[lo]+(s[hi]-s[lo])*(p-lo); };
const stats = rows => {
 const r=rows.map(x=>x.forwardReturnPct);
 return {n:r.length,avgReturnPct:r.length?Number(mean(r).toFixed(4)):null,
  medianReturnPct:r.length?Number(quantile(r,.5).toFixed(4)):null,
  positiveRatePct:r.length?Number((100*rows.filter(x=>x.positive).length/r.length).toFixed(2)):null,
  hit3RatePct:r.length?Number((100*rows.filter(x=>x.hit3Pct).length/r.length).toFixed(2)):null};
};
const finite=Number.isFinite;
function makeCuts(rows,key){const v=rows.map(x=>x.features[key]).filter(finite);return [.2,.4,.6,.8].map(q=>quantile(v,q));}
function bucket(v,cuts){return !finite(v)?-1:cuts.findIndex(c=>v<=c)===-1?4:cuts.findIndex(c=>v<=c);}
function summarizePair(rows,a,b,ca,cb){
 const cells=[];
 for(let i=0;i<5;i++)for(let j=0;j<5;j++){
  const selected=rows.filter(x=>bucket(x.features[a],ca)===i&&bucket(x.features[b],cb)===j);
  cells.push({aBin:i+1,bBin:j+1,...stats(selected)});
 }
 const valid=rows.filter(x=>bucket(x.features[a],ca)>=0&&bucket(x.features[b],cb)>=0);
 const high=valid.filter(x=>bucket(x.features[a],ca)>=3&&bucket(x.features[b],cb)>=3);
 const low=valid.filter(x=>bucket(x.features[a],ca)<=1&&bucket(x.features[b],cb)<=1);
 const hs=stats(high),ls=stats(low);
 return {overall:stats(valid),highHigh:hs,lowLow:ls,
  highHighMinusLowLowAvgPct:hs.avgReturnPct!==null&&ls.avgReturnPct!==null?Number((hs.avgReturnPct-ls.avgReturnPct).toFixed(4)):null,
  cells};
}
export function runFactorInteractionStudy(index,docs,{horizon=5,minIndex=200,minCellN=100,exclusions={}}={}){
 const built=buildObservations(index,docs,{horizon,minIndex,exclusions}),rows=built.rows;
 const inPartition=(row,fromYear,toYear)=>{const exitYear=Number((row.exitDate||"").slice(0,4));return row.year>=fromYear&&row.year<=toYear&&Number.isInteger(exitYear)&&exitYear>=fromYear&&exitYear<=toYear;};
 const rawTrain=rows.filter(x=>x.year>=2019&&x.year<=2022),rawValidation=rows.filter(x=>x.year===2023),rawPreviouslyViewedDiagnostic=rows.filter(x=>x.year>=2024&&x.year<=2026);
 const train=rawTrain.filter(x=>inPartition(x,2019,2022)),validation=rawValidation.filter(x=>inPartition(x,2023,2023)),previouslyViewedDiagnostic=rawPreviouslyViewedDiagnostic.filter(x=>inPartition(x,2024,2026));
 const reports=PAIRS.map(([a,b])=>{
  const cutsA=makeCuts(train,a),cutsB=makeCuts(train,b);
  const summarize=set=>summarizePair(set,a,b,cutsA,cutsB);
  const v=summarize(validation),h=summarize(previouslyViewedDiagnostic);
  const eligible=v.highHigh.n>=minCellN&&v.lowLow.n>=minCellN;
  return {factors:[a,b],trainingCutoffs:{[a]:cutsA,[b]:cutsB},
   training:summarize(train),validation:v,previouslyViewedDiagnostic:h,
   validationEligible:eligible,
   validationSpreadForResearchOnly:eligible?v.highHighMinusLowLowAvgPct:null};
 });
 const ranked=[...reports].filter(x=>x.validationEligible)
  .sort((a,b)=>(b.validationSpreadForResearchOnly??-Infinity)-(a.validationSpreadForResearchOnly??-Infinity))
  .map((x,i)=>({rank:i+1,factors:x.factors,validationSpreadPct:x.validationSpreadForResearchOnly,
    validationHighHigh:x.validation.highHigh,validationLowLow:x.validation.lowLow}));
 const freshnessSensitivity=FRESHNESS_GATES.map(gate=>{
  const fresh=row=>row.lookbackQuality.core20BarWindow.calendarSpanDays<=gate.maxCalendarSpanDays&&
    row.lookbackQuality.core20BarWindow.maxInterbarGapDays<=gate.maxInterbarGapDays;
  const freshTrain=train.filter(fresh),freshValidation=validation.filter(fresh),freshDiagnostic=previouslyViewedDiagnostic.filter(fresh);
  const pairs=PAIRS.map(([a,b])=>{
   const cutsA=makeCuts(freshTrain,a),cutsB=makeCuts(freshTrain,b);
   const validationResult=summarizePair(freshValidation,a,b,cutsA,cutsB);
   const diagnosticResult=summarizePair(freshDiagnostic,a,b,cutsA,cutsB);
   const eligible=validationResult.highHigh.n>=minCellN&&validationResult.lowLow.n>=minCellN;
   return {factors:[a,b],trainingCutoffs:{[a]:cutsA,[b]:cutsB},
    validation:validationResult,previouslyViewedDiagnostic:diagnosticResult,
    validationEligible:eligible,
    validationSpreadForResearchOnly:eligible?validationResult.highHighMinusLowLowAvgPct:null};
  });
  return {gate,sampleCounts:{
    training:{baseline:train.length,fresh:freshTrain.length,retentionPct:train.length?Number((100*freshTrain.length/train.length).toFixed(2)):null},
    validation:{baseline:validation.length,fresh:freshValidation.length,retentionPct:validation.length?Number((100*freshValidation.length/validation.length).toFixed(2)):null},
    previouslyViewedDiagnostic:{baseline:previouslyViewedDiagnostic.length,fresh:freshDiagnostic.length,retentionPct:previouslyViewedDiagnostic.length?Number((100*freshDiagnostic.length/previouslyViewedDiagnostic.length).toFixed(2)):null}
   },pairs};
 });
 return {schema_version:1,status:"exploratory_factor_interaction_diagnostics_not_validated",
  dataset:{source_repository:"sayedyehia1994-collab/egx-screener-site",asof:index.asof||null,
   dateRange:{from:index.dates?.[0]||null,to:index.dates?.at(-1)||null},
   tickerCount:(Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{})).length,audit:built.audit},
  periodPolicy:{development:"2019-2022",validation:"2023",previouslyViewedDiagnostic:"2024-2026",untouchedHoldoutAvailable:false},
  protocol:{signalUsesDataThroughSignalClose:true,entry:"next available ticker-traded-bar close",
   exit:"close after five subsequent ticker-traded bars",horizonTickerBars:horizon,
   developmentYears:"2019-2022",validationYear:2023,
   previouslyViewedDiagnosticYears:"2024-2026",
   pairListPreRegistered:PAIRS,listingStatusPolicy:"hard final-delisting and inactive-market regime windows are excluded before feature generation",cutoffs:"each factor's quintile thresholds learned only on development data and frozen",
   comparison:"top two bins on both factors versus bottom two bins on both factors",
   minimumValidationCellSample:minCellN,
   freshnessSensitivity:{window:"core20BarWindow",gates:FRESHNESS_GATES,policy:"sensitivity only; fresh-only cutoffs are refit on the filtered development sample; 2024-2026 remains diagnostic and never selects pairs"},
   selection:"eligible pairs ranked using validation only; previously viewed diagnostic period never selects pairs",
   outcome:"forward gross price return; positive means >0%; hit3 means >=3%"},
  partitionIntegrity:{trainingCrossBoundaryExcluded:rawTrain.length-train.length,validationCrossBoundaryExcluded:rawValidation.length-validation.length,diagnosticCrossBoundaryExcluded:rawPreviouslyViewedDiagnostic.length-previouslyViewedDiagnostic.length,rule:"both signal date and exit date must fall within the same declared partition"},
   baseline:{training:stats(train),validation:stats(validation),previouslyViewedDiagnostic:stats(previouslyViewedDiagnostic)},
  pairs:reports,validationResearchRanking:ranked,freshnessSensitivity,
  limitations:[
   "Exploratory interaction diagnostics only; not a strategy, forecast or BUY signal.",
   "2024-2026 was inspected in prior factor-discovery work and is not an untouched holdout; these results are diagnostic only.",
   "Pair shortlist is pre-registered for this run but was motivated by prior exploratory research, so selection bias remains.",
   "Forward observations overlap across dates and are clustered by ticker; nominal sample sizes overstate independent information.",
   "Known hard delisting and inactive-market regimes are excluded; the surviving-ticker universe still creates survivorship bias and a complete point-in-time constituent history is unavailable.",
   "Returns are gross price-only; fees, slippage, corporate actions and executable liquidity are not independently validated.",
   "No multiple-testing correction or portfolio-level simulation is applied.",
   "Tied feature values can produce unequal quintile bucket sizes; cell counts must be inspected.",
   "Ticker-traded-bar lookbacks can span long calendar gaps; freshness-gate results are sensitivity diagnostics and do not alter the primary unfiltered sample."
  ]};
}
async function main(){
  await assertHistoricalResearchProcessingAllowed();
 const args=process.argv.slice(2),val=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
 const dir=resolve(val("--input-dir","../egx-screener-site")),out=resolve(val("--out","/tmp/egx-factor-interactions.json"));
 const index=JSON.parse(await readFile(join(dir,"chart-data-index.json"),"utf8"));
 const exclusions=JSON.parse(await readFile(resolve(val("--exclusions","data/reference/research-exclusion-events.json")),"utf8"));
 const names=Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{});index.tickers=names;
 const docs={};for(let start=0;start<names.length;start+=20){
  const batch=await Promise.all(names.slice(start,start+20).map(async t=>[t,JSON.parse(await readFile(join(dir,"chart-data",t+".json"),"utf8"))]));
  for(const [t,d] of batch)docs[t]=d;
 }
 const report=runFactorInteractionStudy(index,docs,{exclusions});
 await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({output:out,status:report.status,dataset:report.dataset,baseline:report.baseline,ranking:report.validationResearchRanking},null,2));
}
if(process.argv[1]&&new URL(import.meta.url).pathname===resolve(process.argv[1]))main().catch(e=>{console.error(e);process.exitCode=1;});
