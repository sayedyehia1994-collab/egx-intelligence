import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import "../assets/backtest-engine.js";
import { normalizeSeries } from "./run-historical-backtest.mjs";

const engine=globalThis.EGXBacktestEngine;
const HARD_REGIME_CLASSIFICATIONS=new Set([
 "reported_final_delisting",
 "inactive_market_mandatory_delisting_process",
 "special_trading_mechanism_review"
]);
export function filterHardRegimeSignals(bars,signals,horizon,events=[]){
 const kept=[],excluded=[],incomplete=[];
 for(const signal of signals){
  const start=bars[Math.max(0,signal.index-199)]?.date,end=bars[signal.index+horizon+1]?.date;
  if(!start||!end){incomplete.push(signal);continue;}
  const blocked=events.some(event=>start<=event.to&&end>=event.from);
  (blocked?excluded:kept).push(signal);
 }
 return {kept,excluded,incomplete};
}
const mean=(a)=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const sma=(b,i,n)=>i+1<n?null:mean(b.slice(i-n+1,i+1).map(x=>x.close));
const atr=(b,i,n=14)=>{
  if(i<n)return null;
  const tr=[];
  for(let k=i-n+1;k<=i;k++){const p=b[k-1]?.close??b[k].close;tr.push(Math.max(b[k].high-b[k].low,Math.abs(b[k].high-p),Math.abs(b[k].low-p)));}
  return mean(tr);
};
const rsi=(b,i,n=14)=>{
  if(i<n)return null;let up=0,dn=0;
  for(let k=i-n+1;k<=i;k++){const d=b[k].close-b[k-1].close;if(d>0)up+=d;else dn-=d;}
  if(dn===0)return 100;return 100-100/(1+up/dn);
};
const avgVol=(b,i,n=20)=>mean(b.slice(i-n+1,i+1).map(x=>x.volume));
export function candidateSignals(bars,ticker){
  const out={trend_pullback:[],volume_breakout:[],trend_reclaim:[]};
  for(let i=200;i<bars.length-1;i++){
    const c=bars[i].close,prev=bars[i-1].close,ma20=sma(bars,i,20),ma50=sma(bars,i,50),ma200=sma(bars,i,200),mom=rsi(bars,i),a=atr(bars,i),v20=avgVol(bars,i),priorHigh=Math.max(...bars.slice(i-20,i).map(x=>x.high));
    if(![ma20,ma50,ma200,mom,a,v20].every(Number.isFinite))continue;
    // Signal is generated after today's close; only prior bars are used for breakout reference.
    if(c>ma200&&ma50>ma200&&prev<ma20&&c>=ma20&&mom>=40&&mom<=65&&c>=bars[i-1].close*0.995)
      out.trend_pullback.push({ticker,index:i});
    if(c>priorHigh&&bars[i].volume>=1.5*v20&&c>=bars[i].low+0.65*(bars[i].high-bars[i].low)&&c>ma50&&ma50>ma200)
      out.volume_breakout.push({ticker,index:i});
    if(c>ma200&&ma50>ma200&&c<=ma20-1.25*a&&mom<40&&bars[i].close>bars[i-1].close)
      out.trend_reclaim.push({ticker,index:i});
  }
  return out;
}
function metrics(trades,target,horizon){
  const n=trades.length,ret=trades.map(x=>x.priceReturnPct),wins=ret.filter(x=>x>0).length;
  const avgRet=n?ret.reduce((s,x)=>s+x,0)/n:null;
  const grossWins=ret.filter(x=>x>0).reduce((s,x)=>s+x,0),grossLoss=-ret.filter(x=>x<0).reduce((s,x)=>s+x,0);
  const byYear={};for(const t of trades)(byYear[t.year]??=[]).push(t.priceReturnPct);
  const periodStats=(items)=>({sampleSize:items.length,positiveReturnRatePct:items.length?Number((100*items.filter(x=>x>0).length/items.length).toFixed(2)):null,averagePriceReturnPct:items.length?Number((items.reduce((s,x)=>s+x,0)/items.length).toFixed(4)):null,profitFactor:(items.filter(x=>x>0).reduce((s,x)=>s+x,0)/-items.filter(x=>x<0).reduce((s,x)=>s+x,0))||null});
  const development=trades.filter(t=>t.year>=2019&&t.year<=2023).map(t=>t.priceReturnPct),holdout=trades.filter(t=>t.year>=2024&&t.year<=2026).map(t=>t.priceReturnPct);
  const yearly=Object.fromEntries(Object.entries(byYear).sort(([a],[b])=>a.localeCompare(b)).map(([year,values])=>[year,{sampleSize:values.length,positiveReturnRatePct:Number((100*values.filter(x=>x>0).length/values.length).toFixed(2)),averagePriceReturnPct:Number((values.reduce((s,x)=>s+x,0)/values.length).toFixed(4))}]));
  return {targetPct:target,stopPct:2,horizon,sampleSize:n,periods:{development_2019_2023:periodStats(development),holdout_2024_2026:periodStats(holdout)},periodInterpretation:"2024-2026 is a previously viewed diagnostic period, not an untouched holdout; no untouched out-of-sample period is currently available",yearly,positiveReturnRatePct:n?100*wins/n:null,averagePriceReturnPct:avgRet===null?null:Number(avgRet.toFixed(4)),expectancyPct:avgRet===null?null:Number(avgRet.toFixed(4)),profitFactor:grossLoss?Number((grossWins/grossLoss).toFixed(3)):null,targetHitRatePct:n?100*trades.filter(x=>x.outcome==="target").length/n:null,stopFirstRatePct:n?100*trades.filter(x=>x.stopFirst).length/n:null};
}
export function runCandidateLab(index,docs,{highWindow=200,exclusions={}}={}){
  const names=Array.isArray(index?.tickers)?index.tickers:Object.values(index?.tickers||{});
  const byStrategy={trend_pullback:[],volume_breakout:[],trend_reclaim:[]};
  let loaded=0,usableBars=0;const coverage=[];const signalCounts={trend_pullback:0,volume_breakout:0,trend_reclaim:0};
 const hardEvents=(exclusions?.events||[]).filter(event=>HARD_REGIME_CLASSIFICATIONS.has(event.classification)&&event.ticker&&event.from&&event.to);
 const hardEventsByTicker=new Map();for(const event of hardEvents){if(!hardEventsByTicker.has(event.ticker))hardEventsByTicker.set(event.ticker,[]);hardEventsByTicker.get(event.ticker).push(event);}
 const hardRegimeExcludedSignalsByHorizon={2:0,3:0,4:0,5:0};
  const incompleteOutcomeSignalsByHorizon={2:0,3:0,4:0,5:0};
  for(const ticker of names){const doc=docs[ticker];if(!doc)continue;loaded++;
    const bars=normalizeSeries(index,doc).bars;usableBars+=bars.length;if(bars.length)coverage.push({ticker,barCount:bars.length,from:bars[0].date,to:bars.at(-1).date});if(bars.length<highWindow+2)continue;
    const candidates=candidateSignals(bars,ticker);
    for(const [name,signals] of Object.entries(candidates)){
      signalCounts[name]+=signals.length;
      for(const horizon of [2,3,4,5]){
        const filtered=filterHardRegimeSignals(bars,signals,horizon,hardEventsByTicker.get(ticker)||[]);
        hardRegimeExcludedSignalsByHorizon[horizon]+=filtered.excluded.length;
        incompleteOutcomeSignalsByHorizon[horizon]+=filtered.incomplete.length;
        for(const targetPct of [2,3]){
          const result=engine.evaluate({bars,signals:filtered.kept,horizon,targetPct,stopPct:2,entryMode:"next_close",onePositionPerTicker:true});
          byStrategy[name].push(...result.results.map(x=>({...x,ticker,year:Number((bars[x.entryIndex]?.date||"0000").slice(0,4)),targetPct,horizon})));
        }
      }
    }
  }
  const strategies=Object.fromEntries(Object.entries(byStrategy).map(([name,trades])=>[name,[2,3].flatMap(target=>[2,3,4,5].map(horizon=>metrics(trades.filter(t=>t.targetPct===target&&t.horizon===horizon),target,horizon)))]));
  const sortedCoverage=[...coverage].sort((a,b)=>a.barCount-b.barCount);
  const medianBars=sortedCoverage.length?(sortedCoverage.length%2?sortedCoverage[(sortedCoverage.length-1)/2].barCount:(sortedCoverage[sortedCoverage.length/2-1].barCount+sortedCoverage[sortedCoverage.length/2].barCount)/2):0;
  const historyDepth={under50:coverage.filter(x=>x.barCount<50).length,from50To249:coverage.filter(x=>x.barCount>=50&&x.barCount<250).length,atLeast250:coverage.filter(x=>x.barCount>=250).length,atLeast500:coverage.filter(x=>x.barCount>=500).length,atLeast1000:coverage.filter(x=>x.barCount>=1000).length,atLeast1500:coverage.filter(x=>x.barCount>=1500).length,exactlyOneBar:coverage.filter(x=>x.barCount===1).length};
  const annualBarCoverage={};for(const item of coverage){const doc=docs[item.ticker];const bars=normalizeSeries(index,doc).bars;for(const bar of bars){const year=bar.date.slice(0,4);annualBarCoverage[year]=(annualBarCoverage[year]||0)+1;}}
  return {schema_version:1,status:"exploratory_candidates_not_validated",hardRegimeExclusionAudit:{eventsLoaded:hardEvents.length,excludedSignalsByHorizon:hardRegimeExcludedSignalsByHorizon,incompleteOutcomeSignalsByHorizon,policy:"exclude full SMA200 feature-lookback through exit paths overlapping final-delisting, inactive-market mandatory-delisting, or special-trading-mechanism windows"},dataset:{source_repository:"sayedyehia1994-collab/egx-screener-site",asof:index.asof||null,dateRange:{from:index.dates?.[0]||null,to:index.dates?.at(-1)||null,globalSessions:index.dates?.length||0},tickerCount:names.length,tickerFilesLoaded:loaded,usableBars,tickerCoverage:{tickersWithBars:coverage.length,medianBars,barCountMin:coverage.length?Math.min(...coverage.map(x=>x.barCount)):0,barCountMax:coverage.length?Math.max(...coverage.map(x=>x.barCount)):0,earliestTickerStart:coverage.map(x=>x.from).sort()[0]||null,latestTickerEnd:coverage.map(x=>x.to).sort().at(-1)||null,historyDepth,annualBarCoverage,lowCoverageTickers:coverage.filter(x=>x.barCount<250).sort((a,b)=>a.barCount-b.barCount).slice(0,30)}},signalCounts,execution:{entry:"next available traded-bar close",exit:"subsequent ticker-traded bars",targetPct:[2,3],stopPct:2,horizons:[2,3,4,5],sameBarPolicy:"stop-first",positionPolicy:"one position per ticker",returnBasis:"gross price-only; no brokerage or platform fees"},candidates:{trend_pullback:"Uptrend pullback reclaiming SMA20 with RSI 40–65.",volume_breakout:"Close above prior 20-bar high with volume >=1.5x its 20-bar average and strong close location.",trend_reclaim:"Oversold pullback below SMA20 by >=1.25 ATR in a rising SMA50/SMA200 trend, bullish close."},strategies,limitations:["Research candidates only; not production signals or recommendations.","All signals use close-confirmed data and enter at the next available traded-bar close.","Current surviving ticker universe creates survivorship bias; no point-in-time universe.","OHLC open is a previous-close proxy; next-open gap execution is unavailable.","Corporate-action adjustment basis and data licensing require independent verification.","This event-level comparison is not a capital-constrained portfolio simulation; do not interpret trade-sequence compounding as portfolio drawdown.","2024-2026 is previously viewed diagnostic data, not an untouched holdout; no winner can be declared validated from this period. A frozen protocol must be evaluated on future unseen data."]};
}
async function main(){
 const args=process.argv.slice(2),val=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
 const dir=resolve(val("--input-dir","../egx-screener-site")),out=resolve(val("--out","data/strategy-candidate-lab.json"));
  const exclusionsPath=resolve(val("--exclusions","data/reference/research-exclusion-events.json"));
  const exclusions={events:JSON.parse(await readFile(exclusionsPath,"utf8")).events||[]};
 const source=val("--source","ohlc");
 let index,docs={};
 if(source==="chart-data"){
   index=JSON.parse(await readFile(join(dir,"chart-data-index.json"),"utf8"));
   const names=Array.isArray(index.tickers)?index.tickers:Object.keys(index.tickers||{});index.tickers=names;
   for(const ticker of names)docs[ticker]=JSON.parse(await readFile(join(dir,"chart-data",ticker+".json"),"utf8"));
 }else{
   const panel=JSON.parse(await readFile(join(dir,"ohlc.json"),"utf8")),names=Object.keys(panel.tickers||{});
   const dates=[...new Set(names.flatMap(t=>panel.tickers[t].d||[]))].sort(),pos=new Map(dates.map((d,i)=>[d,i]));
   index={asof:panel.asof,dates,tickers:names};
   for(const ticker of names){const s=panel.tickers[ticker];docs[ticker]={i:(s.d||[]).map(d=>pos.get(d)),o:s.o,h:s.h,l:s.l,c:s.c,v:s.v};}
 }
 const report=runCandidateLab(index,docs,{highWindow:200,exclusions});report.dataset.source_mode=source;await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({output:out,status:report.status,dataset:report.dataset,strategies:report.strategies},null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname))main().catch(e=>{console.error(e);process.exitCode=1;});
