/* Retrospective event study for confirmed technical observations; never a live signal. */
(function(root){
 "use strict";
 const finite=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isFinite(Number(v));
 const num=v=>finite(v)?Number(v):null;
 const median=values=>{const sorted=[...values].sort((a,b)=>a-b),m=Math.floor(sorted.length/2);return sorted.length%2?sorted[m]:(sorted[m-1]+sorted[m])/2;};
 const wilson95=(successes,total)=>{
  if(!total)return {lower:null,upper:null};
  const z=1.959963984540054,p=successes/total,z2=z*z,denominator=1+z2/total,center=(p+z2/(2*total))/denominator,margin=z*Math.sqrt((p*(1-p)+z2/(4*total))/total)/denominator;
  return {lower:Number(Math.max(0,center-margin).toFixed(6)),upper:Number(Math.min(1,center+margin).toFixed(6))};
 };
 function analyze(bars,calculation,options={}){
  const engine=root.EGXTechnicalEngine,patternsEngine=root.EGXTechnicalPatterns;
  if(!engine||!patternsEngine)throw new Error("Technical indicator and pattern engines must be loaded first");
  const validation=engine.validateBars(bars);
  if(!validation.valid)return {status:"blocked",reason:"invalid_ohlcv",validation,events:[],summary:[]};
  const horizons=options.horizons??[5,10,20],roundTripCostBps=options.roundTripCostBps??0;
  const ticker=options.ticker===undefined||options.ticker===null?null:options.ticker;
  if(ticker!==null&&(typeof ticker!=="string"||!ticker.trim()))throw new TypeError("ticker must be a non-empty string when supplied");
  if(!Array.isArray(horizons)||!horizons.length||horizons.some(h=>!Number.isInteger(h)||h<1)||new Set(horizons).size!==horizons.length)throw new TypeError("horizons must be unique positive integers");
  if(!Number.isFinite(roundTripCostBps)||roundTripCostBps<0||roundTripCostBps>=10000)throw new TypeError("roundTripCostBps must be in [0,10000)");
  const detected=patternsEngine.analyze(bars,calculation,options.patternOptions??{});
  if(detected.status!=="descriptive_pattern_observations_only")return {status:"blocked",reason:"pattern_analysis_blocked",validation,events:[],summary:[]};
  const volumeThresholds={subdued:options.relativeVolumeSubdued??0.75,elevated:options.relativeVolumeElevated??1.5};
  if(!Number.isFinite(volumeThresholds.subdued)||!Number.isFinite(volumeThresholds.elevated)||volumeThresholds.subdued<0||volumeThresholds.elevated<=volumeThresholds.subdued)throw new TypeError("relative-volume thresholds must be non-negative and elevated must exceed subdued");
  const atrRegimeLookback=options.atrRegimeLookback??252,atrRegimeMinimumHistory=options.atrRegimeMinimumHistory??60;
  if(!Number.isInteger(atrRegimeLookback)||atrRegimeLookback<2||!Number.isInteger(atrRegimeMinimumHistory)||atrRegimeMinimumHistory<2||atrRegimeMinimumHistory>atrRegimeLookback)throw new TypeError("ATR regime history settings are invalid");
  const calculationRows=Array.isArray(calculation?.rows)?calculation.rows:[];
  const dateToIndex=new Map(bars.map((bar,i)=>[bar.date,i]));
  const additionalEvents=options.additionalEvents??[];
  if(!Array.isArray(additionalEvents))throw new TypeError("additionalEvents must be an array");
  const breakoutFields=["upwardBreakout","upwardRetest","failedUpwardBreakout","upwardContinuation"];
  const engineBreakoutEvents=(Array.isArray(calculation?.rows)?calculation.rows:[]).flatMap((row,index)=>breakoutFields.filter(field=>row?.[field]).map(field=>{
   const observationDate=row[field].date??bars[index]?.date;
   return {type:field,source:"technical_breakout",direction:"up",level:row[field].level??null,eventDate:observationDate,confirmedDate:observationDate,breakoutDate:row[field].breakoutDate??observationDate,barsSinceBreakout:row[field].barsSinceBreakout??null,zoneTouches:row[field].zoneTouches??null,relativeVolume:num(row[field].relativeVolume)};
  }));
  for(const event of additionalEvents){
   if(!event||typeof event.type!=="string"||!event.type.trim()||typeof event.eventDate!=="string"||typeof event.confirmedDate!=="string"||event.eventDate>event.confirmedDate||!dateToIndex.has(event.eventDate)||!dateToIndex.has(event.confirmedDate))throw new TypeError("additional events require eventDate and confirmedDate within the supplied bars, with eventDate no later than confirmation");
  }
  const raw=[...detected.divergences,...detected.patterns].map(event=>({event,source:"technical_pattern"})).concat(engineBreakoutEvents.map(event=>({event,source:"technical_breakout"})),additionalEvents.map(event=>({event,source:typeof event.source==="string"&&event.source.trim()?event.source:"external_event"})));
  const seen=new Set(),events=[];
  for(const item of raw){
   const event=item.event;
   const key=JSON.stringify([item.source,event.type,event.confirmedDate,event.eventDate??event.confirmedDate,num(event.level)]);
   if(seen.has(key))continue;seen.add(key);
   const eventIndex=dateToIndex.get(event.confirmedDate);
   if(eventIndex===undefined)continue;
   const baseClose=num(bars[eventIndex].close),entryIndex=eventIndex+1,featureRow=calculationRows[eventIndex]??{};
   const relativeVolume=num(event.eventDetails?.relativeVolume??event.relativeVolume??featureRow.relativeVolume);
   const atrValue=num(featureRow.atr),atrPct=atrValue!==null&&baseClose!==null&&baseClose>0?atrValue/baseClose*100:null;
   const priorAtrPct=bars.slice(Math.max(0,eventIndex-atrRegimeLookback),eventIndex).map((bar,offset)=>{
    const index=Math.max(0,eventIndex-atrRegimeLookback)+offset,row=calculationRows[index]??{},atr=num(row.atr),close=num(bar.close);
    return atr!==null&&close!==null&&close>0?atr/close*100:null;
   }).filter(value=>value!==null);
   const atrPercentile=atrPct!==null&&priorAtrPct.length>=atrRegimeMinimumHistory?priorAtrPct.filter(value=>value<=atrPct).length/priorAtrPct.length:null;
   const atrRegime=atrPercentile===null?"unavailable":atrPercentile<=0.25?"low":atrPercentile>=0.75?"high":"middle";
   const relativeVolumeBucket=relativeVolume===null?"unavailable":relativeVolume<volumeThresholds.subdued?"subdued":relativeVolume>=volumeThresholds.elevated?"elevated":"typical";
   const outcomes=[];
   for(const horizon of horizons){
    const targetIndex=eventIndex+horizon;
    if(entryIndex>=bars.length||targetIndex>=bars.length){outcomes.push({horizon,status:"insufficient_forward_bars",forwardReturnPct:null,netForwardReturnPct:null,targetDate:null,entryDate:null,outcomeAvailableDate:null});continue;}
    const entryPrice=num(bars[entryIndex].open),targetClose=num(bars[targetIndex].close);
    const window=bars.slice(entryIndex,targetIndex+1),highs=window.map(bar=>num(bar.high)),lows=window.map(bar=>num(bar.low));
    if(entryPrice===null||entryPrice<=0||targetClose===null||highs.some(v=>v===null)||lows.some(v=>v===null)){
     outcomes.push({horizon,status:"invalid_price",forwardReturnPct:null,netForwardReturnPct:null,targetDate:bars[targetIndex].date,entryDate:bars[entryIndex].date,outcomeAvailableDate:bars[targetIndex].date});continue;
    }
    const forwardReturnPct=Number(((targetClose/entryPrice-1)*100).toFixed(6));
    const netForwardReturnPct=Number((forwardReturnPct-roundTripCostBps/100).toFixed(6));
    const mfePct=Number(((Math.max(...highs)/entryPrice-1)*100).toFixed(6));
    const maePct=Number(((Math.min(...lows)/entryPrice-1)*100).toFixed(6));
    outcomes.push({horizon,status:"measured",forwardReturnPct,netForwardReturnPct,mfePct,maePct,entryIndex,entryDate:bars[entryIndex].date,entryPrice,targetDate:bars[targetIndex].date,outcomeAvailableDate:bars[targetIndex].date,roundTripCostBps});
   }
   events.push({eventType:event.type,eventSource:item.source,eventDate:event.eventDate??event.confirmedDate,confirmedDate:event.confirmedDate,confirmationClose:baseClose,confirmationIndex:eventIndex,eventDetails:{direction:event.direction??null,level:num(event.level),breakoutDate:event.breakoutDate??null,barsSinceBreakout:num(event.barsSinceBreakout),zoneTouches:num(event.zoneTouches),relativeVolume,relativeVolumeBucket,atr:atrValue,atrPct:atrPct===null?null:Number(atrPct.toFixed(6)),atrPercentile:atrPercentile===null?null:Number(atrPercentile.toFixed(6)),atrRegime,adx:num(featureRow.adx)},outcomes});
  }
  const summary=[];
  const groups=[...new Map(events.map(e=>[JSON.stringify([e.eventSource,e.eventType]),[e.eventSource,e.eventType]])).values()];
  groups.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  for(const [eventSource,eventType] of groups){
   for(const horizon of horizons){
    const matching=events.filter(e=>e.eventSource===eventSource&&e.eventType===eventType),measured=matching.map(e=>({event:e,outcome:e.outcomes.find(o=>o.horizon===horizon)})).filter(x=>x.outcome?.status==="measured").sort((a,b)=>a.event.confirmationIndex-b.event.confirmationIndex||a.event.eventDate.localeCompare(b.event.eventDate));
    const sample=measured.map(x=>x.outcome.netForwardReturnPct),nonOverlapping=[];let lastIncludedOutcomeIndex=-1;
    for(const item of measured){const entryIndex=item.event.confirmationIndex+1,exitIndex=item.event.confirmationIndex+horizon;if(entryIndex>lastIncludedOutcomeIndex){nonOverlapping.push(item);lastIncludedOutcomeIndex=exitIndex;}}
    const nonOverlapWins=nonOverlapping.filter(x=>x.outcome.netForwardReturnPct>0).length,nonOverlapWilson=wilson95(nonOverlapWins,nonOverlapping.length);
    summary.push({eventSource,eventType,horizon,sampleSize:sample.length,overlappingSampleSize:sample.length-nonOverlapping.length,nonOverlappingSampleSize:nonOverlapping.length,meanReturnPct:sample.length?Number((sample.reduce((a,b)=>a+b,0)/sample.length).toFixed(6)):null,medianReturnPct:sample.length?Number(median(sample).toFixed(6)):null,positiveShare:sample.length?Number((sample.filter(v=>v>0).length/sample.length).toFixed(6)):null,negativeShare:sample.length?Number((sample.filter(v=>v<0).length/sample.length).toFixed(6)):null,nonOverlappingMeanReturnPct:nonOverlapping.length?Number((nonOverlapping.reduce((a,x)=>a+x.outcome.netForwardReturnPct,0)/nonOverlapping.length).toFixed(6)):null,nonOverlappingPositiveShare:nonOverlapping.length?Number((nonOverlapWins/nonOverlapping.length).toFixed(6)):null,nonOverlappingPositiveShareWilson95Lower:nonOverlapWilson.lower,nonOverlappingPositiveShareWilson95Upper:nonOverlapWilson.upper});
   }
  }
  const crossEventTypeOverlapDiagnostics = horizons.map(horizon => {
   const measured = events.map(event => ({
    event,
    outcome:event.outcomes.find(outcome => outcome.horizon === horizon)
   })).filter(item => item.outcome?.status === "measured").sort((a,b) =>
    a.event.confirmationIndex-b.event.confirmationIndex ||
    a.event.eventSource.localeCompare(b.event.eventSource) ||
    a.event.eventType.localeCompare(b.event.eventType) ||
    a.event.eventDate.localeCompare(b.event.eventDate)
   );
   let overlapPairCount = 0;
   const involvedEventIndices = new Set();
   const overlapPairExamples = [];
   for(let i=0;i<measured.length;i++){
    const left=measured[i],leftExit=left.event.confirmationIndex+horizon;
    for(let j=i+1;j<measured.length;j++){
     const right=measured[j];
     if(right.event.confirmationIndex+1>leftExit)break;
     if(left.event.eventSource===right.event.eventSource&&left.event.eventType===right.event.eventType)continue;
     overlapPairCount++;
     involvedEventIndices.add(i);
     involvedEventIndices.add(j);
     if(overlapPairExamples.length<50)overlapPairExamples.push({
      first:{eventSource:left.event.eventSource,eventType:left.event.eventType,confirmedDate:left.event.confirmedDate},
      second:{eventSource:right.event.eventSource,eventType:right.event.eventType,confirmedDate:right.event.confirmedDate}
     });
    }
   }
   const selected=[];let lastIncludedOutcomeIndex=-1;
   for(const item of measured){
    const entryIndex=item.event.confirmationIndex+1,exitIndex=item.event.confirmationIndex+horizon;
    if(entryIndex>lastIncludedOutcomeIndex){selected.push(item);lastIncludedOutcomeIndex=exitIndex;}
   }
   const wins=selected.filter(item=>item.outcome.netForwardReturnPct>0).length;
   const interval=wilson95(wins,selected.length);
   const returns=selected.map(item=>item.outcome.netForwardReturnPct);
   return {
    horizon,
    measuredEventCount:measured.length,
    distinctEventTypeCount:new Set(measured.map(item=>JSON.stringify([item.event.eventSource,item.event.eventType]))).size,
    crossEventTypeOverlapPairCount:overlapPairCount,
    eventsInCrossEventTypeOverlap:involvedEventIndices.size,
    overlapPairExamples,
    overlapPairExamplesTruncated:overlapPairCount>overlapPairExamples.length,
    allEventTypesCombinedNonOverlappingSampleSize:selected.length,
    allEventTypesCombinedOverlappingSampleSize:measured.length-selected.length,
    allEventTypesCombinedNonOverlappingMeanReturnPct:returns.length?Number((returns.reduce((a,b)=>a+b,0)/returns.length).toFixed(6)):null,
    allEventTypesCombinedNonOverlappingPositiveShare:returns.length?Number((wins/returns.length).toFixed(6)):null,
    allEventTypesCombinedNonOverlappingPositiveShareWilson95Lower:interval.lower,
    allEventTypesCombinedNonOverlappingPositiveShareWilson95Upper:interval.upper,
    interpretation:"All event sources and types are combined within this single-instrument study. Greedy non-overlap selection is deterministic and descriptive; it does not establish statistical independence."
   };
  });
  const validationSamples=[];
  events.forEach((event,eventOrdinal)=>{
   for(const outcome of event.outcomes){
    if(outcome.status!=="measured")continue;
    validationSamples.push({sampleId:`event_${encodeURIComponent(ticker??"UNSPECIFIED")}_${String(eventOrdinal+1).padStart(6,"0")}_h${outcome.horizon}`,ticker:ticker?.trim()??null,eventSource:event.eventSource,eventType:event.eventType,horizon:outcome.horizon,signalDate:event.confirmedDate,labelEndDate:outcome.outcomeAvailableDate});
   }
  });
  const stratifiedSummary=[];
  for(const [eventSource,eventType] of groups)for(const horizon of horizons)for(const dimension of ["relativeVolumeBucket","atrRegime"]){
   const labels=[...new Set(events.filter(e=>e.eventSource===eventSource&&e.eventType===eventType).map(e=>e.eventDetails[dimension]))].sort();
   for(const bucket of labels){
    const sample=events.filter(e=>e.eventSource===eventSource&&e.eventType===eventType&&e.eventDetails[dimension]===bucket).map(e=>e.outcomes.find(o=>o.horizon===horizon)).filter(o=>o?.status==="measured").map(o=>o.netForwardReturnPct);
    stratifiedSummary.push({eventSource,eventType,horizon,dimension,bucket,sampleSize:sample.length,meanNetReturnPct:sample.length?Number((sample.reduce((a,b)=>a+b,0)/sample.length).toFixed(6)):null,medianNetReturnPct:sample.length?Number(median(sample).toFixed(6)):null,positiveShare:sample.length?Number((sample.filter(value=>value>0).length/sample.length).toFixed(6)):null});
   }
  }
  return {schemaVersion:1,status:"retrospective_event_study_only",asOf:bars.at(-1).date,barCount:bars.length,horizons,events,summary,crossEventTypeOverlapDiagnostics,stratifiedSummary,validationSamples,methodology:{returnBasis:"next-bar-open entry to close of the Nth forward bar",entryTiming:"first executable reference is the open after event confirmation; no same-close fill assumption",roundTripCostBps,feesAndSlippage:"fixed round-trip basis-point deduction is applied; spread, market impact and broker-specific fees remain unmodeled",excursions:"MFE and MAE use forward-window highs/lows relative to next-bar open",overlappingEvents:"retained and counted; per-type and all-event-types-combined non-overlapping diagnostics are reported",stratification:"relative-volume bands use declared fixed thresholds; ATR percentile compares only with prior bars in the same instrument and is unavailable before the configured minimum history",benchmark:"not modeled",corporateActions:"not adjusted by this module"},limitations:["Forward returns are retrospective outcomes, never available at event time.","Next-bar open is a reference price, not a guaranteed fill; spread, market impact, liquidity, halts and broker-specific fees are not fully modeled.","Overlapping events and repeated observations can inflate apparent sample size; per-type and cross-event-type non-overlapping summaries are diagnostics, not clustered statistical inference.","Wilson intervals are approximate descriptive intervals for the non-overlapping positive-share count; non-overlap alone does not guarantee independent events.","No significance testing, parameter selection correction or out-of-sample claim is made.","Relative-volume strata are descriptive fixed-threshold cohorts; ATR regimes use only prior same-instrument ATR% history and are withheld when history is insufficient.","No liquidity or turnover proxy is inferred from close multiplied by volume.","validationSamples expose event confirmation and outcome-availability intervals for the existing purged/embargoed split-plan utility; they do not themselves execute CPCV or estimate performance.","Unadjusted or unverified source prices can invalidate return calculations.","No BUY, SELL, short-selling, leverage, position sizing or execution instruction is produced."]};
 }
 root.EGXTechnicalEventStudy={analyze};
})(typeof window!=="undefined"?window:globalThis);
