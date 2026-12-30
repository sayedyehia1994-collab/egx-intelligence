import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import "../assets/technical-engine.js";
import { assertHistoricalResearchProcessingAllowed } from "./evaluate-historical-research-source-permissions.mjs";

const engine=globalThis.EGXTechnicalEngine;
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const num=v=>v===null||v===undefined||v===""?null:(Number.isFinite(Number(v))?Number(v):null);
const quantile=(values,q)=>{if(!values.length)return null;const a=[...values].sort((x,y)=>x-y),p=(a.length-1)*q,lo=Math.floor(p),hi=Math.ceil(p);return a[lo]+(a[hi]-a[lo])*(p-lo);};
const round=(v,n=6)=>finite(v)?Number(v.toFixed(n)):null;

// A conservative sensitivity cohort to reduce warm-up and sparse-history effects.
// Limits are anchored to the full-universe lookback audit's approximate 95th percentiles.
const LONG_HISTORY_POLICY={minimumBars:200,lookbackBars:200,maxCalendarSpanDays:450,maxInterbarGapDays:20};
function assessLongHistory(bars){
  if(bars.length<LONG_HISTORY_POLICY.minimumBars)return {eligible:false,reason:"insufficient_history",bars:bars.length};
  const window=bars.slice(-LONG_HISTORY_POLICY.lookbackBars);
  const spanDays=(Date.parse(window.at(-1).date+"T00:00:00Z")-Date.parse(window[0].date+"T00:00:00Z"))/86400000;
  let maxInterbarGapDays=0;
  for(let i=1;i<window.length;i++){
    const gap=(Date.parse(window[i].date+"T00:00:00Z")-Date.parse(window[i-1].date+"T00:00:00Z"))/86400000;
    maxInterbarGapDays=Math.max(maxInterbarGapDays,gap);
  }
  if(spanDays>LONG_HISTORY_POLICY.maxCalendarSpanDays)return {eligible:false,reason:"calendar_span_exceeded",bars:bars.length,spanDays,maxInterbarGapDays};
  if(maxInterbarGapDays>LONG_HISTORY_POLICY.maxInterbarGapDays)return {eligible:false,reason:"interbar_gap_exceeded",bars:bars.length,spanDays,maxInterbarGapDays};
  return {eligible:true,reason:null,bars:bars.length,spanDays,maxInterbarGapDays};
}

function summarizePairs(pairs){
  const signed=pairs.map(x=>x.engine-x.source),absolute=signed.map(Math.abs),source=pairs.map(x=>x.source),derived=pairs.map(x=>x.engine);
  const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
  let correlation=null;
  if(pairs.length>1){
    const sm=mean(source),dm=mean(derived);
    const covariance=mean(source.map((v,i)=>(v-sm)*(derived[i]-dm)));
    const sv=Math.sqrt(mean(source.map(v=>(v-sm)**2))),dv=Math.sqrt(mean(derived.map(v=>(v-dm)**2)));
    correlation=sv&&dv?covariance/(sv*dv):null;
  }
  const sorted=[...pairs].sort((a,b)=>Math.abs(b.engine-b.source)-Math.abs(a.engine-a.source));
  return {
    n:pairs.length,mae:round(mean(absolute),6),medianAbsError:round(quantile(absolute,.5),6),
    p90AbsError:round(quantile(absolute,.9),6),maxAbsError:round(absolute.length?Math.max(...absolute):null,6),
    meanSignedError:round(mean(signed),6),correlation:round(correlation,6),
    largestDifferences:sorted.slice(0,10).map(x=>({ticker:x.ticker,source:round(x.source,6),engine:round(x.engine,6),signedError:round(x.engine-x.source,6)}))
  };
}

