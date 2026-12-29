import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { buildObservations } from "./factor-discovery-lab.mjs";
import { normalizeSeries } from "./run-historical-backtest.mjs";

const MODEL={id:"momentum_rsi_volume",factors:["momentum20","rsi14","volumeAcceleration5v20"]};
const COSTS_BPS_PER_SIDE=[10,25,50];
const CORE20_FRESHNESS_GATES=[
 {id:"strict_35d_7d_gap",maxCalendarSpanDays:35,maxInterbarGapDays:7},
 {id:"moderate_45d_10d_gap",maxCalendarSpanDays:45,maxInterbarGapDays:10},
 {id:"relaxed_60d_20d_gap",maxCalendarSpanDays:60,maxInterbarGapDays:20}
];
const STARTING_CAPITAL=1_000_000;
const MAX_POSITIONS=10;
const SLOT_FRACTION=0.10;
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const quantile=(a,q)=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),p=(s.length-1)*q,l=Math.floor(p),h=Math.ceil(p);return s[l]+(s[h]-s[l])*(p-l);};
const round=(x,n=4)=>x===null||!Number.isFinite(x)?null:Number(x.toFixed(n));
const finite=Number.isFinite;

function percentile(values,q){return quantile(values,q);}
function core20LookbackFresh(signal,gate){
 const window=signal.lookbackQuality?.core20BarWindow;
 return !!window&&finite(window.calendarSpanDays)&&finite(window.maxInterbarGapDays)&&
  window.calendarSpanDays<=gate.maxCalendarSpanDays&&window.maxInterbarGapDays<=gate.maxInterbarGapDays;
}
function prepareSignals(rows,barsByTicker){
 const train=rows.filter(x=>x.year>=2019&&x.year<=2022);
 const cuts=Object.fromEntries(MODEL.factors.map(f=>[f,percentile(train.map(x=>x.features[f]).filter(finite),.6)]));
 const selected=[];
 for(const row of rows){
  if(!MODEL.factors.every(f=>finite(row.features[f])&&row.features[f]>=cuts[f]))continue;
  const bars=barsByTicker[row.ticker];if(!bars)continue;
  const entryIndex=row.signalIndex+1,exitIndex=entryIndex+5;
  if(exitIndex>=bars.length)continue;
  const path=bars.slice(entryIndex,exitIndex+1);
  if(path.length!==6||path[0].date!==row.entryDate||path.at(-1).date!==row.exitDate)continue;
  selected.push({ticker:row.ticker,signalDate:row.date,entryDate:path[0].date,exitDate:path.at(-1).date,
   entryPrice:path[0].close,exitPrice:path.at(-1).close,path,
   rankMomentum:row.features.momentum20,rankVolume:row.features.volumeAcceleration5v20,
   rankRsi:row.features.rsi14,signalYear:row.year,lookbackQuality:row.lookbackQuality});
 }
 return {selected,cuts};
}
export function auditSignalDataQuality(signals,{maxHoldingCalendarDays=14,maxInterbarGapDays=5,maxAbsoluteDailyCloseMovePct=20,maxIntradayRangePct=30}={}){
 const audited=signals.map(s=>{
  const spanDays=(Date.parse(s.exitDate)-Date.parse(s.entryDate))/86400000;
  let maxGapDays=0,maxAbsoluteDailyCloseMovePctObserved=0,maxIntradayRangePctObserved=0,invalidOpenProxyBars=0;
  for(const bar of s.path){if(!finite(bar.open)||bar.open<=0)invalidOpenProxyBars++;}
  for(let i=1;i<s.path.length;i++){
   const prev=s.path[i-1],cur=s.path[i];
   maxGapDays=Math.max(maxGapDays,(Date.parse(cur.date)-Date.parse(prev.date))/86400000);
   if(prev.close>0)maxAbsoluteDailyCloseMovePctObserved=Math.max(maxAbsoluteDailyCloseMovePctObserved,Math.abs((cur.close/prev.close-1)*100));
   if(prev.close>0)maxIntradayRangePctObserved=Math.max(maxIntradayRangePctObserved,((cur.high-cur.low)/prev.close)*100);
  }
  const core20= s.lookbackQuality?.core20BarWindow;
  const core20SpanDays=finite(core20?.calendarSpanDays)?core20.calendarSpanDays:null;
  const core20MaxGapDays=finite(core20?.maxInterbarGapDays)?core20.maxInterbarGapDays:null;
  const flags=[];
  if(!finite(core20SpanDays)||!finite(core20MaxGapDays))flags.push("feature_lookback_quality_missing");
  if(finite(core20SpanDays)&&core20SpanDays>45)flags.push("core20_lookback_span_over_45d");
  if(finite(core20MaxGapDays)&&core20MaxGapDays>10)flags.push("core20_lookback_gap_over_10d");
  if(spanDays>maxHoldingCalendarDays)flags.push("holding_period_calendar_gap");
  if(maxGapDays>maxInterbarGapDays)flags.push("interbar_calendar_gap");
  if(maxAbsoluteDailyCloseMovePctObserved>=maxAbsoluteDailyCloseMovePct)flags.push("extreme_close_to_close_move");
  if(maxIntradayRangePctObserved>=maxIntradayRangePct)flags.push("extreme_intraday_range");
  if(invalidOpenProxyBars>0)flags.push("invalid_open_proxy");
  return {...s,dataQuality:{spanDays,maxGapDays,maxAbsoluteDailyCloseMovePct:round(maxAbsoluteDailyCloseMovePctObserved,2),maxIntradayRangePct:round(maxIntradayRangePctObserved,2),invalidOpenProxyBars,core20LookbackCalendarSpanDays:core20SpanDays,core20LookbackMaxInterbarGapDays:core20MaxGapDays,flags}};
 });
 const count=flag=>audited.filter(s=>s.dataQuality.flags.includes(flag)).length;
 const samples=audited.filter(s=>s.dataQuality.flags.length).sort((a,b)=>b.dataQuality.spanDays-a.dataQuality.spanDays).slice(0,30)
  .map(s=>({ticker:s.ticker,signalDate:s.signalDate,entryDate:s.entryDate,exitDate:s.exitDate,
   spanDays:s.dataQuality.spanDays,maxGapDays:s.dataQuality.maxGapDays,
   core20LookbackCalendarSpanDays:s.dataQuality.core20LookbackCalendarSpanDays,
   core20LookbackMaxInterbarGapDays:s.dataQuality.core20LookbackMaxInterbarGapDays,
   maxAbsoluteDailyCloseMovePct:s.dataQuality.maxAbsoluteDailyCloseMovePct,
   maxIntradayRangePct:s.dataQuality.maxIntradayRangePct,invalidOpenProxyBars:s.dataQuality.invalidOpenProxyBars,flags:s.dataQuality.flags}));
 const stale=audited.filter(s=>s.dataQuality.flags.includes("holding_period_calendar_gap")||s.dataQuality.flags.includes("interbar_calendar_gap")||s.dataQuality.flags.includes("invalid_open_proxy"));
 const extreme=audited.filter(s=>s.dataQuality.flags.includes("extreme_close_to_close_move")||s.dataQuality.flags.includes("extreme_intraday_range")||s.dataQuality.flags.includes("invalid_open_proxy"));
 const flagged=audited.filter(s=>s.dataQuality.flags.length);
 const summarize=items=>{
  const out={};
  for(const s of items){
   const key=s.ticker;
   const row=out[key]||{signals:0,holdingPeriodCalendarGap:0,interbarCalendarGap:0,
    extremeCloseToCloseMove:0,extremeIntradayRange:0,invalidOpenProxySignals:0,missingFeatureLookbackQuality:0,
    core20LookbackSpanOver45Days:0,core20LookbackGapOver10Days:0,maxInvalidOpenProxyBars:0,maxSpanDays:0,maxGapDays:0,
    maxAbsoluteDailyCloseMovePct:0,maxIntradayRangePct:0};
   row.signals++;
   for(const flag of s.dataQuality.flags){
    if(flag==="holding_period_calendar_gap")row.holdingPeriodCalendarGap++;
    if(flag==="interbar_calendar_gap")row.interbarCalendarGap++;
    if(flag==="extreme_close_to_close_move")row.extremeCloseToCloseMove++;
    if(flag==="extreme_intraday_range")row.extremeIntradayRange++;
    if(flag==="invalid_open_proxy")row.invalidOpenProxySignals++;
    if(flag==="feature_lookback_quality_missing")row.missingFeatureLookbackQuality++;
    if(flag==="core20_lookback_span_over_45d")row.core20LookbackSpanOver45Days++;
    if(flag==="core20_lookback_gap_over_10d")row.core20LookbackGapOver10Days++;
   }
   row.maxInvalidOpenProxyBars=Math.max(row.maxInvalidOpenProxyBars,s.dataQuality.invalidOpenProxyBars||0);
   row.maxSpanDays=Math.max(row.maxSpanDays,s.dataQuality.spanDays);
   row.maxGapDays=Math.max(row.maxGapDays,s.dataQuality.maxGapDays);
   row.maxAbsoluteDailyCloseMovePct=Math.max(row.maxAbsoluteDailyCloseMovePct,s.dataQuality.maxAbsoluteDailyCloseMovePct||0);
   row.maxIntradayRangePct=Math.max(row.maxIntradayRangePct,s.dataQuality.maxIntradayRangePct||0);
   out[key]=row;
  }
  return Object.entries(out).map(([ticker,metrics])=>({ticker,...metrics}))
   .sort((a,b)=>b.signals-a.signals||b.maxGapDays-a.maxGapDays);
 };
 const byYear={};
 for(const s of flagged){const year=s.signalDate.slice(0,4);byYear[year]=(byYear[year]||0)+1;}
 const invalidProxySignals=audited.filter(s=>s.dataQuality.invalidOpenProxyBars>0);
 const invalidProxyByYear={};
 for(const s of invalidProxySignals){const year=s.signalDate.slice(0,4);invalidProxyByYear[year]=(invalidProxyByYear[year]||0)+1;}
 const invalidProxySamples=invalidProxySignals.map(s=>({ticker:s.ticker,signalDate:s.signalDate,entryDate:s.entryDate,exitDate:s.exitDate,
  invalidOpenProxyBars:s.dataQuality.invalidOpenProxyBars,invalidProxyDates:s.path.filter(bar=>!finite(bar.open)||bar.open<=0).map(bar=>bar.date)}))
  .sort((a,b)=>b.invalidOpenProxyBars-a.invalidOpenProxyBars||a.ticker.localeCompare(b.ticker)||a.signalDate.localeCompare(b.signalDate));
 const top=(field)=>[...flagged].sort((a,b)=>(b.dataQuality[field]||0)-(a.dataQuality[field]||0)).slice(0,25)
  .map(s=>({ticker:s.ticker,signalDate:s.signalDate,entryDate:s.entryDate,exitDate:s.exitDate,
   spanDays:s.dataQuality.spanDays,maxGapDays:s.dataQuality.maxGapDays,
   maxAbsoluteDailyCloseMovePct:s.dataQuality.maxAbsoluteDailyCloseMovePct,
   maxIntradayRangePct:s.dataQuality.maxIntradayRangePct,invalidOpenProxyBars:s.dataQuality.invalidOpenProxyBars,flags:s.dataQuality.flags}));
 const lookbackFreshness=CORE20_FRESHNESS_GATES.map(gate=>{
  const fresh=audited.filter(signal=>core20LookbackFresh(signal,gate));
  return {gate,freshSignals:fresh.length,excludedSignals:audited.length-fresh.length,
   retentionPct:audited.length?round(100*fresh.length/audited.length,2):null};
 });
 const topStaleCore20Lookbacks=[...audited].filter(s=>s.dataQuality.core20LookbackCalendarSpanDays!==null&&s.dataQuality.core20LookbackMaxInterbarGapDays!==null)
  .sort((a,b)=>b.dataQuality.core20LookbackCalendarSpanDays-a.dataQuality.core20LookbackCalendarSpanDays||
   b.dataQuality.core20LookbackMaxInterbarGapDays-a.dataQuality.core20LookbackMaxInterbarGapDays).slice(0,25)
  .map(s=>({ticker:s.ticker,signalDate:s.signalDate,core20LookbackCalendarSpanDays:s.dataQuality.core20LookbackCalendarSpanDays,
   core20LookbackMaxInterbarGapDays:s.dataQuality.core20LookbackMaxInterbarGapDays}));
 const diagnosticBreakdown={
  flaggedSignalsByTicker:summarize(flagged),
  flaggedSignalsBySignalYear:Object.entries(byYear).sort(([a],[b])=>a.localeCompare(b)).map(([year,signals])=>({year,signals})),
  invalidOpenProxySignalsByTicker:summarize(invalidProxySignals),
  invalidOpenProxySignalsBySignalYear:Object.entries(invalidProxyByYear).sort(([a],[b])=>a.localeCompare(b)).map(([year,signals])=>({year,signals})),
  invalidOpenProxySamples:invalidProxySamples,
  topLongestHoldingPeriods:top("spanDays"),
  topLargestInterbarGaps:top("maxGapDays"),
  topLargestCloseMoves:top("maxAbsoluteDailyCloseMovePct"),
  topLargestIntradayRanges:top("maxIntradayRangePct"),
  topStaleCore20Lookbacks
 };
 return {signalsAudited:audited.length,thresholds:{maxHoldingCalendarDays,maxInterbarGapDays,maxAbsoluteDailyCloseMovePct,maxIntradayRangePct,core20LookbackGates:CORE20_FRESHNESS_GATES,requireFinitePositivePreviousCloseProxy:true},
  flaggedCounts:{holdingPeriodCalendarGap:count("holding_period_calendar_gap"),interbarCalendarGap:count("interbar_calendar_gap"),
   extremeCloseToCloseMove:count("extreme_close_to_close_move"),extremeIntradayRange:count("extreme_intraday_range"),
   invalidOpenProxySignals:count("invalid_open_proxy"),missingFeatureLookbackQuality:count("feature_lookback_quality_missing"),
   core20LookbackSpanOver45Days:count("core20_lookback_span_over_45d"),core20LookbackGapOver10Days:count("core20_lookback_gap_over_10d"),anyFlag:flagged.length},
  lookbackFreshness,
  variants:{rawUnscreened:audited,baseline:audited.filter(s=>!stale.includes(s)),
   excludeStale:audited.filter(s=>!stale.includes(s)),
   excludeExtreme:audited.filter(s=>!extreme.includes(s)),
   excludeStaleAndExtreme:audited.filter(s=>!stale.includes(s)&&!extreme.includes(s))},
  samples,diagnosticBreakdown};
}
export function excludeResearchQuarantine(signals,events=[]){
 const quarantined=[],kept=[];
 for(const signal of signals){
  const hit=events.filter(event=>event.ticker===signal.ticker&&
   signal.path.some(bar=>bar.date>=event.from&&bar.date<=event.to));
  if(hit.length)quarantined.push({ticker:signal.ticker,entryDate:signal.entryDate,exitDate:signal.exitDate,eventIds:hit.map(x=>x.id)});
  else kept.push(signal);
 }
 return {kept,quarantined,excludedCount:quarantined.length,eventsApplied:events.length};
}
export function filterDocumentsAfterDelisting(index,documents,events=[]){
 const delistingEvents=events.filter(event=>event.classification==="reported_final_delisting");
 const cutoffByTicker=new Map();
 for(const event of delistingEvents){
  const current=cutoffByTicker.get(event.ticker);
  if(!current||event.from<current.from)cutoffByTicker.set(event.ticker,event);
 }
 const filteredDocuments={...documents},excludedBarsByTicker={};
 let excludedBars=0;
 for(const [ticker,event] of cutoffByTicker){
  const doc=documents[ticker];
  if(!doc||!Array.isArray(doc.i))continue;
  const keepPositions=new Set(),removed=[];
  for(let i=0;i<doc.i.length;i++){
   const date=index?.dates?.[doc.i[i]]||null;
   if(date&&date<event.from)keepPositions.add(i);
   else removed.push({index:doc.i[i],date});
  }
  if(!removed.length)continue;
  const filtered={...doc};
  for(const key of ["i","o","h","l","c","v"]){
   if(Array.isArray(doc[key]))filtered[key]=doc[key].filter((_,i)=>keepPositions.has(i));
  }
  filteredDocuments[ticker]=filtered;
  excludedBars+=removed.length;
  excludedBarsByTicker[ticker]={eventId:event.id,effectiveDate:event.from,removedBars:removed.length,
   firstRemovedDate:removed.find(x=>x.date)?.date||null,lastRemovedDate:removed.filter(x=>x.date).at(-1)?.date||null,
   lastRetainedDate:doc.i.map((idx,i)=>({idx,i,date:index?.dates?.[idx]||null})).filter(x=>keepPositions.has(x.i)).at(-1)?.date||null};
 }
 return {documents:filteredDocuments,events:delistingEvents,excludedBars,excludedBarsByTicker};
}
const HARD_REGIME_CLASSIFICATIONS=new Set(["reported_final_delisting","inactive_market_mandatory_delisting_process"]);
export function applyListingStatusExclusions(variants,events=[]){
 const delistingEvents=events.filter(event=>HARD_REGIME_CLASSIFICATIONS.has(event.classification));
 const filtered={};
 for(const [name,signals] of Object.entries(variants)){
  filtered[name]=name==="rawUnscreened"?signals:excludeResearchQuarantine(signals,delistingEvents).kept;
 }
 const audit=excludeResearchQuarantine(variants.baseline||[],delistingEvents);
 return {variants:filtered,events:delistingEvents,audit};
}
function runPeriod(signals,{fromYear,toYear,costBpsPerSide,marketDates=[],startingCapital=STARTING_CAPITAL,maxPositions=MAX_POSITIONS,includeDetails=true}={}){
 const eligible=signals.filter(s=>Number(s.entryDate.slice(0,4))>=fromYear&&Number(s.exitDate.slice(0,4))<=toYear);
 const byEntryDate=new Map();
 for(const s of eligible){if(!byEntryDate.has(s.entryDate))byEntryDate.set(s.entryDate,[]);byEntryDate.get(s.entryDate).push(s);}
 const dates=marketDates.filter(d=>Number(d.slice(0,4))>=fromYear&&Number(d.slice(0,4))<=toYear).sort();
 if(!dates.length)return {period:{fromYear,toYear},costBpsPerSide,startingCapital,endingEquity:startingCapital,totalReturnPct:0,cagrPct:null,maxDrawdownPct:0,tradeCount:0,closedPositions:0,openPositionsAtEnd:0,metrics:{},equityCurve:[]};
 let cash=startingCapital;const open=new Map(),closed=[];let peak=startingCapital,maxDd=0;const curve=[];
 const feeRate=costBpsPerSide/10000;
 for(const date of dates){
  // Mark positions at the current ticker close when that ticker traded.
  for(const p of open.values()){
   const point=p.path.find(x=>x.date===date);if(point)p.lastPrice=point.close;
  }
  // Exit positions at their pre-defined fifth subsequent ticker-bar close.
  for(const [ticker,p] of [...open.entries()]){
   if(p.exitDate!==date)continue;
   const proceeds=p.units*p.lastPrice,exitFee=proceeds*feeRate;
   cash+=proceeds-exitFee;
   closed.push({...p,exitProceeds:proceeds,exitFee,netPnl:proceeds-exitFee-p.entryCost-p.entryFee,
    netReturnPct:((proceeds-exitFee)/(p.entryCost+p.entryFee)-1)*100});
   open.delete(ticker);
  }
  // At most one position per ticker; rank same-day candidates by momentum20, then volume acceleration, then ticker.
  const candidates=(byEntryDate.get(date)||[]).filter(s=>!open.has(s.ticker))
   .sort((a,b)=>b.rankMomentum-a.rankMomentum||b.rankVolume-a.rankVolume||a.ticker.localeCompare(b.ticker));
  for(const s of candidates){
   if(open.size>=maxPositions)break;
   const equityNow=cash+[...open.values()].reduce((sum,p)=>sum+p.units*p.lastPrice,0);
   const desired=equityNow*SLOT_FRACTION;
   const affordable=cash/(1+feeRate),notional=Math.min(desired,affordable);
   if(notional<=0)break;
   const entryFee=notional*feeRate,units=notional/s.entryPrice;
   cash-=notional+entryFee;
   open.set(s.ticker,{...s,units,entryCost:notional,entryFee,lastPrice:s.entryPrice});
  }
  const equity=cash+[...open.values()].reduce((sum,p)=>sum+p.units*p.lastPrice,0);
  peak=Math.max(peak,equity);maxDd=Math.min(maxDd,(equity/peak-1)*100);
  curve.push({date,equity:round(equity,2),cash:round(cash,2),openPositions:open.size});
 }
 const endingEquity=cash+[...open.values()].reduce((sum,p)=>sum+p.units*p.lastPrice,0);
 const rets=closed.map(x=>x.netReturnPct),wins=closed.filter(x=>x.netPnl>0),losses=closed.filter(x=>x.netPnl<0);
 const grossProfit=wins.reduce((s,x)=>s+x.netPnl,0),grossLoss=Math.abs(losses.reduce((s,x)=>s+x.netPnl,0));
 const biggestWinners=[...closed].sort((a,b)=>b.netPnl-a.netPnl).slice(0,10);
 const biggestLosers=[...closed].sort((a,b)=>a.netPnl-b.netPnl).slice(0,10);
 const extremeMoves=closed.filter(x=>Math.abs(x.netReturnPct)>20);
 const concentrationAudit={tradesWithAbsoluteNetReturnOver20Pct:extremeMoves.length,
  positiveMovesOver20Pct:extremeMoves.filter(x=>x.netReturnPct>20).length,
  negativeMovesBelowMinus20Pct:extremeMoves.filter(x=>x.netReturnPct< -20).length,
  topFiveWinnersShareOfGrossProfitPct:grossProfit>0?round(100*biggestWinners.slice(0,5).reduce((s,x)=>s+x.netPnl,0)/grossProfit,2):null,
  topFiveLosersShareOfGrossLossPct:grossLoss>0?round(100*Math.abs(biggestLosers.slice(0,5).reduce((s,x)=>s+x.netPnl,0))/grossLoss,2):null,
  largestWinners:biggestWinners.slice(0,5).map(x=>({ticker:x.ticker,entryDate:x.entryDate,exitDate:x.exitDate,netReturnPct:round(x.netReturnPct,4)})),
  largestLosers:biggestLosers.slice(0,5).map(x=>({ticker:x.ticker,entryDate:x.entryDate,exitDate:x.exitDate,netReturnPct:round(x.netReturnPct,4)}))};
 const days=Math.max(1,(Date.parse(dates.at(-1))-Date.parse(dates[0]))/86400000);
 const totalReturnPct=(endingEquity/startingCapital-1)*100;
 const cagrPct=(Math.pow(endingEquity/startingCapital,365/days)-1)*100;
 const exposureDays=curve.reduce((s,x)=>s+(x.openPositions>0?1:0),0);
 return {period:{fromYear,toYear,firstMarkDate:dates[0],lastMarkDate:dates.at(-1)},
  assumptions:{startingCapital,maxPositions,slotFractionPct:SLOT_FRACTION*100,onePositionPerTicker:true,
   entry:"ticker close on first available traded bar after signal",exit:"close after five subsequent ticker-traded bars",
   feeAndSlippage:"combined illustrative cost charged on each side; not the user's actual broker tariff",
   costBpsPerSide,benchmark:"not available in the validated input dataset; cash is the only reference"},
  startingCapital,endingEquity:round(endingEquity,2),totalReturnPct:round(totalReturnPct,4),cagrPct:round(cagrPct,4),
  maxDrawdownPct:round(maxDd,4),tradeCount:closed.length,openPositionsAtEnd:open.size,
  winRatePct:closed.length?round(100*wins.length/closed.length,2):null,
  averageNetTradeReturnPct:round(mean(rets),4),medianNetTradeReturnPct:round(quantile(rets,.5),4),
  profitFactor:grossLoss?round(grossProfit/grossLoss,4):(grossProfit>0?null:0),
  totalEntryAndExitCosts:round(closed.reduce((s,x)=>s+x.entryFee+x.exitFee,0),2),
  concentrationAudit,
  timeInMarketPct:round(100*exposureDays/curve.length,2),
  ...(includeDetails?{equityCurve:curve,
   closedTrades:closed.map(x=>({ticker:x.ticker,signalDate:x.signalDate,entryDate:x.entryDate,exitDate:x.exitDate,
    entryPrice:x.entryPrice,exitPrice:x.lastPrice,netPnl:round(x.netPnl,2),netReturnPct:round(x.netReturnPct,4)}))}:{})
 };
}

