import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { buildObservations, filterLookbackQualityRows, LOOKBACK_QUALITY_GATES } from "./factor-discovery-lab.mjs";

const PAIRS = [
  ["momentum20","volumeAcceleration5v20"],
  ["momentum20","volatility20Pct"],
  ["volumeAcceleration5v20","volatility20Pct"],
  ["momentum20","rsi14"],
  ["atrPct","volatility20Pct"]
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
function makeCuts(rows,key){const v=rows.map(x=>x.features[key]).filter(finite);return v.length?[.2,.4,.6,.8].map(q=>quantile(v,q)):[];}
function bucket(v,cuts){if(!finite(v)||!Array.isArray(cuts)||cuts.length!==4||!cuts.every(finite))return -1;const found=cuts.findIndex(c=>v<=c);return found===-1?4:found;}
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
export function runFactorInteractionStudy(index,docs,{horizon=5,minIndex=200,minCellN=100}={}){
 const built=buildObservations(index,docs,{horizon,minIndex}),rows=built.rows;
 const train=rows.filter(x=>x.year>=2019&&x.year<=2022);
 const validation=rows.filter(x=>x.year===2023);
 const previouslyViewedHoldout=rows.filter(x=>x.year>=2024&&x.year<=2026);
 const reports=PAIRS.map(([a,b])=>{
  const cutsA=makeCuts(train,a),cutsB=makeCuts(train,b);
  const summarize=set=>summarizePair(set,a,b,cutsA,cutsB);
  const v=summarize(validation),h=summarize(previouslyViewedHoldout);
  const eligible=v.highHigh.n>=minCellN&&v.lowLow.n>=minCellN;
  return {factors:[a,b],trainingCutoffs:{[a]:cutsA,[b]:cutsB},
   training:summarize(train),validation:v,previouslyViewedHoldoutDiagnostic:h,
   validationEligible:eligible,
   validationSpreadForResearchOnly:eligible?v.highHighMinusLowLowAvgPct:null};
 });
 const ranked=[...reports].filter(x=>x.validationEligible)
  .sort((a,b)=>(b.validationSpreadForResearchOnly??-Infinity)-(a.validationSpreadForResearchOnly??-Infinity))
  .map((x,i)=>({rank:i+1,factors:x.factors,validationSpreadPct:x.validationSpreadForResearchOnly,
    validationHighHigh:x.validation.highHigh,validationLowLow:x.validation.lowLow}));
 const qualityAudit=filterLookbackQualityRows(rows),qualityRows=qualityAudit.eligibleRows;
 const qTrain=qualityRows.filter(x=>x.year>=2019&&x.year<=2022);
 const qValidation=qualityRows.filter(x=>x.year===2023);
 const qDiagnostic=qualityRows.filter(x=>x.year>=2024&&x.year<=2026);
 const qualityPairs=PAIRS.map(([a,b])=>{
  const cutsA=makeCuts(qTrain,a),cutsB=makeCuts(qTrain,b);
  const summarize=set=>summarizePair(set,a,b,cutsA,cutsB);
  const v=summarize(qValidation),d=summarize(qDiagnostic);
  const eligible=v.highHigh.n>=minCellN&&v.lowLow.n>=minCellN;
  return {factors:[a,b],trainingCutoffs:{[a]:cutsA,[b]:cutsB},training:summarize(qTrain),
   validation:v,previouslyViewedHoldoutDiagnostic:d,validationEligible:eligible,
   validationSpreadForResearchOnly:eligible?v.highHighMinusLowLowAvgPct:null};
 });
 const qualityRanking=[...qualityPairs].filter(x=>x.validationEligible)
  .sort((a,b)=>(b.validationSpreadForResearchOnly??-Infinity)-(a.validationSpreadForResearchOnly??-Infinity))
  .map((x,i)=>({rank:i+1,factors:x.factors,validationSpreadPct:x.validationSpreadForResearchOnly,
   validationHighHigh:x.validation.highHigh,validationLowLow:x.validation.lowLow}));
 const qualityGated={thresholds:LOOKBACK_QUALITY_GATES,
  audit:{observations:qualityAudit.observations,eligible:qualityAudit.eligible,excluded:qualityAudit.excluded,
   reasonCounts:qualityAudit.reasonCounts,byYear:qualityAudit.byYear},
  baseline:{training:stats(qTrain),validation:stats(qValidation),previouslyViewedHoldoutDiagnostic:stats(qDiagnostic)},
  pairs:qualityPairs,validationResearchRanking:qualityRanking};
 return {schema_version:1,status:"exploratory_factor_interaction_diagnostics_not_validated",
  dataset:{source_repository:"sayedyehia1994-collab/egx-screener-site",asof:index.asof||null,
   dateRange:{from:index.dates?.[0]||null,to:index.dates?.at(-1)||null},
   tickerCount:(Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{})).length,audit:built.audit},
  protocol:{signalUsesDataThroughSignalClose:true,entry:"next available ticker-traded-bar close",
   exit:"close after five subsequent ticker-traded bars",horizonTickerBars:horizon,
   developmentYears:"2019-2022",validationYear:2023,
   previouslyViewedDiagnosticYears:"2024-2026",
   pairListPreRegistered:PAIRS,cutoffs:"each factor's quintile thresholds learned only on development data and frozen",
   comparison:"top two bins on both factors versus bottom two bins on both factors",
   minimumValidationCellSample:minCellN,
   selection:"eligible pairs ranked using validation only; diagnostic holdout never selects pairs",
   outcome:"forward gross price return; positive means >0%; hit3 means >=3%"},
  baseline:{training:stats(train),validation:stats(validation),previouslyViewedHoldoutDiagnostic:stats(previouslyViewedHoldout)},
  pairs:reports,validationResearchRanking:ranked,qualityGated,
  limitations:[
   "Exploratory interaction diagnostics only; not a strategy, forecast or BUY signal.",
   "2024-2026 was inspected in prior factor-discovery work and is not an untouched holdout; these results are diagnostic only.",
   "Pair shortlist is pre-registered for this run but was motivated by prior exploratory research, so selection bias remains.",
   "Forward observations overlap across dates and are clustered by ticker; nominal sample sizes overstate independent information.",
   "Current surviving ticker universe creates survivorship bias; no point-in-time constituent universe.",
   "Returns are gross price-only; fees, slippage, corporate actions and executable liquidity are not independently validated.",
   "No multiple-testing correction or portfolio-level simulation is applied.",
   "Tied feature values can produce unequal quintile bucket sizes; cell counts must be inspected."
  ]};
}
async function main(){
 const args=process.argv.slice(2),val=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
 const dir=resolve(val("--input-dir","../egx-screener-site")),out=resolve(val("--out","/tmp/egx-factor-interactions.json"));
 const index=JSON.parse(await readFile(join(dir,"chart-data-index.json"),"utf8"));
 const names=Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{});index.tickers=names;
 const docs={};for(let start=0;start<names.length;start+=20){
  const batch=await Promise.all(names.slice(start,start+20).map(async t=>[t,JSON.parse(await readFile(join(dir,"chart-data",t+".json"),"utf8"))]));
  for(const [t,d] of batch)docs[t]=d;
 }
 const report=runFactorInteractionStudy(index,docs);
 await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({output:out,status:report.status,dataset:report.dataset,baseline:report.baseline,ranking:report.validationResearchRanking},null,2));
}
if(process.argv[1]&&new URL(import.meta.url).pathname===resolve(process.argv[1]))main().catch(e=>{console.error(e);process.exitCode=1;});
