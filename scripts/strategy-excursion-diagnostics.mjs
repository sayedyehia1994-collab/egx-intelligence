import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import "../assets/backtest-engine.js";
import { normalizeSeries } from "./run-historical-backtest.mjs";
import { candidateSignals } from "./strategy-candidate-lab.mjs";
import { applyHardListingStatusToBars } from "./factor-discovery-lab.mjs";
import { assertHistoricalResearchProcessingAllowed } from "./evaluate-historical-research-source-permissions.mjs";

const engine = globalThis.EGXBacktestEngine;
const mean = xs => xs.length ? xs.reduce((s,x)=>s+x,0)/xs.length : null;
const median = xs => {
  if (!xs.length) return null;
  const a=[...xs].sort((x,y)=>x-y), m=Math.floor(a.length/2);
  return a.length%2 ? a[m] : (a[m-1]+a[m])/2;
};
const percentile = (xs,p) => {
  if (!xs.length) return null;
  const a=[...xs].sort((x,y)=>x-y), i=(a.length-1)*p, lo=Math.floor(i), hi=Math.ceil(i);
  return a[lo]+(a[hi]-a[lo])*(i-lo);
};

export function measureExcursion(bars, trade) {
  const entry=Number(trade.entryPrice), start=trade.entryIndex+1, end=trade.exitIndex;
  if (!(entry>0) || !Number.isInteger(start) || !Number.isInteger(end) || start>end || end>=bars.length) return null;
  const window=bars.slice(start,end+1).filter(b=>[b.high,b.low].every(v=>Number.isFinite(Number(v))&&Number(v)>0));
  if (!window.length) return null;
  const high=Math.max(...window.map(b=>Number(b.high)));
  const low=Math.min(...window.map(b=>Number(b.low)));
  return {mfePct:(high/entry-1)*100,maePct:(low/entry-1)*100,excursionBars:window.length};
}

export function isSameBarTargetStopAmbiguous(exitBar,trade,targetPct,stopPct=2) {
  if(trade?.outcome!=="stop")return false;
  const entry=Number(trade.entryPrice),high=Number(exitBar?.high),low=Number(exitBar?.low);
  if(!(entry>0)||!Number.isFinite(high)||!Number.isFinite(low))return false;
  return low<=entry*(1-stopPct/100)&&high>=entry*(1+targetPct/100);
}

export function summarizeStopExecution(trades,stopPct=2) {
  const stops=trades.filter(t=>t.outcome==="stop"&&Number.isFinite(t.priceReturnPct));
  const overshoots=stops.map(t=>Math.max(0,-stopPct-t.priceReturnPct));
  const through=stops.filter(t=>t.priceReturnPct < -stopPct-1e-9);
  const ambiguous=stops.filter(t=>t.sameBarTargetStopAmbiguous===true);
  return {
    nominalStopPct:stopPct,
    stopTradeCount:stops.length,
    sameBarTargetStopAmbiguityCount:ambiguous.length,
    sameBarTargetStopAmbiguityRatePct:stops.length?Number((100*ambiguous.length/stops.length).toFixed(4)):null,
    closeThroughStopCount:through.length,
    closeThroughStopRatePct:stops.length?Number((100*through.length/stops.length).toFixed(4)):null,
    averageStopExitReturnPct:stops.length?Number(mean(stops.map(t=>t.priceReturnPct)).toFixed(4)):null,
    averageOvershootPct:stops.length?Number(mean(overshoots).toFixed(4)):null,
    medianOvershootPct:stops.length?Number(median(overshoots).toFixed(4)):null,
    overshootP90Pct:stops.length?Number(percentile(overshoots,.9).toFixed(4)):null,
    maximumOvershootPct:stops.length?Number(Math.max(...overshoots).toFixed(4)):null,
    interpretation:"For next_close simulation, excess loss below the nominal stop is caused by a close below the stop threshold in the available OHLC path; the legacy open field is not used, so this is not a verified overnight gap fill or executable slippage estimate."
  };
}

