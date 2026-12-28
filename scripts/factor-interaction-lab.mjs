import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { buildObservations } from "./factor-discovery-lab.mjs";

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
function compareRankings(reference,candidate){
 const ref=new Map(reference.map(x=>[x.factors.join("|"),x.rank]));
 const next=new Map(candidate.map(x=>[x.factors.join("|"),x.rank]));
 const common=[...ref.keys()].filter(key=>next.has(key));
 const n=common.length;
 if(n<2)return {comparedPairCount:n,spearmanRho:null,kendallTau:null};
 const refOrder=[...common].sort((a,b)=>ref.get(a)-ref.get(b));
 const nextOrder=[...common].sort((a,b)=>next.get(a)-next.get(b));
 const refCommon=new Map(refOrder.map((key,i)=>[key,i+1]));
 const nextCommon=new Map(nextOrder.map((key,i)=>[key,i+1]));
 const d2=common.reduce((sum,key)=>sum+(refCommon.get(key)-nextCommon.get(key))**2,0);
 const spearman=1-(6*d2)/(n*(n*n-1));
 let concordant=0,discordant=0;
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  const a=common[i],b=common[j];
  const refOrder=Math.sign(ref.get(a)-ref.get(b));
  const nextOrder=Math.sign(next.get(a)-next.get(b));
  if(refOrder===nextOrder)concordant++;else discordant++;
 }
 const pairs=concordant+discordant;
 return {comparedPairCount:n,spearmanRho:Number(spearman.toFixed(4)),
  kendallTau:pairs?Number(((concordant-discordant)/pairs).toFixed(4)):null};
}
const rankPair=(a,b)=>(b.validationSpreadForResearchOnly-a.validationSpreadForResearchOnly)||
 a.factors.join("|").localeCompare(b.factors.join("|"));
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
  .sort(rankPair)
  .map((x,i)=>({rank:i+1,factors:x.factors,validationSpreadPct:x.validationSpreadForResearchOnly,
    validationHighHigh:x.validation.highHigh,validationLowLow:x.validation.lowLow}));
 const freshnessSensitivity=FRESHNESS_GATES.map(gate=>{
  const fresh=row=>row.lookbackQuality.core20BarWindow.calendarSpanDays<=gate.maxCalendarSpanDays&&
    row.lookbackQuality.core20BarWindow.maxInterbarGapDays<=gate.maxInterbarGapDays;
  const freshTrain=train.filter(fresh),freshValidation=validation.filter(fresh),freshHoldout=previouslyViewedHoldout.filter(fresh);
  const pairs=PAIRS.map(([a,b])=>{
   const cutsA=makeCuts(freshTrain,a),cutsB=makeCuts(freshTrain,b);
   const validationResult=summarizePair(freshValidation,a,b,cutsA,cutsB);
   const holdoutResult=summarizePair(freshHoldout,a,b,cutsA,cutsB);
   const eligible=validationResult.highHigh.n>=minCellN&&validationResult.lowLow.n>=minCellN;
   return {factors:[a,b],trainingCutoffs:{[a]:cutsA,[b]:cutsB},
    validation:validationResult,previouslyViewedHoldoutDiagnostic:holdoutResult,
    validationEligible:eligible,
    validationSpreadForResearchOnly:eligible?validationResult.highHighMinusLowLowAvgPct:null};
  });
  return {gate,sampleCounts:{
    training:{baseline:train.length,fresh:freshTrain.length,retentionPct:train.length?Number((100*freshTrain.length/train.length).toFixed(2)):null},
    validation:{baseline:validation.length,fresh:freshValidation.length,retentionPct:validation.length?Number((100*freshValidation.length/validation.length).toFixed(2)):null},
    previouslyViewedHoldoutDiagnostic:{baseline:previouslyViewedHoldout.length,fresh:freshHoldout.length,retentionPct:previouslyViewedHoldout.length?Number((100*freshHoldout.length/previouslyViewedHoldout.length).toFixed(2)):null}
   },pairs};
 });

 const baselineRanking=[...reports].filter(x=>x.validationEligible)
  .sort(rankPair)
  .map((x,i)=>({rank:i+1,factors:x.factors,validationSpreadPct:x.validationSpreadForResearchOnly}));
 const baselineWinner=baselineRanking[0]||null;
 const freshnessRankStability={baselineWinner,gates:freshnessSensitivity.map(({gate,sampleCounts,pairs})=>{
  const rankedPairs=[...pairs].filter(x=>x.validationEligible)
   .sort(rankPair)
   .map((x,i)=>({rank:i+1,factors:x.factors,validationSpreadPct:x.validationSpreadForResearchOnly}));
  const freshWinner=rankedPairs[0]||null;
  const baselineWinnerFreshRank=baselineWinner
   ?rankedPairs.find(x=>x.factors.join("|")===baselineWinner.factors.join("|"))?.rank??null:null;
  return {gate,sampleCounts,eligiblePairCount:rankedPairs.length,rankedPairs,
   rankAgreement:compareRankings(baselineRanking,rankedPairs),
   baselineWinnerFactors:baselineWinner?.factors||null,
   freshWinnerFactors:freshWinner?.factors||null,
   baselineWinnerFreshRank,
   winnerChanged:baselineWinner&&freshWinner
    ?baselineWinner.factors.join("|")!==freshWinner.factors.join("|"):null};
 })};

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
   freshnessSensitivity:{window:"core20BarWindow",gates:FRESHNESS_GATES,policy:"sensitivity only; fresh-only cutoffs are refit on the filtered development sample; 2024-2026 remains diagnostic and never selects pairs"},
   selection:"eligible pairs ranked using validation only; diagnostic holdout never selects pairs",
   outcome:"forward gross price return; positive means >0%; hit3 means >=3%"},
  baseline:{training:stats(train),validation:stats(validation),previouslyViewedHoldoutDiagnostic:stats(previouslyViewedHoldout)},
  pairs:reports,validationResearchRanking:ranked,freshnessSensitivity,freshnessRankStability,
  limitations:[
   "Exploratory interaction diagnostics only; not a strategy, forecast or BUY signal.",
   "2024-2026 was inspected in prior factor-discovery work and is not an untouched holdout; these results are diagnostic only.",
   "Pair shortlist is pre-registered for this run but was motivated by prior exploratory research, so selection bias remains.",
   "Forward observations overlap across dates and are clustered by ticker; nominal sample sizes overstate independent information.",
   "Current surviving ticker universe creates survivorship bias; no point-in-time constituent universe.",
   "Returns are gross price-only; fees, slippage, corporate actions and executable liquidity are not independently validated.",
   "No multiple-testing correction or portfolio-level simulation is applied.",
   "Tied feature values can produce unequal quintile bucket sizes; cell counts must be inspected.",
   "Ticker-traded-bar lookbacks can span long calendar gaps; freshness-gate results are sensitivity diagnostics and do not alter the primary unfiltered sample.",
   "Freshness filters can reorder pair rankings; winner retention and Spearman/Kendall rank agreement are reported separately and are not a basis for selecting a production factor.",
   "Rank correlations compare only pairs eligible in both the baseline and each freshness gate; correlations are null when fewer than two common pairs remain."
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