export function buildEconomicRobustnessAudit(scenarios=[]){
 const requiredCosts=[10,25,50];
 const byCost=new Map(scenarios.map(s=>[s.costBpsPerSide,s]));
 const metric=(cost,variant="baseline",period="validation2023")=>{
  const result=byCost.get(cost)?.[variant]?.[period];
  return result?{costBpsPerSide:cost,variant,totalReturnPct:result.totalReturnPct,
   maxDrawdownPct:result.maxDrawdownPct,profitFactor:result.profitFactor,tradeCount:result.tradeCount}:null;
 };
 const costStress=requiredCosts.map(cost=>metric(cost)).filter(Boolean);
 const base25=metric(25),extreme25=metric(25,"excludeExtreme"),combined25=metric(25,"excludeStaleAndExtreme");
 const freshness25=byCost.get(25)?.freshnessSensitivity??[];
 const freshnessThresholds=freshness25.map(g=>({gateId:g.gate?.id??null,
  totalReturnPct:g.validation2023?.totalReturnPct??null,maxDrawdownPct:g.validation2023?.maxDrawdownPct??null,
  profitFactor:g.validation2023?.profitFactor??null,tradeCount:g.validation2023?.tradeCount??null}));
 const hasCompleteMetrics=x=>Boolean(x&&Number.isFinite(x.totalReturnPct)&&Number.isFinite(x.maxDrawdownPct)&&
  Number.isFinite(x.profitFactor)&&Number.isFinite(x.tradeCount)&&x.tradeCount>=0);
 const returns=freshnessThresholds.map(x=>x.totalReturnPct).filter(Number.isFinite);
 const freshnessSpread=returns.length>1?round(Math.max(...returns)-Math.min(...returns),4):null;
 const cost50=costStress.find(x=>x.costBpsPerSide===50);
 const costSensitive=Boolean(cost50&&(cost50.totalReturnPct<=0||!Number.isFinite(cost50.profitFactor)||cost50.profitFactor<=1));
 const extremeMoveDrop=base25&&extreme25?round(base25.totalReturnPct-extreme25.totalReturnPct,4):null;
 const combinedScreenDrop=base25&&combined25?round(base25.totalReturnPct-combined25.totalReturnPct,4):null;
 const extremeMoveDependence=extremeMoveDrop!==null&&extremeMoveDrop>=10;
 const combinedScreenDependence=combinedScreenDrop!==null&&combinedScreenDrop>=10;
 const freshnessSensitive=freshnessSpread!==null&&freshnessSpread>=10;
 const requiredMetrics=[
  ...requiredCosts.map(cost=>({key:`cost_${cost}`,ok:hasCompleteMetrics(metric(cost))})),
  {key:"baseline_25bps",ok:hasCompleteMetrics(base25)},
  {key:"exclude_extreme_25bps",ok:hasCompleteMetrics(extreme25)},
  {key:"exclude_stale_and_extreme_25bps",ok:hasCompleteMetrics(combined25)},
  {key:"freshness_threshold_variants",ok:freshnessThresholds.length===CORE20_FRESHNESS_GATES.length&&
   CORE20_FRESHNESS_GATES.every(gate=>freshnessThresholds.filter(x=>x.gateId===gate.id).length===1&&
    hasCompleteMetrics(freshnessThresholds.find(x=>x.gateId===gate.id)))}
 ];
 const missingEvidence=requiredMetrics.filter(x=>!x.ok).map(x=>x.key);
 const blockers=[
  "No untouched out-of-sample holdout is available; 2024-2026 is previously viewed diagnostic data.",
  "No verified EGX total-return benchmark is available for relative performance assessment.",
  "Corporate-action adjustment and dividend cash flows are not independently certified.",
  "A complete point-in-time listed/suspended universe and effective-dated identity ledger are not populated.",
  "Execution realism remains incomplete: close-based fills, liquidity capacity, partial fills, queue position, taxes and measured market impact are not modeled."
 ];
 if(missingEvidence.length)blockers.unshift("Economic robustness evidence is incomplete: "+missingEvidence.join(", ")+".");
 const fragile=costSensitive||extremeMoveDependence||combinedScreenDependence||freshnessSensitive;
 return {
  status:missingEvidence.length?"incomplete_evidence":fragile?"fragile_to_cost_or_data_screening":"exploratory_not_yet_robust",
  evidenceCoverage:{complete:missingEvidence.length===0,required:requiredMetrics.map(x=>x.key),missing:missingEvidence},
  costStress:{scenarios:costStress,"50BpsFailsPositiveNetEdge":costSensitive},
  extremeMoveSensitivity:{baselineAt25Bps:base25,excludingExtremeMovesAt25Bps:extreme25,
   excludingStaleAndExtremeAt25Bps:combined25,
   returnDifferencePercentagePoints:extremeMoveDrop,
   combinedScreenReturnDifferencePercentagePoints:combinedScreenDrop,
   materialDependence:extremeMoveDependence||combinedScreenDependence},
  freshnessThresholdSensitivity:{costBpsPerSide:25,thresholds:freshnessThresholds,
   returnSpreadPercentagePoints:freshnessSpread,materialThresholdDependence:freshnessSensitive,
   selectionPolicy:"Do not choose a freshness threshold using the 2023 validation year; pre-register it on development data, then test once on a genuinely untouched holdout."},
  productionGate:{eligible:false,blockers}
 };
}