export function summarizeSameBarResolution(trades) {
  const valid=trades.filter(t=>Number.isFinite(t.priceReturnPct));
  const ambiguous=valid.filter(t=>t.outcome==="stop"&&t.sameBarTargetStopAmbiguous===true);
  const targetFirstReturns=valid.map(t=>t.outcome==="stop"&&t.sameBarTargetStopAmbiguous===true?Number(t.targetPct):t.priceReturnPct);
  const metrics=returns=>{
    const wins=returns.filter(x=>x>0),losses=returns.filter(x=>x<0);
    const grossWins=wins.reduce((s,x)=>s+x,0),grossLoss=-losses.reduce((s,x)=>s+x,0);
    return {
      sampleSize:returns.length,
      averageReturnPct:returns.length?Number(mean(returns).toFixed(4)):null,
      positiveReturnRatePct:returns.length?Number((100*wins.length/returns.length).toFixed(4)):null,
      profitFactor:grossLoss?Number((grossWins/grossLoss).toFixed(4)):null
    };
  };
  const stopFirst=metrics(valid.map(t=>t.priceReturnPct));
  const targetFirstUpperBound=metrics(targetFirstReturns);
  return {
    ambiguousStopTradeCount:ambiguous.length,
    ambiguousStopTradeRatePct:valid.filter(t=>t.outcome==="stop").length?Number((100*ambiguous.length/valid.filter(t=>t.outcome==="stop").length).toFixed(4)):null,
    stopFirst,
    targetFirstUpperBound,
    averageReturnDeltaPct:stopFirst.averageReturnPct===null||targetFirstUpperBound.averageReturnPct===null?null:Number((targetFirstUpperBound.averageReturnPct-stopFirst.averageReturnPct).toFixed(4)),
    interpretation:"Target-first is an optimistic OHLC ordering sensitivity: each ambiguous stop is hypothetically filled at its target price. It is not an observed path, executable fill, forecast, or alternative engine result; stop-first remains the primary convention."
  };
}

export function summarizeSameBarResolutionByYear(trades) {
  const grouped=new Map();
  for(const trade of trades) {
    const year=Number(trade.year);
    if(!Number.isInteger(year))continue;
    const rows=grouped.get(year)??[];
    rows.push(trade);
    grouped.set(year,rows);
  }
  return Object.fromEntries([...grouped.entries()].sort(([a],[b])=>a-b).map(([year,rows])=>[
    String(year),summarizeSameBarResolution(rows)
  ]));
}

function summarize(trades,stopPct=2) {
  const mfe=trades.map(t=>t.mfePct), mae=trades.map(t=>t.maePct);
  const byOutcome={};
  for (const t of trades) (byOutcome[t.outcome]??=[]).push(t);
  const outcomeStats=Object.fromEntries(Object.entries(byOutcome).map(([name,rows])=>[name,{
    sampleSize:rows.length,
    averageMfePct:Number(mean(rows.map(x=>x.mfePct)).toFixed(4)),
    averageMaePct:Number(mean(rows.map(x=>x.maePct)).toFixed(4)),
    averageExitReturnPct:Number(mean(rows.map(x=>x.priceReturnPct)).toFixed(4))
  }]));
  return {
    sampleSize:trades.length,
    averageMfePct:trades.length?Number(mean(mfe).toFixed(4)):null,
    medianMfePct:trades.length?Number(median(mfe).toFixed(4)):null,
    mfeP25Pct:trades.length?Number(percentile(mfe,.25).toFixed(4)):null,
    mfeP75Pct:trades.length?Number(percentile(mfe,.75).toFixed(4)):null,
    averageMaePct:trades.length?Number(mean(mae).toFixed(4)):null,
    medianMaePct:trades.length?Number(median(mae).toFixed(4)):null,
    maeP25Pct:trades.length?Number(percentile(mae,.25).toFixed(4)):null,
    maeP75Pct:trades.length?Number(percentile(mae,.75).toFixed(4)):null,
    stopExecution:summarizeStopExecution(trades,stopPct),
    sameBarResolutionSensitivity:summarizeSameBarResolution(trades),
    sameBarResolutionByYear:summarizeSameBarResolutionByYear(trades),
    outcomeStats
  };
}

