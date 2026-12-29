import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import "../assets/technical-engine.js";

const engine=globalThis.EGXTechnicalEngine;
if(!engine)throw new Error("EGXTechnicalEngine was not loaded");
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const round=(v,n=6)=>finite(v)?Number(v.toFixed(n)):null;
const SOURCE_VALUES=new Set(["exchange","mubasher","session","unknown"]);

export function buildTechnicalEngineAudit(index,documents,{maxGapSessions=5,approvedSources=[]}={}){
  const admittedSources=new Set(approvedSources.filter(source=>SOURCE_VALUES.has(source)&&source!=="unknown"));
  const dates=Array.isArray(index?.dates)?index.dates:[];
  const names=Array.isArray(index?.tickers)?index.tickers:Object.keys(index?.tickers||documents||{});
  const tickers={};
  const totals={expected:names.length,loaded:0,missingFiles:0,blocked:0,review:0,pass:0,totalBars:0,invalidBars:0,arrayLengthMismatches:0,invalidIndices:0,sourceExcludedBars:0,unknownSourceBars:0};
  const metricCoverage={sma20:0,sma50:0,sma200:0,rsi14:0,atr10:0,atr14:0,atr50:0,plusDI14:0,minusDI14:0,adx14:0,cci20:0,relativeVolume30:0};

  for(const ticker of names){
    const doc=documents?.[ticker];
    if(!doc){
      totals.missingFiles++;totals.blocked++;
      tickers[ticker]={status:"blocked",calculationStatus:"unavailable",bars:0,reasons:["ticker history file missing"]};
      continue;
    }
    totals.loaded++;
    const keys=["i","h","l","c","v"];
    const lengths=keys.map(k=>Array.isArray(doc[k])?doc[k].length:-1);
    if(lengths.some(n=>n<0)||new Set(lengths).size!==1){
      totals.arrayLengthMismatches++;totals.blocked++;
      tickers[ticker]={status:"blocked",calculationStatus:"blocked",bars:0,arrayLengthMismatch:true,reasons:["i/h/l/c/v arrays missing or unequal in length"]};
      continue;
    }
    const sources=doc.s===undefined?Array(lengths[0]).fill("unknown"):doc.s;
    if(!Array.isArray(sources)||sources.length!==lengths[0]||sources.some(source=>!SOURCE_VALUES.has(source))){
      totals.arrayLengthMismatches++;totals.blocked++;
      tickers[ticker]={status:"blocked",calculationStatus:"blocked",bars:0,sourceArrayInvalid:true,reasons:["source provenance array is missing, malformed, or not aligned with OHLCV"]};
      continue;
    }
    const sourceCounts={};
    for(const source of sources)sourceCounts[source]=(sourceCounts[source]||0)+1;
    const bars=[],invalidSamples=[];let invalidBars=0,invalidIndices=0,previousIndex=-1,maxMissingIndexSessions=0,sourceExcludedBars=0;
    const gaps=[];
    for(let j=0;j<lengths[0];j++){
      const source=sources[j];
      if(!admittedSources.has(source)){
        sourceExcludedBars++;
        if(source==="unknown")totals.unknownSourceBars++;
        continue;
      }
      const idx=doc.i[j];
      if(!Number.isInteger(idx)||idx<0||idx>=dates.length||idx<=previousIndex||typeof dates[idx]!=="string"){
        invalidIndices++;continue;
      }
      if(previousIndex>=0){
        const gap=idx-previousIndex-1;
        gaps.push(gap);maxMissingIndexSessions=Math.max(maxMissingIndexSessions,gap);
      }
      previousIndex=idx;
      const bar={date:dates[idx],high:doc.h[j],low:doc.l[j],close:doc.c[j],volume:doc.v[j],source};
      const invalidReasons=[];
      if(![bar.high,bar.low,bar.close].every(finite)||bar.high<=0||bar.low<=0||bar.close<=0)invalidReasons.push("nonpositive_or_nonfinite_ohlc");
      if(finite(bar.high)&&finite(bar.low)&&finite(bar.close)&&(bar.high<bar.low||bar.close>bar.high||bar.close<bar.low))invalidReasons.push("inconsistent_ohlc");
      if(!(bar.volume===null||bar.volume===undefined||(finite(bar.volume)&&bar.volume>=0)))invalidReasons.push("invalid_volume");
      if(invalidReasons.length){
        invalidBars++;
        if(invalidSamples.length<10)invalidSamples.push({row:j,index:idx,date:bar.date,high:bar.high,low:bar.low,close:bar.close,volume:bar.volume,reasons:invalidReasons});
        continue;
      }
      bars.push(bar);
    }
    totals.invalidBars+=invalidBars;totals.invalidIndices+=invalidIndices;totals.sourceExcludedBars+=sourceExcludedBars;
    const reasons=[];
    if(sourceExcludedBars)reasons.push("bars from unapproved or unknown sources were excluded");
    if(!bars.length)reasons.push("no bars belong to an explicitly approved source");
    if(invalidIndices)reasons.push("invalid, duplicate or out-of-order ticker date indices");
    if(invalidBars)reasons.push("invalid OHLCV observations");
    const validation=bars.length?engine.validateBars(bars):{valid:false,warnings:[]};
    if(!validation.valid&&bars.length)reasons.push("technical engine rejected normalized bar chronology or OHLCV");
    const hardBlocked=invalidIndices>0||invalidBars>0||!validation.valid||bars.length===0;
    if(hardBlocked){
      totals.blocked++;
      tickers[ticker]={status:"blocked",calculationStatus:bars.length?"blocked":"withheld",bars:bars.length,sourceCounts,approvedSources:[...admittedSources].sort(),sourceExcludedBars,firstDate:bars[0]?.date??null,lastDate:bars.at(-1)?.date??null,invalidBars,invalidIndices,invalidSamples,maxMissingIndexSessions,validation,reasons};
      continue;
    }
    const result=engine.calculate(bars,{smaPeriods:[20,50,200],rsiPeriod:14,atrPeriod:14,adxPeriod:14,cciPeriod:20,relativeVolumePeriod:30});
    const atr10=engine.atr(bars,10),atr50=engine.atr(bars,50);
    const last=result.rows.at(-1);
    const coverage={
      sma20:result.rows.filter(r=>r.sma["20"]!==null).length,
      sma50:result.rows.filter(r=>r.sma["50"]!==null).length,
      sma200:result.rows.filter(r=>r.sma["200"]!==null).length,
      rsi14:result.rows.filter(r=>r.rsi!==null).length,
      atr10:atr10.filter(v=>v!==null).length,
      atr14:result.rows.filter(r=>r.atr!==null).length,
      atr50:atr50.filter(v=>v!==null).length,
      plusDI14:result.rows.filter(r=>r.plusDI!==null).length,
      minusDI14:result.rows.filter(r=>r.minusDI!==null).length,
      adx14:result.rows.filter(r=>r.adx!==null).length,
      cci20:result.rows.filter(r=>r.cci!==null).length,
      relativeVolume30:result.rows.filter(r=>r.relativeVolume!==null).length
    };
    for(const [key,value] of Object.entries(coverage))metricCoverage[key]+=value>0?1:0;
    const shortHistory=bars.length<200;
    const review=shortHistory||maxMissingIndexSessions>maxGapSessions;
    const status=review?"review":"pass";
    totals[status]++;
    totals.totalBars+=bars.length;
    tickers[ticker]={
      status,calculationStatus:"research_only",
      bars:bars.length,sourceCounts,approvedSources:[...admittedSources].sort(),sourceExcludedBars,firstDate:bars[0]?.date??null,lastDate:bars.at(-1)?.date??null,
      zeroVolumeBars:bars.filter(b=>b.volume===0).length,
      maxMissingIndexSessions,meanMissingIndexSessions:gaps.length?round(gaps.reduce((a,b)=>a+b,0)/gaps.length,2):0,
      coverage,
      latest:{
        date:last.date,
        sma20:round(last.sma["20"]),sma50:round(last.sma["50"]),sma200:round(last.sma["200"]),
        rsi14:round(last.rsi),atr10:round(atr10.at(-1)),atr14:round(last.atr),atr50:round(atr50.at(-1)),
        plusDI14:round(last.plusDI),minusDI14:round(last.minusDI),adx14:round(last.adx),
        cci20:round(last.cci),relativeVolume30:round(last.relativeVolume)
      },
      warnings:[...(shortHistory?["less than 200 observed bars; long moving average unavailable"]:[]),...(maxMissingIndexSessions>maxGapSessions?["ticker has a gap exceeding the configured indexed exchange-session threshold"]:[]),...validation.warnings.map(w=>w.code)]
    };
  }
  return {
    schema_version:1,status:"research_only_not_production_approved",
    generated_at:new Date().toISOString(),asof:index?.asof||dates.at(-1)||null,
    source:{repository:"sayedyehia1994-collab/egx-screener-site",dataset:"chart-data-index.json + chart-data/*.json",open_field_used:false,provenance_field:"s",approved_sources:[...admittedSources].sort(),source_admission:"explicit_source_allowlist; unknown and unapproved bars excluded",rights_verified:false,corporate_action_basis_verified:false,ticker_identity_verified:false},
    policy:{zeroVolumeBars:"retained_as_valid_observations",missingTickerFiles:"blocked",invalidBars:"blocked_not_silently_dropped",missingSourceProvenance:"unknown_and_excluded",unapprovedSources:"excluded_before_indicator_calculation",calendarGaps:"reported_not_synthesized",shortHistory:"review_and_null_warmup",tradeEligibility:"always_false"},
    totals,metricTickerCoverage:metricCoverage,tickers
  };
}

async function main(){
  const args=process.argv.slice(2),value=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
  const inputDir=resolve(value("--input-dir","../egx-screener-site"));
  const out=resolve(value("--out","/tmp/egx-technical-engine-audit.json"));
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
  const approvedSources=value("--approved-sources","").split(",").map(source=>source.trim()).filter(Boolean);
  const report=buildTechnicalEngineAudit(index,documents,{approvedSources});
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({out,asof:report.asof,totals:report.totals,metricTickerCoverage:report.metricTickerCoverage,global:report.source},null,2));
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))main().catch(error=>{console.error(error);process.exitCode=1;});
