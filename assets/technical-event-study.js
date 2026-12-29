/* Retrospective event study for confirmed technical observations; never a live signal. */
(function(root){
 "use strict";
 const finite=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isFinite(Number(v));
 const num=v=>finite(v)?Number(v):null;
 const median=values=>{const sorted=[...values].sort((a,b)=>a-b),m=Math.floor(sorted.length/2);return sorted.length%2?sorted[m]:(sorted[m-1]+sorted[m])/2;};
 function analyze(bars,calculation,options={}){
  const engine=root.EGXTechnicalEngine,patternsEngine=root.EGXTechnicalPatterns;
  if(!engine||!patternsEngine)throw new Error("Technical indicator and pattern engines must be loaded first");
  const validation=engine.validateBars(bars);
  if(!validation.valid)return {status:"blocked",reason:"invalid_ohlcv",validation,events:[],summary:[]};
  const horizons=options.horizons??[5,10,20];
  if(!Array.isArray(horizons)||!horizons.length||horizons.some(h=>!Number.isInteger(h)||h<1)||new Set(horizons).size!==horizons.length)throw new TypeError("horizons must be unique positive integers");
  const detected=patternsEngine.analyze(bars,calculation,options.patternOptions??{});
  if(detected.status!=="descriptive_pattern_observations_only")return {status:"blocked",reason:"pattern_analysis_blocked",validation,events:[],summary:[]};
  const dateToIndex=new Map(bars.map((bar,i)=>[bar.date,i]));
  const additionalEvents=options.additionalEvents??[];
  if(!Array.isArray(additionalEvents))throw new TypeError("additionalEvents must be an array");
  for(const event of additionalEvents){
   if(!event||typeof event.type!=="string"||!event.type.trim()||typeof event.eventDate!=="string"||typeof event.confirmedDate!=="string"||event.eventDate>event.confirmedDate||!dateToIndex.has(event.eventDate)||!dateToIndex.has(event.confirmedDate))throw new TypeError("additional events require eventDate and confirmedDate within the supplied bars, with eventDate no later than confirmation");
  }
  const raw=[...detected.divergences,...detected.patterns].map(event=>({event,source:"technical_pattern"})).concat(additionalEvents.map(event=>({event,source:typeof event.source==="string"&&event.source.trim()?event.source:"external_event"})));
  const seen=new Set(),events=[];
  for(const item of raw){
   const event=item.event;
   const key=JSON.stringify([item.source,event.type,event.confirmedDate,event.eventDate??event.confirmedDate,num(event.level)]);
   if(seen.has(key))continue;seen.add(key);
   const eventIndex=dateToIndex.get(event.confirmedDate);
   if(eventIndex===undefined)continue;
   const baseClose=num(bars[eventIndex].close);
   const outcomes=[];
   for(const horizon of horizons){
    const targetIndex=eventIndex+horizon;
    if(targetIndex>=bars.length){outcomes.push({horizon,status:"insufficient_forward_bars",forwardReturnPct:null,targetDate:null});continue;}
    const targetClose=num(bars[targetIndex].close);
    if(baseClose===null||baseClose<=0||targetClose===null){outcomes.push({horizon,status:"invalid_price",forwardReturnPct:null,targetDate:bars[targetIndex].date});continue;}
    outcomes.push({horizon,status:"measured",forwardReturnPct:Number(((targetClose/baseClose-1)*100).toFixed(6)),targetDate:bars[targetIndex].date});
   }
   events.push({eventType:event.type,eventSource:item.source,eventDate:event.eventDate??event.confirmedDate,confirmedDate:event.confirmedDate,confirmationClose:baseClose,eventDetails:{direction:event.direction??null,level:num(event.level),breakoutDate:event.breakoutDate??null,zoneTouches:event.zoneTouches??null},outcomes});
  }
  const summary=[];
  const groups=[...new Map(events.map(e=>[JSON.stringify([e.eventSource,e.eventType]),[e.eventSource,e.eventType]])).values()];
  groups.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  for(const [eventSource,eventType] of groups){
   for(const horizon of horizons){
    const sample=events.filter(e=>e.eventSource===eventSource&&e.eventType===eventType).map(e=>e.outcomes.find(o=>o.horizon===horizon)).filter(o=>o?.status==="measured").map(o=>o.forwardReturnPct);
    summary.push({eventSource,eventType,horizon,sampleSize:sample.length,meanReturnPct:sample.length?Number((sample.reduce((a,b)=>a+b,0)/sample.length).toFixed(6)):null,medianReturnPct:sample.length?Number(median(sample).toFixed(6)):null,positiveShare:sample.length?Number((sample.filter(v=>v>0).length/sample.length).toFixed(6)):null,negativeShare:sample.length?Number((sample.filter(v=>v<0).length/sample.length).toFixed(6)):null});
   }
  }
  return {schemaVersion:1,status:"retrospective_event_study_only",asOf:bars.at(-1).date,barCount:bars.length,horizons,events,summary,methodology:{returnBasis:"close-to-close from confirmation bar to N subsequent supplied bars",overlappingEvents:"retained; observations are not independent",feesAndSlippage:"not modeled",benchmark:"not modeled",corporateActions:"not adjusted by this module"},limitations:["Forward returns are retrospective outcomes, never available at event time.","This is not a backtest of executable entries; fees, slippage, liquidity, halts and benchmark effects are not modeled.","Overlapping events and repeated observations can inflate apparent sample size.","No significance testing, parameter selection correction or out-of-sample claim is made.","Unadjusted or unverified source prices can invalidate return calculations.","No BUY, SELL, short-selling, leverage, position sizing or execution instruction is produced."]};
 }
 root.EGXTechnicalEventStudy={analyze};
})(typeof window!=="undefined"?window:globalThis);