export function runExcursionDiagnostics(index, docs, {exclusions={}}={}) {
  const names=Array.isArray(index?.tickers)?index.tickers:Object.values(index?.tickers||{});
  const tradesByKey=new Map();
  const hardEvents=(exclusions?.events||[]).filter(e=>["reported_final_delisting","inactive_market_mandatory_delisting_process"].includes(e.classification));
  const listingStatusAudit={eventsLoaded:(exclusions?.events||[]).length,hardEventsLoaded:hardEvents.length,excludedBars:0,excludedBarsByTicker:{}};
  const skipped={missingSeries:0,insufficientHistory:0,invalidExcursion:0};
  for (const ticker of names) {
    const doc=docs[ticker];
    if (!doc) { skipped.missingSeries++; continue; }
    const rawBars=normalizeSeries(index,doc).bars;
    const filtered=applyHardListingStatusToBars(ticker,rawBars,exclusions);
    const bars=filtered.bars;
    if(filtered.excludedBars){listingStatusAudit.excludedBars+=filtered.excludedBars;listingStatusAudit.excludedBarsByTicker[ticker]={eventIds:filtered.events.map(e=>e.id),excludedBars:filtered.excludedBars,firstExcludedDate:filtered.firstExcludedDate,lastExcludedDate:filtered.lastExcludedDate,lastRetainedDate:filtered.lastRetainedDate,lastRetainedDateBeforeFirstExcluded:filtered.lastRetainedDateBeforeFirstExcluded};}
    if (bars.length<202) { skipped.insufficientHistory++; continue; }
    const candidates=candidateSignals(bars,ticker);
    for (const [strategy,signals] of Object.entries(candidates)) {
      for (const targetPct of [2,3]) for (const horizon of [2,3,4,5]) {
        const result=engine.evaluate({bars,signals,horizon,targetPct,stopPct:2,entryMode:"next_close",onePositionPerTicker:true});
        const key=[strategy,targetPct,horizon].join("|");
        const rows=tradesByKey.get(key)??[];
        for (const trade of result.results) {
          const excursion=measureExcursion(bars,trade);
          if (!excursion) { skipped.invalidExcursion++; continue; }
          const sameBarTargetStopAmbiguous=isSameBarTargetStopAmbiguous(bars[trade.exitIndex],trade,targetPct,2);
          rows.push({...trade,...excursion,ticker,targetPct,stopPct:2,sameBarTargetStopAmbiguous,year:Number((bars[trade.entryIndex]?.date||"0000").slice(0,4))});
        }
        tradesByKey.set(key,rows);
      }
    }
  }
  const strategies={};
  for (const [key,rows] of tradesByKey) {
    const [strategy,target,horizon]=key.split("|");
    strategies[strategy]??={};
    strategies[strategy][`target_${target}_horizon_${horizon}`]={
      all:summarize(rows,2),
      development_2019_2023:summarize(rows.filter(x=>x.year>=2019&&x.year<=2023),2),
      previously_viewed_diagnostic_2024_2026:summarize(rows.filter(x=>x.year>=2024&&x.year<=2026),2)
    };
  }
  return {
    schema_version:1,
    status:"exploratory_excursion_diagnostics_not_validated",
    methodology:{
      entry:"next available traded-bar close",
      excursionWindow:"bars strictly after entry bar through exit bar; entry-day intraday range excluded because entry is at close",
      mfe:"maximum subsequent high relative to entry price",
      mae:"minimum subsequent low relative to entry price; negative values indicate adverse movement",
      execution:"same candidate signals, target/stop/horizon, stop-first and one-position-per-ticker rules as strategy candidate lab",
      returnBasis:"gross price-only; no fees or slippage",
      stopExecution:"reports close-through-stop overshoot versus the nominal 2% stop; next_close uses min(stop,close), while open is unavailable/untrusted and no executable gap fill is claimed"
    },
    dataset:{tickerCount:names.length,asof:index.asof||null,from:index.dates?.[0]||null,to:index.dates?.at(-1)||null,listingStatusAudit},
    skipped,
    strategies,
    limitations:[
      "Excursions are descriptive path diagnostics, not executable fill prices or a new strategy.",
      "The legacy open field is a previous-close proxy and is not used.",
      "Known hard delisting and inactive-market regimes are excluded; the surviving-ticker universe and corporate-action adjustment basis remain unverified.",
      "2024-2026 was previously viewed and is diagnostic only, not an untouched holdout. Do not use these diagnostics to promote a production BUY signal."
    ]
  };
}

async function main() {
  await assertHistoricalResearchProcessingAllowed();
  const args=process.argv.slice(2), val=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
  const dir=resolve(val("--input-dir","../egx-screener-site"));
  const out=resolve(val("--out","data/strategy-excursion-diagnostics.json"));
  const index=JSON.parse(await readFile(join(dir,"chart-data-index.json"),"utf8"));
  const exclusions=JSON.parse(await readFile(resolve(val("--exclusions","data/reference/research-exclusion-events.json")),"utf8"));
  const names=Array.isArray(index.tickers)?index.tickers:Object.keys(index.tickers||{});
  index.tickers=names;
  const docs={};
  for (const ticker of names) docs[ticker]=JSON.parse(await readFile(join(dir,"chart-data",ticker+".json"),"utf8"));
  const report=runExcursionDiagnostics(index,docs,{exclusions});
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({output:out,status:report.status,dataset:report.dataset,skipped:report.skipped,strategies:Object.fromEntries(Object.entries(report.strategies).map(([k,v])=>[k,Object.keys(v).length]))},null,2));
}
if (process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)) main().catch(e=>{console.error(e);process.exitCode=1;});
