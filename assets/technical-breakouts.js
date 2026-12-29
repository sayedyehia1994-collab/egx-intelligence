/* Causal breakout, retest and failed-breakout observations; never trading instructions. */
(function(root){
 "use strict";
 const finite=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isFinite(Number(v));
 const num=v=>finite(v)?Number(v):null;
 function analyze(bars,options={}){
  const engine=root.EGXTechnicalEngine,zonesEngine=root.EGXTechnicalZones;
  if(!engine||!zonesEngine)throw new Error("Technical indicator and swing-zone engines must be loaded first");
  const validation=engine.validateBars(bars);
  if(!validation.valid)return {status:"blocked",reason:"invalid_ohlcv",validation,events:[]};
  const leftBars=options.leftBars??3,rightBars=options.rightBars??3,zoneTolerancePct=options.zoneTolerancePct??0.75;
  const minTouches=options.minTouches??2,maxDistancePct=options.maxDistancePct??15,breakoutBufferPct=options.breakoutBufferPct??0.1;
  const retestTolerancePct=options.retestTolerancePct??1,maxRetestBars=options.maxRetestBars??10,failureTolerancePct=options.failureTolerancePct??1;
  if(!Number.isInteger(minTouches)||minTouches<2||!Number.isFinite(maxDistancePct)||maxDistancePct<0||
     !Number.isFinite(breakoutBufferPct)||breakoutBufferPct<0||!Number.isFinite(retestTolerancePct)||retestTolerancePct<0||
     !Number.isInteger(maxRetestBars)||maxRetestBars<1||!Number.isFinite(failureTolerancePct)||failureTolerancePct<0)
    throw new TypeError("invalid breakout/retest options");
  const fullSwing=zonesEngine.analyze(bars,{leftBars,rightBars,tolerancePct:zoneTolerancePct,maxZones:100000});
  if(fullSwing.status!=="descriptive_zones_only")return {status:"blocked",reason:"swing_analysis_blocked",validation,events:[]};
  const allPivots=[...fullSwing.pivots].sort((a,b)=>a.confirmedDate.localeCompare(b.confirmedDate)||a.index-b.index),confirmedPivots=[];
  let pivotCursor=0,clusteredZones=[];
  const events=[],active=[];
  for(let i=1;i<bars.length;i++){
   const bar=bars[i],close=num(bar.close),high=num(bar.high),low=num(bar.low);
   for(let j=active.length-1;j>=0;j--){
    const candidate=active[j],level=candidate.level;
    if(candidate.direction==="up"){
     if(close<level*(1-failureTolerancePct/100)){
      events.push({type:"failed_upside_breakout_candidate",direction:"up",level,breakoutDate:candidate.breakoutDate,eventDate:bar.date,confirmedDate:bar.date,zoneTouches:candidate.zoneTouches});
      active.splice(j,1);continue;
     }
     if(low<=level*(1+retestTolerancePct/100)&&close>=level*(1-failureTolerancePct/100)){
      events.push({type:"upside_retest_hold_candidate",direction:"up",level,breakoutDate:candidate.breakoutDate,eventDate:bar.date,confirmedDate:bar.date,zoneTouches:candidate.zoneTouches});
      active.splice(j,1);continue;
     }
    }else{
     if(close>level*(1+failureTolerancePct/100)){
      events.push({type:"failed_downside_breakdown_candidate",direction:"down",level,breakoutDate:candidate.breakoutDate,eventDate:bar.date,confirmedDate:bar.date,zoneTouches:candidate.zoneTouches});
      active.splice(j,1);continue;
     }
     if(high>=level*(1-retestTolerancePct/100)&&close<=level*(1+failureTolerancePct/100)){
      events.push({type:"downside_retest_rejection_candidate",direction:"down",level,breakoutDate:candidate.breakoutDate,eventDate:bar.date,confirmedDate:bar.date,zoneTouches:candidate.zoneTouches});
      active.splice(j,1);continue;
     }
    }
    if(i-candidate.breakoutIndex>=maxRetestBars){
     events.push({type:"breakout_retest_window_expired",direction:candidate.direction,level,breakoutDate:candidate.breakoutDate,eventDate:bar.date,confirmedDate:bar.date,zoneTouches:candidate.zoneTouches});
     active.splice(j,1);
    }
   }
   const previousClose=num(bars[i-1].close);
   let addedPivot=false;
   while(pivotCursor<allPivots.length&&allPivots[pivotCursor].confirmedDate<=bars[i-1].date){confirmedPivots.push(allPivots[pivotCursor++]);addedPivot=true;}
   if(addedPivot){
    // The pivot list is already confirmed and validated from the full series. Zone clustering
    // only needs the current historical close/date; do not copy and rescan the entire prefix.
    const snapshot=zonesEngine.analyze([bars[i-1]],{leftBars,rightBars,tolerancePct:zoneTolerancePct,maxZones:100000,_validated:true,_pivots:confirmedPivots});
    if(snapshot.status!=="descriptive_zones_only")continue;
    clusteredZones=snapshot.zones.map(({role,distancePct,...zone})=>zone);
   }
   const zonesForBar=clusteredZones.map(z=>({...z,role:z.level>previousClose?"resistance":z.level<previousClose?"support":"at_market",distancePct:Number(((z.level/previousClose-1)*100).toFixed(4))})).sort((a,b)=>Math.abs(a.distancePct)-Math.abs(b.distancePct)||b.touches-a.touches).slice(0,100);
   const eligible=zonesForBar.filter(z=>z.touches>=minTouches&&Math.abs(z.distancePct)<=maxDistancePct);
   const resistance=eligible.filter(z=>previousClose<=z.upper*(1+breakoutBufferPct/100)&&close>z.upper*(1+breakoutBufferPct/100)).sort((a,b)=>Math.abs(a.distancePct)-Math.abs(b.distancePct))[0];
   const support=eligible.filter(z=>previousClose>=z.lower*(1-breakoutBufferPct/100)&&close<z.lower*(1-breakoutBufferPct/100)).sort((a,b)=>Math.abs(a.distancePct)-Math.abs(b.distancePct))[0];
   const upThreshold=resistance?resistance.upper*(1+breakoutBufferPct/100):null;
   const downThreshold=support?support.lower*(1-breakoutBufferPct/100):null;
   if(resistance&&previousClose<=upThreshold&&close>upThreshold&&!active.some(x=>x.direction==="up")){
    const level=resistance.upper;
    events.push({type:"upside_breakout_candidate",direction:"up",level,eventDate:bar.date,confirmedDate:bar.date,zoneTouches:resistance.touches,referenceZone:{lower:resistance.lower,upper:resistance.upper,firstTouchDate:resistance.firstTouchDate,lastTouchDate:resistance.lastTouchDate,confirmedThrough:resistance.confirmedThrough}});
    active.push({direction:"up",level,breakoutDate:bar.date,breakoutIndex:i,zoneTouches:resistance.touches});
   }
   if(support&&previousClose>=downThreshold&&close<downThreshold&&!active.some(x=>x.direction==="down")){
    const level=support.lower;
    events.push({type:"downside_breakdown_candidate",direction:"down",level,eventDate:bar.date,confirmedDate:bar.date,zoneTouches:support.touches,referenceZone:{lower:support.lower,upper:support.upper,firstTouchDate:support.firstTouchDate,lastTouchDate:support.lastTouchDate,confirmedThrough:support.confirmedThrough}});
    active.push({direction:"down",level,breakoutDate:bar.date,breakoutIndex:i,zoneTouches:support.touches});
   }
  }
  return {schemaVersion:1,status:"causal_breakout_observations_only",asOf:bars.at(-1).date,parameters:{leftBars,rightBars,zoneTolerancePct,minTouches,maxDistancePct,breakoutBufferPct,retestTolerancePct,maxRetestBars,failureTolerancePct},events,openCandidates:active.map(x=>({direction:x.direction,level:x.level,breakoutDate:x.breakoutDate,expiresAfterBars:maxRetestBars,zoneTouches:x.zoneTouches})),limitations:[
   "Levels are built only from bars preceding the breakout observation; swing pivots must already be confirmed.",
   "A breakout is a descriptive close beyond a historical pivot cluster, not proof of continuation.",
   "Retest and failure labels are deterministic candidates whose definitions depend on configurable tolerances.",
   "Daily OHLC cannot establish intraday path, queue position, executable fill or market impact.",
   "No BUY, SELL, short-selling, leverage, stop, target, position sizing or execution instruction is produced.",
   "All outputs inherit source, ticker identity, exchange calendar, liquidity, adjusted-price and corporate-action limitations."
  ]};
 }
 root.EGXTechnicalBreakouts={analyze};
})(typeof window!=="undefined"?window:globalThis);