function normalizeBars(index,doc){
  const keys=["i","h","l","c","v"],lengths=keys.map(k=>Array.isArray(doc?.[k])?doc[k].length:-1);
  if(lengths.some(n=>n<0)||new Set(lengths).size!==1)return {valid:false,reason:"array_length_mismatch",bars:[]};
  const bars=[];let previous=-1,invalidIndices=0,invalidBars=0;
  for(let j=0;j<lengths[0];j++){
    const ix=doc.i[j];
    if(!Number.isInteger(ix)||ix<0||ix>=index.dates.length||ix<=previous){invalidIndices++;continue;}
    previous=ix;
    const bar={date:index.dates[ix],index:ix,high:doc.h[j],low:doc.l[j],close:doc.c[j],volume:doc.v[j]};
    if(![bar.high,bar.low,bar.close].every(finite)||bar.high<=0||bar.low<=0||bar.close<=0||bar.high<bar.low||bar.close>bar.high||bar.close<bar.low||!(bar.volume===null||bar.volume===undefined||(finite(bar.volume)&&bar.volume>=0))){invalidBars++;continue;}
    bars.push(bar);
  }
  return {valid:invalidIndices===0&&invalidBars===0,bars,invalidIndices,invalidBars,reason:invalidIndices?"invalid_indices":invalidBars?"invalid_ohlcv":null};
}

