import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import "../assets/technical-engine.js";

const engine=globalThis.EGXTechnicalEngine;
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const sorted=a=>[...a].sort((x,y)=>x-y);
const quantile=(a,q)=>{if(!a.length)return null;const s=sorted(a),p=(s.length-1)*q,lo=Math.floor(p),hi=Math.ceil(p);return s[lo]+(s[hi]-s[lo])*(p-lo);};
const round=(v,n=5)=>finite(v)?Number(v.toFixed(n)):null;

function stats(rows,horizon){
  const values=rows.map(r=>r.returns[horizon]).filter(finite);
  return {
    n:values.length,
    meanPct:round(mean(values),4),
    medianPct:round(quantile(values,.5),4),
    positiveRatePct:values.length?round(100*values.filter(v=>v>0).length/values.length,2):null,
    hitPlus2RatePct:values.length?round(100*values.filter(v=>v>=2).length/values.length,2):null,
    p05Pct:round(quantile(values,.05),4),
    p95Pct:round(quantile(values,.95),4)
  };
}
function inRange(date,event){return date>=event.from&&date<=event.to;}
function overlaps(start,end,event){return start<=event.to&&end>=event.from;}

function normalizeTicker(index,doc){
  const dates=index?.dates||[],keys=["i","h","l","c","v"];
  const lengths=keys.map(k=>Array.isArray(doc?.[k])?doc[k].length:-1);
  if(lengths.some(n=>n<0)||new Set(lengths).size!==1)return {valid:false,reason:"array_length_mismatch",bars:[],rawBars:lengths[0]??0};
  const bars=[];let previous=-1,invalidIndices=0,invalidBars=0;
  for(let j=0;j<lengths[0];j++){
    const ix=doc.i[j];
    if(!Number.isInteger(ix)||ix<0||ix>=dates.length||ix<=previous||typeof dates[ix]!=="string"){invalidIndices++;continue;}
    previous=ix;
    const bar={date:dates[ix],high:doc.h[j],low:doc.l[j],close:doc.c[j],volume:doc.v[j]};
    if(![bar.high,bar.low,bar.close].every(finite)||bar.high<=0||bar.low<=0||bar.close<=0||bar.high<bar.low||bar.close>bar.high||bar.close<bar.low||!(bar.volume===null||bar.volume===undefined||(finite(bar.volume)&&bar.volume>=0))){invalidBars++;continue;}
    bars.push(bar);
  }
  return {valid:invalidIndices===0&&invalidBars===0,bars,rawBars:lengths[0],invalidIndices,invalidBars,reason:invalidIndices?"invalid_indices":invalidBars?"invalid_ohlcv":null};
}

function eventMap(exclusions){
  const map=new Map();
  for(const event of exclusions?.events||[]){
    if(!event?.ticker||!event?.from||!event?.to)continue;
    if(!map.has(event.ticker))map.set(event.ticker,[]);
    map.get(event.ticker).push({...event,hard:event.classification==="reported_final_delisting"});
  }
  return map;
}

