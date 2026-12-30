import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import "../assets/backtest-engine.js";
import { assertHistoricalResearchProcessingAllowed } from "./evaluate-historical-research-source-permissions.mjs";

const engine=globalThis.EGXBacktestEngine;
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const pct=(n,d)=>d?Number((100*n/d).toFixed(2)):null;
const avg=a=>a.length?Number((a.reduce((s,x)=>s+x,0)/a.length).toFixed(4)):null;

export function normalizeSeries(index,doc){
  const dates=index?.dates||[];
  const audit={rawBars:0,usableBars:0,zeroVolumeBars:0,invalidBars:0,invalidIndices:0,arrayLengthMismatch:false};
  const bars=[];
  const arrays=["i","o","h","l","c","v"];
  const lengths=arrays.map(k=>Array.isArray(doc?.[k])?doc[k].length:-1);
  if(lengths.some(x=>x<0)||new Set(lengths).size!==1){audit.arrayLengthMismatch=true;return {bars,audit};}
  audit.rawBars=lengths[0];
  let previousIndex=-1;
  const seenDates=new Set();
  for(let k=0;k<lengths[0];k++){
    const ix=doc.i[k],date=dates[ix],high=doc.h[k],low=doc.l[k],close=doc.c[k],volume=doc.v[k];
    if(!Number.isInteger(ix)||ix<0||ix>=dates.length||ix<=previousIndex||typeof date!=="string"||seenDates.has(date)){audit.invalidIndices++;continue;}
    previousIndex=ix;seenDates.add(date);
    if(![high,low,close,volume].every(finite)||close<=0||volume<0||high<low||close>high+0.015||close<low-0.015){audit.invalidBars++;continue;}
    if(volume===0){audit.zeroVolumeBars++;continue;}
    bars.push({date,open:doc.o[k],openBasis:"previous_close",high,low,close,volume});
  }
  audit.usableBars=bars.length;
  return {bars,audit};
}

function sma(bars,end,period){
  if(end+1<period)return null;
  let sum=0;
  for(let i=end-period+1;i<=end;i++)sum+=bars[i].close;
  return sum/period;
}
function rsi(bars,end,period=14){
  if(end<period)return null;
  let gains=0,losses=0;
  for(let i=end-period+1;i<=end;i++){
    const change=bars[i].close-bars[i-1].close;
    if(change>0)gains+=change;else losses-=change;
  }
  if(losses===0)return 100;
  return 100-100/(1+(gains/period)/(losses/period));
}
export function generateSignals(bars,ticker,highWindow=252){
  const signals=[];
  for(let i=highWindow-1;i<bars.length-1;i++){
    const ma50=sma(bars,i,50),ma200=sma(bars,i,200),momentum=rsi(bars,i,14);
    let high252=0;
    for(let j=i-highWindow+1;j<=i;j++)high252=Math.max(high252,bars[j].close);
    const close=bars[i].close;
    if(close>ma50&&ma50>ma200&&momentum>=45&&momentum<=70&&close>=0.9*high252){
      signals.push({ticker,index:i});
    }
  }
  return signals;
}
function summarize(trades,targetPct,horizon){
  const n=trades.length,wins=trades.filter(t=>t.priceReturnPct>0).length;
  const returns=trades.map(t=>t.priceReturnPct);
  const byYear={};
  for(const t of trades)(byYear[t.year]??=[]).push(t.priceReturnPct);
  const yearly=Object.fromEntries(Object.entries(byYear).sort(([a],[b])=>a.localeCompare(b)).map(([year,values])=>{
    const positive=values.filter(x=>x>0).length;
    return [year,{sampleSize:values.length,positiveReturnRatePct:pct(positive,values.length),averagePriceReturnPct:avg(values)}];
  }));
  return {targetPct,stopPct:2,horizonTickerTradingBars:horizon,sampleSize:n,positiveReturnCount:wins,positiveReturnRatePct:pct(wins,n),targetHitRatePct:pct(trades.filter(t=>t.outcome==="target").length,n),stopFirstRatePct:pct(trades.filter(t=>t.stopFirst).length,n),averagePriceReturnPct:avg(returns),yearly};
}
export function runPrototype(index,seriesDocs,{highWindow=252}={}){
  if(!engine?.evaluate)throw new Error("Historical backtest engine is not loaded");
  const names=Array.isArray(index?.tickers)?index.tickers:Object.values(index?.tickers||{});
  const tickers={},audit={tickerFilesExpected:names.length,tickerFilesLoaded:0,tickerFilesMissing:0,tickersWithLookbackBars:0,rawBars:0,usableBars:0,zeroVolumeBars:0,invalidBars:0,invalidIndices:0,arrayLengthMismatches:0};
  for(const ticker of names){
    const doc=seriesDocs[ticker];
    if(!doc){audit.tickerFilesMissing++;continue;}
    audit.tickerFilesLoaded++;
    const normalized=normalizeSeries(index,doc);
    tickers[ticker]=normalized.bars;
    for(const key of ["rawBars","usableBars","zeroVolumeBars","invalidBars","invalidIndices"])audit[key]+=normalized.audit[key];
    if(normalized.audit.arrayLengthMismatch)audit.arrayLengthMismatches++;
    if(normalized.bars.length>=highWindow+1)audit.tickersWithLookbackBars++;
  }
  const configurations=[];
  for(const targetPct of [2,3])for(const horizon of [2,3,4,5]){
    const trades=[];
    for(const [ticker,bars] of Object.entries(tickers)){
      if(bars.length<highWindow+1)continue;
      const signals=generateSignals(bars,ticker,highWindow);
      const measured=engine.evaluate({bars,signals,horizon,targetPct,stopPct:2,entryMode:"next_close",onePositionPerTicker:true});
      for(const row of measured.results){
        trades.push({...row,signalDate:bars[row.signalIndex]?.date,entryDate:bars[row.entryIndex]?.date,exitDate:bars[row.exitIndex]?.date,year:Number((bars[row.entryIndex]?.date||"0000").slice(0,4))});
      }
    }
    configurations.push(summarize(trades,targetPct,horizon));
  }
  return {
    schema_version:1,status:"exploratory_not_validated",
    dataset:{source_repository:"sayedyehia1994-collab/egx-screener-site",asof:index.asof||null,dateRange:{from:index.dates?.[0]||null,to:index.dates?.at(-1)||null,globalSessions:index.dates?.length||0},audit},
    strategy:{name:"trend_near_high_baseline",rules:["close > SMA50 > SMA200","RSI(14) between 45 and 70",`close >= 90% of rolling ${highWindow} ticker-traded-bar high`],highWindowTickerTradingBars:highWindow,signalTiming:"calculated using data through signal-session close only",entry:"next available traded-bar close",positionPolicy:"one open position per ticker; no overlapping trades",exit:"target/stop checked on subsequent ticker-traded bars; same-bar target and stop resolves to stop-first; stop fill is min(stop,close); time exit at close",targetsPct:[2,3],stopPct:2,horizonsTickerTradingBars:[2,3,4,5],returnBasis:"gross_price_only_no_fees_no_slippage"},
    results:configurations,
    limitations:["Exploratory technical baseline only; it is not the current EGX Intelligence decision engine and is not a trade recommendation.","The source open field is documented as a previous-close proxy; it is deliberately not used for entries or gap execution.","Horizon counts each ticker's available traded bars, not every EGX calendar session; thinly traded securities can therefore have longer calendar holding periods.","Opening-gap execution cannot be reconstructed from this open proxy; stop fills use the conservative min(stop,close) rule but intraday gap risk remains unmeasured.","The historical ticker list is the current surviving universe, not a point-in-time EGX universe; delisted-name and survivorship bias remain.","Corporate-action adjusted price basis is not independently certified here. Do not apply archive-register factors a second time.","The legacy source repository's own fetch_history.py describes Mubasher data as personal-use with attribution and says commercial use requires written permission. Confirm rights before public/commercial use; this runner writes aggregate metrics only and does not copy raw bars into its output.","No brokerage fees or platform charges are deducted; returns are gross price returns."]
  };
}