export function buildTechnicalParityAudit(index,documents,screener,{priceToleranceAbs=0.01,priceToleranceRel=0.0001}={}){
  const fields=screener?.fields||[],fieldIndex=Object.fromEntries(fields.map((f,i)=>[f,i]));
  const required=["ticker","price","sma20","sma50","sma200","rsi","adx","relvol"];
  const missingFields=required.filter(f=>fieldIndex[f]===undefined);
  if(missingFields.length)throw new Error("screener snapshot missing required fields: "+missingFields.join(","));
  const metricPairs={sma20:[],sma50:[],sma200:[],rsi14:[],adx14:[],relativeVolume30:[]};
  const longHistoryMetricPairs={sma20:[],sma50:[],sma200:[],rsi14:[],adx14:[],relativeVolume30:[]};
  const longHistoryCounts={eligibleHistories:0,insufficientHistory:0,calendarSpanExceeded:0,interbarGapExceeded:0};
  const diagnostics=[];
  const totals={screenerRows:screener.rows?.length||0,missingFiles:0,blockedHistories:0,staleHistories:0,sameAsOf:0,missingSourcePrices:0,priceMatched:0,priceMismatched:0,engineCalculationBlocked:0};
  const sessionDate=screener.session_date||String(screener.asof||"").slice(0,10);
  const chartAsOf=index.asof||index.dates?.at(-1)||null;
  for(const sourceRow of screener.rows||[]){
    const ticker=String(sourceRow[fieldIndex.ticker]??"");
    const doc=documents?.[ticker];
    if(!doc){totals.missingFiles++;diagnostics.push({ticker,status:"missing_chart_history"});continue;}
    const normalized=normalizeBars(index,doc);
    if(!normalized.valid||!normalized.bars.length){
      totals.blockedHistories++;diagnostics.push({ticker,status:"blocked_history",reason:normalized.reason,invalidIndices:normalized.invalidIndices,invalidBars:normalized.invalidBars});continue;
    }
    const bars=normalized.bars,latest=bars.at(-1);
    const validation=engine.validateBars(bars);
    if(!validation.valid){
      totals.engineCalculationBlocked++;diagnostics.push({ticker,status:"engine_validation_blocked",errors:validation.errors.slice(0,10)});continue;
    }
    if(latest.date!==sessionDate){
      totals.staleHistories++;diagnostics.push({ticker,status:"not_same_session",lastDate:latest.date,requiredSession:sessionDate,missingIndexedSessions:index.dates.length-1-latest.index});continue;
    }
    totals.sameAsOf++;
    const sourcePrice=num(sourceRow[fieldIndex.price]);
    if(sourcePrice===null){totals.missingSourcePrices++;diagnostics.push({ticker,status:"missing_source_price",lastDate:latest.date});continue;}
    const tolerance=Math.max(priceToleranceAbs,Math.abs(sourcePrice)*priceToleranceRel);
    const priceError=latest.close-sourcePrice;
    if(Math.abs(priceError)>tolerance){
      totals.priceMismatched++;diagnostics.push({ticker,status:"price_basis_or_source_mismatch",lastDate:latest.date,sourcePrice,chartClose:latest.close,priceError,tolerance});continue;
    }
    totals.priceMatched++;
    const historyQuality=assessLongHistory(bars);
    if(historyQuality.eligible)longHistoryCounts.eligibleHistories++;
    else longHistoryCounts[historyQuality.reason==="insufficient_history"?"insufficientHistory":historyQuality.reason==="calendar_span_exceeded"?"calendarSpanExceeded":"interbarGapExceeded"]++;
    const result=engine.calculate(bars,{smaPeriods:[20,50,200],rsiPeriod:14,atrPeriod:14,adxPeriod:14,cciPeriod:20,relativeVolumePeriod:30});
    const row=result.rows.at(-1);
    const values={sma20:row.sma["20"],sma50:row.sma["50"],sma200:row.sma["200"],rsi14:row.rsi,adx14:row.adx,relativeVolume30:row.relativeVolume};
    const sourceValues={sma20:num(sourceRow[fieldIndex.sma20]),sma50:num(sourceRow[fieldIndex.sma50]),sma200:num(sourceRow[fieldIndex.sma200]),rsi14:num(sourceRow[fieldIndex.rsi]),adx14:num(sourceRow[fieldIndex.adx]),relativeVolume30:num(sourceRow[fieldIndex.relvol])};
    for(const key of Object.keys(metricPairs)){
      if(finite(values[key])&&finite(sourceValues[key])){
        const pair={ticker,source:sourceValues[key],engine:values[key]};
        metricPairs[key].push(pair);
        if(historyQuality.eligible)longHistoryMetricPairs[key].push(pair);
      }
    }
    diagnostics.push({ticker,status:"price_matched_same_session",lastDate:latest.date,longHistoryQuality:historyQuality,priceError:round(priceError,6)});
  }
  return {
    schema_version:1,status:"research_only_reference_comparison_not_formula_certification",
    source:{screener:screener.source||null,market:screener.market||null,currency:screener.currency||null,sessionDate,asof:screener.asof||null,chartArchiveAsOf:chartAsOf,indexDates:index.dates?.length||0,indexTickers:index.tickers?.length||0},
    method:{comparisonCohort:"only same-session ticker histories whose latest chart close matches the scanner price within the configured tolerance",priceToleranceAbs:priceToleranceAbs,priceToleranceRel:priceToleranceRel,indicators:{sma20:"20-bar arithmetic close mean",sma50:"50-bar arithmetic close mean",sma200:"200-bar arithmetic close mean",rsi14:"Wilder RSI 14",adx14:"Wilder ADX 14",relativeVolume30:"current volume / preceding 30 completed bars"},policy:"Do not tune independent formulas to imported values; mismatches are diagnostics, not automatic failures."},
    totals,metricStats:Object.fromEntries(Object.entries(metricPairs).map(([k,v])=>[k,summarizePairs(v)])),
    longHistoryCohort:{policy:LONG_HISTORY_POLICY,counts:{priceMatchedHistories:totals.priceMatched,...longHistoryCounts},metricStats:Object.fromEntries(Object.entries(longHistoryMetricPairs).map(([k,v])=>[k,summarizePairs(v)]))},
    diagnostics
  };
}

async function main(){
  await assertHistoricalResearchProcessingAllowed();
  const args=process.argv.slice(2),value=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
  const inputDir=resolve(value("--input-dir","../egx-screener-site"));
  const out=resolve(value("--out","/tmp/egx-technical-parity-audit.json"));
  const index=JSON.parse(await readFile(join(inputDir,"chart-data-index.json"),"utf8"));
  const screener=JSON.parse(await readFile(join(inputDir,"screener.json"),"utf8"));
  const names=[...new Set((screener.rows||[]).map(row=>String(row[(screener.fields||[]).indexOf("ticker")]||"")).filter(Boolean))];
  const documents={};
  for(let start=0;start<names.length;start+=20){
    const batch=await Promise.all(names.slice(start,start+20).map(async ticker=>{
      try{return [ticker,JSON.parse(await readFile(join(inputDir,"chart-data",ticker+".json"),"utf8"))];}
      catch{return [ticker,null];}
    }));
    for(const [ticker,doc] of batch)documents[ticker]=doc;
  }
  const report=buildTechnicalParityAudit(index,documents,screener);
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({out,source:report.source,totals:report.totals,metricStats:report.metricStats},null,2));
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))main().catch(error=>{console.error(error);process.exitCode=1;});
