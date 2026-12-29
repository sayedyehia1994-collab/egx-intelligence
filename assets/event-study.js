/* Event-study labels for one instrument's chronological OHLCV series.
 * Forward outcomes are research labels, never contemporaneous features/signals.
 * Entry begins at the next bar open to avoid same-close execution assumptions.
 */
(function(root){
  "use strict";
  const finite=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isFinite(Number(v));
  const num=v=>finite(v)?Number(v):null;
  const median=values=>{if(!values.length)return null;const a=[...values].sort((x,y)=>x-y),m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2;};
  function extractEvents(rows){
    if(!Array.isArray(rows))throw new TypeError("rows must be an array");
    const fields=["upwardBreakout","upwardRetest","failedUpwardBreakout","upwardContinuation"],events=[];
    rows.forEach((row,index)=>{if(!row||typeof row!=="object")return;for(const field of fields)if(row[field])events.push({index,type:field,date:row[field].date??row.date??null,level:row[field].level??null});});
    return events;
  }
  function study(bars,events,options={}){
    if(!Array.isArray(bars)||!Array.isArray(events))throw new TypeError("bars and events must be arrays");
    const horizons=options.horizons??[1,5,10,20],roundTripCostBps=options.roundTripCostBps??0;
    if(!Array.isArray(horizons)||!horizons.length||horizons.some(h=>!Number.isInteger(h)||h<1)||new Set(horizons).size!==horizons.length)throw new TypeError("horizons must be unique positive integers");
    if(!Number.isFinite(roundTripCostBps)||roundTripCostBps<0||roundTripCostBps>=10000)throw new TypeError("roundTripCostBps must be in [0,10000)");
    const ordered=[...events].sort((a,b)=>a.index-b.index||String(a.type).localeCompare(String(b.type)));
    for(const e of ordered)if(!Number.isInteger(e.index)||e.index<0||e.index>=bars.length||typeof e.type!=="string"||!e.type)throw new TypeError("each event needs a valid index and non-empty type");
    const samples=[];
    for(const e of ordered){
      const entryIndex=e.index+1;
      for(const horizon of horizons){
        const exitIndex=entryIndex+horizon-1;
        if(entryIndex>=bars.length||exitIndex>=bars.length){samples.push({type:e.type,eventIndex:e.index,eventDate:e.date??bars[e.index]?.date??null,horizon,status:"insufficient_forward_bars",entryDate:null,outcomeAvailableDate:null});continue;}
        const entry=num(bars[entryIndex]?.open),exit=num(bars[exitIndex]?.close);
        const highs=bars.slice(entryIndex,exitIndex+1).map(b=>num(b?.high)),lows=bars.slice(entryIndex,exitIndex+1).map(b=>num(b?.low));
        if(entry===null||entry<=0||exit===null||highs.some(v=>v===null)||lows.some(v=>v===null)){
          samples.push({type:e.type,eventIndex:e.index,eventDate:e.date??bars[e.index]?.date??null,horizon,status:"invalid_forward_ohlc",entryDate:bars[entryIndex]?.date??null,outcomeAvailableDate:bars[exitIndex]?.date??null});continue;
        }
        const grossReturnPct=(exit/entry-1)*100,netReturnPct=grossReturnPct-roundTripCostBps/100;
        const mfePct=(Math.max(...highs)/entry-1)*100,maePct=(Math.min(...lows)/entry-1)*100;
        samples.push({type:e.type,eventIndex:e.index,eventDate:e.date??bars[e.index]?.date??null,level:e.level??null,horizon,status:"complete",entryIndex,entryDate:bars[entryIndex]?.date??null,entryPrice:entry,exitPrice:exit,exitIndex,exitDate:bars[exitIndex]?.date??null,outcomeAvailableDate:bars[exitIndex]?.date??null,grossReturnPct,netReturnPct,mfePct,maePct,roundTripCostBps});
      }
    }
    const complete=samples.filter(s=>s.status==="complete");
    for(const s of complete)s.overlapsPriorOutcome=complete.some(p=>p!==s&&p.eventIndex<s.eventIndex&&p.exitIndex>=s.entryIndex&&p.horizon===s.horizon);
    const groups=[];
    for(const type of [...new Set(samples.map(s=>s.type))])for(const horizon of horizons){
      const rows=samples.filter(s=>s.type===type&&s.horizon===horizon&&s.status==="complete");
      const independent=rows.filter(s=>!s.overlapsPriorOutcome),returns=rows.map(s=>s.netReturnPct),mfe=rows.map(s=>s.mfePct),mae=rows.map(s=>s.maePct);
      groups.push({type,horizon,n:rows.length,nonOverlappingN:independent.length,overlappingN:rows.filter(s=>s.overlapsPriorOutcome).length,winRatePct:rows.length?rows.filter(s=>s.netReturnPct>0).length/rows.length*100:null,meanNetReturnPct:rows.length?returns.reduce((a,b)=>a+b,0)/rows.length:null,medianNetReturnPct:median(returns),meanMfePct:rows.length?mfe.reduce((a,b)=>a+b,0)/rows.length:null,meanMaePct:rows.length?mae.reduce((a,b)=>a+b,0)/rows.length:null,nonOverlappingMeanNetReturnPct:independent.length?independent.reduce((a,s)=>a+s.netReturnPct,0)/independent.length:null});
    }
    return {methodology:{unitOfAnalysis:"one instrument per chronological OHLCV series",eventToEntry:"next bar open; never event-bar close",horizon:"number of bars from entry bar through exit close",costModel:"fixed round-trip basis-point deduction from gross percentage return",forwardOutcomesAreLabels:true,overlapWarning:"overlapping forward windows are flagged; non-overlapping counts and means are reported separately",notInvestmentAdvice:true},parameters:{horizons,roundTripCostBps},samples,summary:groups,counts:{events:ordered.length,complete:complete.length,insufficient:samples.filter(s=>s.status==="insufficient_forward_bars").length,invalid:samples.filter(s=>s.status==="invalid_forward_ohlc").length}};
  }
  root.EGXEventStudy={extractEvents,study};
})(typeof window!=="undefined"?window:globalThis);