export function buildTechnicalFactorStudy(index,documents,exclusions={},{
  horizons=[1,5,20,60,120,250],minimumBars=200
}={}){
  const names=Array.isArray(index?.tickers)?index.tickers:Object.keys(index?.tickers||documents||{});
  const byTickerEvents=eventMap(exclusions);
  const featureNames=["rsi14","adx14","diSpread14","cci20","relativeVolume30","distanceSma20Pct","distanceSma50Pct","distanceSma200Pct","atr14Pct","atr10To50","momentum20Pct"];
  const observations=[];
  const audit={tickersExpected:names.length,tickerFilesLoaded:0,missingFiles:0,blockedTickers:0,shortHistoryTickers:0,usableTickers:0,totalValidBars:0,invalidIndices:0,invalidBars:0,observations:0,hardExcludedPaths:Object.fromEntries(horizons.map(h=>[String(h),0])),eventQuarantinedPaths:Object.fromEntries(horizons.map(h=>[String(h),0]))};

  for(const ticker of names){
    const doc=documents?.[ticker];
    if(!doc){audit.missingFiles++;continue;}
    audit.tickerFilesLoaded++;
    const normalized=normalizeTicker(index,doc);
    audit.invalidIndices+=normalized.invalidIndices||0;
    audit.invalidBars+=normalized.invalidBars||0;
    if(!normalized.valid){audit.blockedTickers++;continue;}
    const bars=normalized.bars;
    if(bars.length<minimumBars){audit.shortHistoryTickers++;continue;}
    const validation=engine.validateBars(bars);
    if(!validation.valid){audit.blockedTickers++;continue;}
    audit.usableTickers++;audit.totalValidBars+=bars.length;

    const calculated=engine.calculate(bars,{smaPeriods:[20,50,200],rsiPeriod:14,atrPeriod:14,adxPeriod:14,cciPeriod:20,relativeVolumePeriod:30});
    const atr10=engine.atr(bars,10),atr50=engine.atr(bars,50);
    const tickerEvents=byTickerEvents.get(ticker)||[];
    const firstEligible=minimumBars-1;

    for(let i=firstEligible;i<bars.length;i++){
      const bar=bars[i],row=calculated.rows[i];
      const sma20=row.sma["20"],sma50=row.sma["50"],sma200=row.sma["200"];
      const feature={
        rsi14:row.rsi,
        adx14:row.adx,
        diSpread14:row.plusDI===null||row.minusDI===null?null:row.plusDI-row.minusDI,
        cci20:row.cci,
        relativeVolume30:row.relativeVolume,
        distanceSma20Pct:sma20===null?null:(bar.close/sma20-1)*100,
        distanceSma50Pct:sma50===null?null:(bar.close/sma50-1)*100,
        distanceSma200Pct:sma200===null?null:(bar.close/sma200-1)*100,
        atr14Pct:row.atr===null?null:row.atr/bar.close*100,
        atr10To50:atr10[i]===null||atr50[i]===null||atr50[i]===0?null:atr10[i]/atr50[i],
        momentum20Pct:i<20?null:(bar.close/bars[i-20].close-1)*100
      };
      const hardAtSignal=tickerEvents.some(e=>e.hard&&inRange(bar.date,e));
      const returns={},hardPath={},eventPath={},nonOverlap={};
      for(const h of horizons){
        const endIndex=i+h;
        if(endIndex>=bars.length){returns[h]=null;hardPath[h]=false;eventPath[h]=false;nonOverlap[h]=false;continue;}
        const endDate=bars[endIndex].date;
        const hard=tickerEvents.some(e=>e.hard&&overlaps(bar.date,endDate,e));
        const soft=tickerEvents.some(e=>!e.hard&&overlaps(bar.date,endDate,e));
        hardPath[h]=hard||hardAtSignal;
        eventPath[h]=soft;
        nonOverlap[h]=((i-firstEligible)%(h+1))===0;
        returns[h]=(bars[endIndex].close/bar.close-1)*100;
        if(hardPath[h])audit.hardExcludedPaths[String(h)]++;
        if(soft)audit.eventQuarantinedPaths[String(h)]++;
      }
      observations.push({ticker,date:bar.date,year:Number(bar.date.slice(0,4)),barIndex:i,feature,returns,hardPath,eventPath,nonOverlap});
    }
  }
  audit.observations=observations.length;

  const results=[];
  for(const horizon of horizons){
    const horizonRows=observations.filter(r=>finite(r.returns[horizon])&&!r.hardPath[horizon]);
    const train=horizonRows.filter(r=>r.year>=2019&&r.year<=2022&&Number(r.date.slice(0,4))===Number(barsEndYear(r,horizon,observations))?true:true);
    // Label windows must end inside the same partition; a training label may not cross into validation.
    const splitRows={
      train:train.filter(r=>exitYear(r,horizon,observations)<=2022),
      validation:horizonRows.filter(r=>r.year===2023&&exitYear(r,horizon,observations)<=2023),
      holdout:horizonRows.filter(r=>r.year>=2024&&r.year<=2026&&exitYear(r,horizon,observations)<=2026)
    };
    for(const featureName of featureNames){
      const trainValues=splitRows.train.map(r=>r.feature[featureName]).filter(finite);
      const cuts=[.2,.4,.6,.8].map(q=>quantile(trainValues,q));
      const bucket=r=>{
        const value=r.feature[featureName];
        if(!finite(value)||cuts.some(v=>v===null))return -1;
        for(let k=0;k<cuts.length;k++)if(value<=cuts[k])return k;
        return 4;
      };
      const summarize=rows=>{
        const eligible=rows.filter(r=>bucket(r)>=0);
        const bins=Array.from({length:5},(_,k)=>stats(eligible.filter(r=>bucket(r)===k),horizon));
        return {overall:stats(eligible,horizon),quintiles:bins,topMinusBottomMeanPct:bins[4].meanPct===null||bins[0].meanPct===null?null:round(bins[4].meanPct-bins[0].meanPct,4)};
      };
      const holdout=splitRows.holdout;
      const holdoutNonOverlap=holdout.filter(r=>r.nonOverlap[horizon]);
      const holdoutEventQuarantined=holdout.filter(r=>!r.eventPath[horizon]);
      const annual={};
      for(const year of [2024,2025,2026]){
        const rows=holdout.filter(r=>r.year===year);
        annual[year]=summarize(rows);
      }
      results.push({
        horizonTickerBars:horizon,feature:featureName,
        trainingCutoffs:cuts.map(v=>round(v,8)),
        training:summarize(splitRows.train),
        validation:summarize(splitRows.validation),
        holdout:summarize(holdout),
        holdoutNonOverlapping:summarize(holdoutNonOverlap),
        holdoutEventQuarantined:summarize(holdoutEventQuarantined),
        holdoutAnnual:annual
      });
    }
  }
  const rankingByHorizon={};
  for(const h of horizons){
    rankingByHorizon[h]=results.filter(r=>r.horizonTickerBars===h).sort((a,b)=>(b.training.topMinusBottomMeanPct??-Infinity)-(a.training.topMinusBottomMeanPct??-Infinity)).map((r,i)=>({
      trainingRank:i+1,feature:r.feature,trainingSpreadPct:r.training.topMinusBottomMeanPct,
      validationSpreadPct:r.validation.topMinusBottomMeanPct,holdoutSpreadPct:r.holdout.topMinusBottomMeanPct,
      holdoutNonOverlappingSpreadPct:r.holdoutNonOverlapping.topMinusBottomMeanPct,
      holdoutEventQuarantinedSpreadPct:r.holdoutEventQuarantined.topMinusBottomMeanPct
    }));
  }
  return {
    schema_version:1,status:"exploratory_multihorizon_factor_study_not_validated",
    generated_at:new Date().toISOString(),asof:index?.asof||index?.dates?.at(-1)||null,
    dataset:{source_repository:"sayedyehia1994-collab/egx-screener-site",dateRange:{from:index?.dates?.[0]||null,to:index?.dates?.at(-1)||null},openFieldUsed:false,zeroVolumeBarsRetained:true},
    protocol:{
      horizonsTickerTradedBars:horizons,minimumBars:minimumBars,
      features:featureNames,
      partitions:{development:"signal years 2019-2022; labels must end by 2022-12-31",validation:"signal year 2023; labels must end by 2023-12-31",holdout:"signal years 2024-2026; labels must end by 2026-12-31"},
      binning:"quintile cutoffs estimated on development observations only, separately per horizon and feature; frozen for validation and holdout",
      nonOverlap:"holdout sensitivity sample selects one signal every horizon+1 ticker bars per ticker",
      outcome:"gross close-to-close price return over future ticker-traded bars; not an executable trade simulation",
      eventPolicy:"reported-final-delisting windows are hard exclusions; other registered event windows are retained in baseline and removed only in event-quarantined sensitivity",
      transactionCosts:"not deducted; no execution/open-price claim",
      productionEligibility:"always false"
    },
    exclusions:{eventsLoaded:(exclusions?.events||[]).length,hardEvents:(exclusions?.events||[]).filter(e=>e.classification==="reported_final_delisting").length},
    audit,results,rankingByHorizon,
    limitations:[
      "Current surviving ticker universe is not point-in-time and retains survivorship bias.",
      "Historical price adjustment and corporate-action basis are not certified.",
      "Data redistribution/licensing rights are not certified by this research run.",
      "Outcomes are close-to-close descriptive returns over ticker-traded bars, not executable strategy returns.",
      "No brokerage, slippage, market impact or liquidity execution costs are included.",
      "Factor rankings are discovery diagnostics; no multiple-testing correction or independent second holdout is applied.",
      "Event quarantines are sensitivity controls, not official corporate-action adjustments.",
      "A positive factor spread does not authorize a BUY decision or establish a profitable strategy."
    ]
  };
}

function barsEndYear(row,horizon,allRows){
  const next=allRows.find(r=>r.ticker===row.ticker&&r.barIndex===row.barIndex+horizon);
  return next?.year??9999;
}
function exitYear(row,horizon,allRows){return barsEndYear(row,horizon,allRows);}

async function main(){
  const args=process.argv.slice(2),value=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
  const inputDir=resolve(value("--input-dir","../egx-screener-site"));
  const exclusionsPath=resolve(value("--exclusions","data/reference/research-exclusion-events.json"));
  const out=resolve(value("--out","/tmp/egx-technical-factor-lab.json"));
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
  const exclusions=JSON.parse(await readFile(exclusionsPath,"utf8"));
  const report=buildTechnicalFactorStudy(index,documents,exclusions);
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({out,status:report.status,dataset:report.dataset,audit:report.audit,exclusions:report.exclusions,rankingByHorizon:report.rankingByHorizon},null,2));
}
if(process.argv[1]&&new URL(import.meta.url).pathname===resolve(process.argv[1]))main().catch(error=>{console.error(error);process.exitCode=1;});