async function main(){
  await assertHistoricalResearchProcessingAllowed();
  const args=process.argv.slice(2);
  const value=(name,fallback)=>{const i=args.indexOf(name);return i>=0?args[i+1]:fallback;};
  const inputDir=resolve(value("--input-dir","../egx-screener-site"));
  const output=resolve(value("--out","data/historical-backtest-lab.json"));
  const panelMode=args.includes("--panel");
  let index,seriesDocs={};
  if(panelMode){
    const panel=JSON.parse(await readFile(join(inputDir,"ohlc.json"),"utf8"));
    const names=Object.keys(panel.tickers||{});
    const dates=[...new Set(names.flatMap(t=>panel.tickers[t].d||[]))].sort();
    const positions=new Map(dates.map((d,i)=>[d,i]));
    index={asof:panel.asof,dates,tickers:names};
    for(const ticker of names){
      const s=panel.tickers[ticker];
      seriesDocs[ticker]={i:(s.d||[]).map(d=>positions.get(d)),o:s.o,h:s.h,l:s.l,c:s.c,v:s.v};
    }
  }else{
    index=JSON.parse(await readFile(join(inputDir,"chart-data-index.json"),"utf8"));
    const names=Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{});
    for(let start=0;start<names.length;start+=20){
      const batch=await Promise.all(names.slice(start,start+20).map(async ticker=>{
        try{return [ticker,JSON.parse(await readFile(join(inputDir,"chart-data",ticker+".json"),"utf8"))];}
        catch{return [ticker,null];}
      }));
      for(const [ticker,doc] of batch)if(doc)seriesDocs[ticker]=doc;
    }
  }
  const report=runPrototype(index,seriesDocs,{highWindow:panelMode?200:252});
  await mkdir(dirname(output),{recursive:true});
  await writeFile(output,JSON.stringify(report,null,2)+"\n","utf8");
  console.log(JSON.stringify({output,status:report.status,dataset:report.dataset,results:report.results},null,2));
}
const invoked=process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url;
if(invoked)main().catch(error=>{console.error(error);process.exitCode=1;});