export function runPortfolioSimulation(index,docs,{startingCapital=STARTING_CAPITAL,maxPositions=MAX_POSITIONS,costs=COSTS_BPS_PER_SIDE,researchExclusions=[]}={}){
 const names=Array.isArray(index?.tickers)?index.tickers:Object.values(index?.tickers||{});
 const listingData=filterDocumentsAfterDelisting(index,docs,researchExclusions);
 const researchDocs=listingData.documents;
 const barsByTicker={},audit={tickerFilesExpected:names.length,tickerFilesLoaded:0,tickerFilesMissing:0,shortHistoryTickers:0};
 for(const ticker of names){
  const doc=researchDocs[ticker];if(!doc){audit.tickerFilesMissing++;continue;}
  audit.tickerFilesLoaded++;
  const {bars}=normalizeSeries(index,doc);barsByTicker[ticker]=bars;
  if(bars.length<206)audit.shortHistoryTickers++;
 }
 const built=buildObservations(index,researchDocs,{horizon:5,minIndex:200});
 const prepared=prepareSignals(built.rows,barsByTicker);
 const quality=auditSignalDataQuality(prepared.selected);
 const listingStatus=applyListingStatusExclusions(quality.variants,researchExclusions);
 const eventWindowEvents=researchExclusions.filter(event=>!HARD_REGIME_CLASSIFICATIONS.has(event.classification));
 const quarantine=excludeResearchQuarantine(listingStatus.variants.baseline,eventWindowEvents);
 const scenarios=[];
 const baselineSignals=listingStatus.variants.baseline;
 for(const cost of costs){
  const variants={};
  const allVariants={...listingStatus.variants,excludeFlaggedEventWindows:quarantine.kept};
  for(const [variant,signals] of Object.entries(allVariants)){
   variants[variant]={eligibleSignals:signals.length,
    validation2023:runPeriod(signals,{fromYear:2023,toYear:2023,costBpsPerSide:cost,marketDates:index.dates||[],startingCapital,maxPositions}),
    previouslyViewedDiagnostic2024to2026:runPeriod(signals,{fromYear:2024,toYear:2026,costBpsPerSide:cost,marketDates:index.dates||[],startingCapital,maxPositions})};
  }
  const freshnessByCost=CORE20_FRESHNESS_GATES.map(gate=>{
   const isFresh=signal=>core20LookbackFresh(signal,gate);
   const freshSignals=baselineSignals.filter(isFresh);
   const freshExcludeExtreme=listingStatus.variants.excludeStaleAndExtreme.filter(isFresh);
   const freshExcludeEventWindows=quarantine.kept.filter(isFresh);
   const extremeAndEventQuarantined=excludeResearchQuarantine(
    listingStatus.variants.excludeStaleAndExtreme,eventWindowEvents).kept.filter(isFresh);
   const summarizeFreshnessVariant=(id,signals)=>({id,eligibleSignals:signals.length,
    retentionOfFreshPct:freshSignals.length?round(100*signals.length/freshSignals.length,2):null,
    validation2023:runPeriod(signals,{fromYear:2023,toYear:2023,costBpsPerSide:cost,marketDates:index.dates||[],startingCapital,maxPositions,includeDetails:false}),
    previouslyViewedDiagnostic2024to2026:runPeriod(signals,{fromYear:2024,toYear:2026,costBpsPerSide:cost,marketDates:index.dates||[],startingCapital,maxPositions,includeDetails:false})});
   return {gate,eligibleSignals:freshSignals.length,
    retentionPct:baselineSignals.length?round(100*freshSignals.length/baselineSignals.length,2):null,
    validation2023:runPeriod(freshSignals,{fromYear:2023,toYear:2023,costBpsPerSide:cost,marketDates:index.dates||[],startingCapital,maxPositions,includeDetails:false}),
    previouslyViewedDiagnostic2024to2026:runPeriod(freshSignals,{fromYear:2024,toYear:2026,costBpsPerSide:cost,marketDates:index.dates||[],startingCapital,maxPositions,includeDetails:false}),
    robustnessVariants:[
     summarizeFreshnessVariant("fresh_only",freshSignals),
     summarizeFreshnessVariant("fresh_excluding_extreme_moves",freshExcludeExtreme),
     summarizeFreshnessVariant("fresh_excluding_flagged_event_windows",freshExcludeEventWindows),
     summarizeFreshnessVariant("fresh_excluding_extreme_and_flagged_events",extremeAndEventQuarantined)
    ]};
  });
  scenarios.push({costBpsPerSide:cost,...variants,freshnessSensitivity:freshnessByCost});
 }
 return {schema_version:1,status:"exploratory_portfolio_simulation_not_validated",
  dataset:{source_repository:"sayedyehia1994-collab/egx-screener-site",asof:index.asof||null,
   dateRange:{from:index.dates?.[0]||null,to:index.dates?.at(-1)||null},
   tickerCount:names.length,audit:{...audit,...built.audit}},
  model:{id:MODEL.id,factors:MODEL.factors,threshold:"each factor at or above its 2019-2022 development 60th percentile",
   sameDayRanking:"momentum20 descending, then volumeAcceleration5v20 descending, then ticker code",
   developmentYears:"2019-2022",validationYear:2023,
   diagnosticYears:"2024-2026; previously inspected in earlier research, not an untouched holdout",
   horizonTickerBars:5},
  portfolioRules:{startingCapital,maxPositions,slotFractionPct:SLOT_FRACTION*100,
   maxGrossExposurePct:100,onePositionPerTicker:true,signalSelection:"top-ranked eligible signals on each entry date until slots or cash are exhausted",
   positionSizing:"10% of current marked equity per new position, capped by available cash",
   cashInterestPct:0,shortSelling:false,leverage:false,
   timing:"entries and exits at ticker close; no use of the historical open proxy"},
  signalAudit:{eligibleModelSignals:prepared.selected.length,developmentCutoffs:prepared.cuts},
  dataQualityAudit:{thresholds:quality.thresholds,flaggedCounts:quality.flaggedCounts,lookbackFreshness:quality.lookbackFreshness,suspiciousSignalSamples:quality.samples,diagnosticBreakdown:quality.diagnosticBreakdown},
  listingStatusAudit:{events:listingStatus.events,excludedBars:listingData.excludedBars,excludedBarsByTicker:listingData.excludedBarsByTicker,excludedSignals:listingStatus.audit.excludedCount,excludedSamples:listingStatus.audit.quarantined.slice(0,100),status:"reported_final_delistings_removed_before_feature_and_signal_generation_primary_exchange_notice_still_required"},
  flaggedEventWindowSensitivity:{events:eventWindowEvents,excludedSignals:quarantine.excludedCount,excludedSamples:quarantine.quarantined.slice(0,100),status:"sensitivity_variant_only_not_certified_adjustment"},
  scenarios,
  economicRobustnessAudit:buildEconomicRobustnessAudit(scenarios),
  benchmarkStatus:"No verified EGX index total-return series was found in the supplied historical dataset; no index outperformance claim is made.",
  decision:"Research only. This simulation does not approve a BUY signal or production forecast.",
  limitations:[
   "2024-2026 is a previously viewed diagnostic period, not an untouched holdout.",
   "All prices are the current chart-data basis; corporate-action adjustment and dividend treatment are not independently certified.",
   "Extreme five-ticker-bar returns are explicitly counted and surfaced because unverified corporate actions or data discontinuities can dominate compounded portfolio results; inspect the concentration audit before interpreting headline returns.",
   "All model features and signals are built after removing reported post-delisting bars for ALEX, EITP, MKIT, NBKE, NCGC, PACH, SMPP, SUCE, TORA and WATP; rawUnscreened is raw only with respect to stale-path and extreme-move screening, not listing-status exclusions.",
   "The primary baseline also excludes five-bar paths spanning more than 14 calendar days or containing an interbar gap over 5 calendar days.",
   "The primary baseline does not exclude stale core-20 feature lookbacks; strict/moderate/relaxed lookback freshness results are reported as sensitivity variants only and do not select a production threshold.",
   "The ten registered final-delisting dates remain subject to original-notice and vendor instrument-status reconciliation. For PACH, SUCE, TORA and WATP, EGX October 2026 Annex (9) confirms OTC classification, while the exact effective dates still rely on reproduced committee notices; these bars are quarantined from the primary EGX baseline without rewriting raw history.",
   "The known delisting register is not a complete point-in-time listing history. Unknown delisted or suspended instruments may remain in the historical dataset.",
   "Extreme-move sensitivity uses 20% close-to-close and 30% intraday-range thresholds; these flag suspicious windows but do not prove a corporate action or data error.",
   "Manual research-quarantine windows are source-linked review flags, not official exchange correction notices; excluded-window results are sensitivity variants only and must not be presented as adjusted or verified prices.",
   "The strict exclusion variants may remove genuine exchange-limit moves or valid corporate actions; they are sensitivity analyses, not a replacement for verified corporate-action adjustment.",
   "The current surviving ticker universe creates survivorship bias; no point-in-time universe.",
   "Returns depend on assumed per-side cost scenarios (10, 25 and 50 basis points); these are illustrative, not actual brokerage fees or measured market impact.",
   "No EGX benchmark series was available in the verified inputs; cash is not a market benchmark.",
   "Historical open is a previous-close proxy and is not used; entries/exits are close-based and may not be executable at those prices.",
   "The strategy ranking and thresholds are exploratory and inherit prior model-selection bias.",
    "Economic robustness audit stress-tests transaction costs, extreme-move dependence and lookback-freshness threshold sensitivity; no threshold may be selected from the 2023 validation year.",
   "The simulation is long-only, no leverage, 10 equal target slots; it does not model exchange price limits, partial fills, order queue, market impact, taxes or liquidity capacity.",
   "Daily mark-to-market uses the full EGX session calendar; each ticker carries its last available traded-bar close on non-trading sessions.",
   "No corporate-action cash flows or dividends are included."
  ]};
}
async function main(){
 const args=process.argv.slice(2),value=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
 const dir=resolve(value("--input-dir","../egx-screener-site")),out=resolve(value("--out","/tmp/egx-portfolio-simulation.json"));
 const exclusionsPath=resolve(value("--exclusions","data/reference/research-exclusion-events.json"));
 const researchExclusions=JSON.parse(await readFile(exclusionsPath,"utf8")).events||[];
 const index=JSON.parse(await readFile(join(dir,"chart-data-index.json"),"utf8"));
 const names=Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{});index.tickers=names;
 const docs={};for(let start=0;start<names.length;start+=20){
  const batch=await Promise.all(names.slice(start,start+20).map(async t=>[t,JSON.parse(await readFile(join(dir,"chart-data",t+".json"),"utf8"))]));
  for(const [t,d] of batch)docs[t]=d;
 }
 const report=runPortfolioSimulation(index,docs,{researchExclusions});
 await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+"\n");
 const periodSummary=p=>({startingCapital:p.startingCapital,endingEquity:p.endingEquity,totalReturnPct:p.totalReturnPct,
  maxDrawdownPct:p.maxDrawdownPct,tradeCount:p.tradeCount,winRatePct:p.winRatePct,profitFactor:p.profitFactor});
 console.log(JSON.stringify({output:out,status:report.status,dataset:report.dataset,model:report.model,
  dataQualityAudit:report.dataQualityAudit,flaggedEventWindowSensitivity:report.flaggedEventWindowSensitivity,
  scenarios:report.scenarios.map(s=>({
   costBpsPerSide:s.costBpsPerSide,
   variants:Object.fromEntries(Object.entries(s).filter(([k])=>k!=="costBpsPerSide"&&k!=="freshnessSensitivity").map(([k,v])=>[k,{
    eligibleSignals:v.eligibleSignals,validation2023:periodSummary(v.validation2023),
    diagnostic2024to2026:periodSummary(v.previouslyViewedDiagnostic2024to2026)}])),
   freshnessSensitivity:s.freshnessSensitivity.map(v=>({gate:v.gate,eligibleSignals:v.eligibleSignals,retentionPct:v.retentionPct,
    validation2023:periodSummary(v.validation2023),diagnostic2024to2026:periodSummary(v.previouslyViewedDiagnostic2024to2026)}))
  }))
 },null,2));
}
if(process.argv[1]&&new URL(import.meta.url).pathname===resolve(process.argv[1]))main().catch(e=>{console.error(e);process.exitCode=1;});
