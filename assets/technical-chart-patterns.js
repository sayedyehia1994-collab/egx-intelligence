/* Objective classical chart-pattern observations from confirmed swing pivots. */
(function(root){
 "use strict";
 const finite=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isFinite(Number(v));
 const n=v=>finite(v)?Number(v):null;
 const pct=(a,b)=>b===0?null:(a/b-1)*100;
 function analyze(bars,options={}){
  const engine=root.EGXTechnicalEngine,zones=root.EGXTechnicalZones;
  if(!engine||!zones)throw new Error("Technical engine and confirmed swing zones must be loaded first");
  const validation=options._validated?{valid:true}:engine.validateBars(bars);
  if(!validation.valid)return {status:"blocked",reason:"invalid_ohlcv",validation,patterns:[]};
  const left=options.leftBars??3,right=options.rightBars??3,tolerance=options.levelTolerancePct??1.5;
  const minDepth=options.minimumDepthPct??2,minHead=options.minimumHeadShoulderPct??1.5,minimumConvergence=options.minimumConvergencePct??10,minimumPole=options.minimumPolePct??5,maximumPoleRetracement=options.maximumPoleRetracementPct??50,maximumHandleRetracement=options.maximumHandleRetracementPct??50;
  const buffer=options.breakoutBufferPct??0,maxAge=options.maxPatternAgeBars??100;
  if(!Number.isFinite(tolerance)||tolerance<0||!Number.isFinite(minDepth)||minDepth<0||!Number.isFinite(minHead)||minHead<0||!Number.isFinite(buffer)||buffer<0||!Number.isInteger(maxAge)||maxAge<1||!Number.isFinite(minimumConvergence)||minimumConvergence<0||!Number.isFinite(minimumPole)||minimumPole<0||!Number.isFinite(maximumPoleRetracement)||maximumPoleRetracement<0||maximumPoleRetracement>100||!Number.isFinite(maximumHandleRetracement)||maximumHandleRetracement<0||maximumHandleRetracement>100)throw new TypeError("invalid chart-pattern options");
  const swing=options._pivots?{status:"descriptive_zones_only",pivots:options._pivots}:zones.analyze(bars,{leftBars:left,rightBars:right,tolerancePct:options.zoneTolerancePct??0.75,maxZones:100});
  if(swing.status!=="descriptive_zones_only")return {status:"blocked",reason:"swing_analysis_blocked",validation,patterns:[]};
  const pivots=swing.pivots.filter(p=>bars.length-1-p.index<=maxAge).sort((a,b)=>a.index-b.index);
  const alternating=[];
  for(const p of pivots){
   const last=alternating.at(-1);
   if(last&&last.kind===p.kind){
    const moreExtreme=p.kind==="high"?p.price>last.price:p.price<last.price;
    if(moreExtreme)alternating[alternating.length-1]=p;
   }else alternating.push(p);
  }
  const asOf=bars.at(-1).date,patterns=[];
  const firstBreak=(points,threshold,direction)=>{
   const start=Math.min(bars.length-1,points.at(-1).index+right);
   for(let i=start;i<bars.length;i++){
    const level=threshold(i),price=Number(bars[i].close);
    if(direction==="down"?price<level*(1-buffer/100):price>level*(1+buffer/100))return bars[i].date;
   }
   return null;
  };
  const add=(type,points,neckline,confirmationDate,details={})=>{
   patterns.push({type,status:confirmationDate?"confirmed_by_close_beyond_neckline":"developing_candidate",firstPivotDate:points[0].pivotDate,lastPivotDate:points.at(-1).pivotDate,latestPivotConfirmedDate:points.at(-1).confirmedDate,asOf,confirmationDate,neckline:Number(neckline.toFixed(6)),pivotDates:points.map(p=>p.pivotDate),pivotPrices:points.map(p=>p.price),pivotIndices:points.map(p=>p.index),...details});
  };
  const near=(values)=>Math.max(...values)-Math.min(...values)<=Math.max(...values)*tolerance/100;
  const triple=alternating.slice(-5);
  if(triple.length===5&&triple.map(p=>p.kind).join("")==="highlowhighlowhigh"){
   const highs=[triple[0].price,triple[2].price,triple[4].price],lows=[triple[1].price,triple[3].price],neckline=Math.min(...lows);
   if(near(highs)&&((Math.min(...highs)-neckline)/Math.min(...highs))*100>=minDepth){
    add("triple_top",triple,neckline,firstBreak(triple,()=>neckline,"down"),{levelSpreadPct:Number(((Math.max(...highs)/Math.min(...highs)-1)*100).toFixed(4)),breakoutBufferPct:buffer});
   }
  }
  if(triple.length===5&&triple.map(p=>p.kind).join("")==="lowhighlowhighlow"){
   const lows=[triple[0].price,triple[2].price,triple[4].price],highs=[triple[1].price,triple[3].price],neckline=Math.max(...highs);
   if(near(lows)&&((neckline-Math.max(...lows))/Math.max(...lows))*100>=minDepth){
    add("triple_bottom",triple,neckline,firstBreak(triple,()=>neckline,"up"),{levelSpreadPct:Number(((Math.max(...lows)/Math.min(...lows)-1)*100).toFixed(4)),breakoutBufferPct:buffer});
   }
  }
  const hs=alternating.slice(-5);
  if(hs.length===5&&hs.map(p=>p.kind).join("")==="highlowhighlowhigh"){
   const [leftShoulder,leftNeck,head,rightNeck,rightShoulder]=hs;
   const shoulderSpread=Math.abs(pct(rightShoulder.price,leftShoulder.price)??Infinity);
   const headHeight=pct(head.price,Math.max(leftShoulder.price,rightShoulder.price));
   const necklineAtEnd=rightNeck.price+(rightNeck.price-leftNeck.price)*((bars.length-1-rightNeck.index)/(rightNeck.index-leftNeck.index));
   if(shoulderSpread<=tolerance&&headHeight>=minHead&&head.price>leftShoulder.price&&head.price>rightShoulder.price){
    add("head_and_shoulders",hs,necklineAtEnd,firstBreak(hs,i=>rightNeck.price+(rightNeck.price-leftNeck.price)*((i-rightNeck.index)/(rightNeck.index-leftNeck.index)),"down"),{shoulderSpreadPct:Number(shoulderSpread.toFixed(4)),headAboveShouldersPct:Number(headHeight.toFixed(4)),necklineSlope:"interpolated_between_confirmed_troughs"});
   }
  }
  if(hs.length===5&&hs.map(p=>p.kind).join("")==="lowhighlowhighlow"){
   const [leftShoulder,leftNeck,head,rightNeck,rightShoulder]=hs;
   const shoulderSpread=Math.abs(pct(rightShoulder.price,leftShoulder.price)??Infinity);
   const headDepth=pct(Math.min(leftShoulder.price,rightShoulder.price),head.price);
   const necklineAtEnd=rightNeck.price+(rightNeck.price-leftNeck.price)*((bars.length-1-rightNeck.index)/(rightNeck.index-leftNeck.index));
   if(shoulderSpread<=tolerance&&headDepth>=minHead&&head.price<leftShoulder.price&&head.price<rightShoulder.price){
    add("inverse_head_and_shoulders",hs,necklineAtEnd,firstBreak(hs,i=>rightNeck.price+(rightNeck.price-leftNeck.price)*((i-rightNeck.index)/(rightNeck.index-leftNeck.index)),"up"),{shoulderSpreadPct:Number(shoulderSpread.toFixed(4)),headBelowShouldersPct:Number(headDepth.toFixed(4)),necklineSlope:"interpolated_between_confirmed_peaks"});
   }
  }
  const double=alternating.slice(-3);
  if(double.length===3&&double.map(p=>p.kind).join("")==="highlowhigh"){
   const [a,b,c]=double,spread=Math.abs(pct(c.price,a.price)??Infinity),depth=pct(Math.min(a.price,c.price),b.price);
   if(spread<=tolerance&&depth>=minDepth&&!patterns.some(p=>["triple_top","head_and_shoulders"].includes(p.type)))add("double_top",double,b.price,firstBreak(double,()=>b.price,"down"),{levelSpreadPct:Number(spread.toFixed(4)),depthPct:Number(depth.toFixed(4)),breakoutBufferPct:buffer});
  }
  if(double.length===3&&double.map(p=>p.kind).join("")==="lowhighlow"){
   const [a,b,c]=double,spread=Math.abs(pct(c.price,a.price)??Infinity),depth=pct(b.price,Math.max(a.price,c.price));
   if(spread<=tolerance&&depth>=minDepth&&!patterns.some(p=>["triple_bottom","inverse_head_and_shoulders"].includes(p.type)))add("double_bottom",double,b.price,firstBreak(double,()=>b.price,"up"),{levelSpreadPct:Number(spread.toFixed(4)),depthPct:Number(depth.toFixed(4)),breakoutBufferPct:buffer});
  }
  const cup=alternating.slice(-4);
  if(cup.length===4&&cup.map(p=>p.kind).join("")==="highlowhighlow"){
   const [leftRim,bottom,rightRim,handle]=cup;
   const rimSpread=Math.abs(pct(rightRim.price,leftRim.price)??Infinity);
   const cupDepth=pct(Math.min(leftRim.price,rightRim.price),bottom.price);
   const handleRetracement=(Math.min(leftRim.price,rightRim.price)-handle.price)/(Math.min(leftRim.price,rightRim.price)-bottom.price)*100;
   const rim=(leftRim.price+rightRim.price)/2;
   if(rimSpread<=tolerance&&cupDepth>=minDepth&&handle.price>bottom.price&&handle.price<rim&&handleRetracement<=maximumHandleRetracement){
    add("cup_and_handle",cup,rim,firstBreak(cup,()=>rim,"up"),{rimSpreadPct:Number(rimSpread.toFixed(4)),cupDepthPct:Number(cupDepth.toFixed(4)),handleRetracementPct:Number(handleRetracement.toFixed(4)),breakoutBufferPct:buffer});
   }
  }
  const recent=alternating.slice(-4);
  if(recent.length===4&&(recent.map(p=>p.kind).join("")==="highlowhighlow"||recent.map(p=>p.kind).join("")==="lowhighlowhigh")){
   const highs=recent.filter(p=>p.kind==="high"),lows=recent.filter(p=>p.kind==="low");
   const highChange=pct(highs[1].price,highs[0].price),lowChange=pct(lows[1].price,lows[0].price);
   const initialWidth=highs[0].price-lows[0].price,finalWidth=highs[1].price-lows[1].price;
   const convergencePct=initialWidth>0?(initialWidth-finalWidth)/initialWidth*100:null;
   const midline=(highs[1].price+lows[1].price)/2;
   if(initialWidth>0&&finalWidth>0&&Math.abs(highChange)<=tolerance&&Math.abs(lowChange)<=tolerance&&finalWidth/initialWidth>=0.5)add("rectangle_range",recent,midline,null,{upperBoundaryChangePct:Number(highChange.toFixed(4)),lowerBoundaryChangePct:Number(lowChange.toFixed(4)),rangeHeightPct:Number((initialWidth/((highs[0].price+lows[0].price)/2)*100).toFixed(4))});
   if(initialWidth>0&&finalWidth>0&&convergencePct>=minimumConvergence){
    if(highChange<=-minDepth&&lowChange<=-minDepth)add("falling_wedge",recent,midline,null,{upperBoundaryChangePct:Number(highChange.toFixed(4)),lowerBoundaryChangePct:Number(lowChange.toFixed(4)),convergencePct:Number(convergencePct.toFixed(4)),geometry:"both_boundaries_descending_and_converging"});
    if(highChange>=minDepth&&lowChange>=minDepth)add("rising_wedge",recent,midline,null,{upperBoundaryChangePct:Number(highChange.toFixed(4)),lowerBoundaryChangePct:Number(lowChange.toFixed(4)),convergencePct:Number(convergencePct.toFixed(4)),geometry:"both_boundaries_ascending_and_converging"});
   }
  }
  if(recent.length===4){
   const highs=recent.filter(p=>p.kind==="high"),lows=recent.filter(p=>p.kind==="low");
   if(highs.length===2&&lows.length===2){
    const highSpread=Math.abs(pct(highs[1].price,highs[0].price)??Infinity),lowChange=pct(lows[1].price,lows[0].price);
    if(highSpread<=tolerance&&lowChange>=minDepth)add("ascending_triangle",recent,Math.min(highs[0].price,highs[1].price),null,{upperBoundarySpreadPct:Number(highSpread.toFixed(4)),lowerBoundaryChangePct:Number(lowChange.toFixed(4))});
    if(Math.abs(lowChange)<=tolerance&&pct(highs[1].price,highs[0].price)<=-minDepth)add("descending_triangle",recent,Math.max(lows[0].price,lows[1].price),null,{lowerBoundarySpreadPct:Number(Math.abs(lowChange).toFixed(4)),upperBoundaryChangePct:Number(pct(highs[1].price,highs[0].price).toFixed(4))});
    if(pct(highs[1].price,highs[0].price)<=-minDepth&&lowChange>=minDepth)add("symmetrical_triangle",recent,(highs[1].price+lows[1].price)/2,null,{upperBoundaryChangePct:Number(pct(highs[1].price,highs[0].price).toFixed(4)),lowerBoundaryChangePct:Number(lowChange.toFixed(4))});
   }
  }
  const formation=alternating.slice(-6);
  if(formation.length===6){
   const [poleStart,poleEnd,...channel]=formation;
   const polePct=pct(poleEnd.price,poleStart.price),bull=polePct>0,bear=polePct<0;
   const channelHighs=channel.filter(p=>p.kind==="high"),channelLows=channel.filter(p=>p.kind==="low");
   if((bull||bear)&&channelHighs.length===2&&channelLows.length===2&&Math.abs(polePct)>=minimumPole){
    const upperChange=pct(channelHighs[1].price,channelHighs[0].price),lowerChange=pct(channelLows[1].price,channelLows[0].price);
    const startWidth=channelHighs[0].price-channelLows[0].price,endWidth=channelHighs[1].price-channelLows[1].price;
    const retracedDistance=bull?poleEnd.price-Math.min(...channelLows.map(p=>p.price)):Math.max(...channelHighs.map(p=>p.price))-poleEnd.price;
    const retracement=Math.max(0,retracedDistance/Math.abs(poleEnd.price-poleStart.price)*100);
    const convergence=startWidth>0?(startWidth-endWidth)/startWidth*100:null;
    const poleDetails={poleChangePct:Number(polePct.toFixed(4)),channelUpperChangePct:Number(upperChange.toFixed(4)),channelLowerChangePct:Number(lowerChange.toFixed(4)),poleRetracementPct:Number(retracement.toFixed(4))};
    if(startWidth>0&&endWidth>0&&retracement>=0&&retracement<=maximumPoleRetracement){
     const parallel=Math.abs(upperChange-lowerChange)<=tolerance&&Math.abs(upperChange)>=minDepth/2&&Math.abs(upperChange)<=Math.abs(polePct)*0.6;
     const converging=convergence>=minimumConvergence&&((bull&&upperChange<0&&lowerChange>0)||(bear&&upperChange<0&&lowerChange>0));
     if(parallel)add(bull?"bull_flag":"bear_flag",formation,(channelHighs[1].price+channelLows[1].price)/2,null,{...poleDetails,geometry:"parallel_consolidation_after_impulse"});
     if(converging)add(bull?"bull_pennant":"bear_pennant",formation,(channelHighs[1].price+channelLows[1].price)/2,null,{...poleDetails,convergencePct:Number(convergence.toFixed(4)),geometry:"converging_consolidation_after_impulse"});
    }
   }
  }
  return {schemaVersion:1,status:"objective_chart_pattern_observations_only",asOf,parameters:{leftBars:left,rightBars:right,levelTolerancePct:tolerance,minimumDepthPct:minDepth,minimumHeadShoulderPct:minHead,minimumConvergencePct:minimumConvergence,minimumPolePct:options.minimumPolePct??5,maximumPoleRetracementPct:options.maximumPoleRetracementPct??50,maximumHandleRetracementPct:options.maximumHandleRetracementPct??50,breakoutBufferPct:buffer,maxPatternAgeBars:maxAge},confirmedPivotCount:swing.pivots.length,alternatingPivotCount:alternating.length,patterns,limitations:["Classical formations are approximated by explicit pivot geometry and configurable tolerances; practitioner definitions differ.","Double/triple tops and bottoms and head-and-shoulders are confirmed only by a close beyond the measured neckline; candidates are not confirmed formations.","Triangles, wedges, rectangle ranges, flags and pennants are developing geometric candidates only; this increment does not claim a breakout or measured-move target.","Only already-confirmed swing pivots are used; each pivot is delayed by the configured rightBars confirmation window.","A daily close beyond a neckline is a descriptive event, not a forecast or trade instruction.","No BUY, SELL, short-selling, leverage, stop, target, position sizing, order or execution instruction is produced."]};
 }

 function analyzeHistory(bars,options={}){
  const engine=root.EGXTechnicalEngine,zones=root.EGXTechnicalZones;
  if(!engine||!zones)throw new Error("Technical engine and confirmed swing zones must be loaded first");
  const validation=engine.validateBars(bars);
  if(!validation.valid)return {status:"blocked",reason:"invalid_ohlcv",validation,patterns:[]};
  const left=options.leftBars??3,right=options.rightBars??3,maxAge=options.maxPatternAgeBars??100,maxBreakoutBars=options.maxBreakoutBars??maxAge;
  if(!Number.isInteger(maxBreakoutBars)||maxBreakoutBars<1)throw new TypeError("invalid maxBreakoutBars");
  const fullSwing=zones.analyze(bars,{leftBars:left,rightBars:right,tolerancePct:options.zoneTolerancePct??0.75,maxZones:100});
  if(fullSwing.status!=="descriptive_zones_only")return {status:"blocked",reason:"swing_analysis_blocked",validation,patterns:[]};
  const dateIndex=new Map(bars.map((b,i)=>[b.date,i]));
  const confirmationDates=[...new Set(fullSwing.pivots.map(p=>p.confirmedDate))].sort();
  const seen=new Set(),patterns=[];
  const downTypes=new Set(["double_top","triple_top","head_and_shoulders"]);
  for(const confirmedDate of confirmationDates){
   const end=dateIndex.get(confirmedDate);
   if(end===undefined)continue;
   const start=Math.max(0,end-(maxAge+left+right+8));
   const localBars=bars.slice(start,end+1);
   const localPivots=fullSwing.pivots.filter(p=>p.confirmedDate<=confirmedDate&&p.index>=start&&p.index<=end).map(p=>({...p,index:p.index-start}));
   const local=analyze(localBars,{...options,_validated:true,_pivots:localPivots});
   if(local.status!=="objective_chart_pattern_observations_only")continue;
   for(const candidate of local.patterns){
    const identity=JSON.stringify([candidate.type,candidate.pivotDates]);
    if(seen.has(identity))continue;
    seen.add(identity);
    const direction=downTypes.has(candidate.type)?"down":"up";
    const globalPivotIndices=(candidate.pivotIndices??[]).map(i=>i+start);
    const isSloped=candidate.type==="head_and_shoulders"||candidate.type==="inverse_head_and_shoulders";
    const thresholdAt=i=>{
     if(!isSloped)return candidate.neckline;
     const leftNeckIndex=globalPivotIndices[1],rightNeckIndex=globalPivotIndices[3];
     const leftNeckPrice=candidate.pivotPrices[1],rightNeckPrice=candidate.pivotPrices[3];
     return rightNeckPrice+(rightNeckPrice-leftNeckPrice)*((i-rightNeckIndex)/(rightNeckIndex-leftNeckIndex));
    };
    let confirmationIndex=candidate.confirmationDate?dateIndex.get(candidate.confirmationDate):null;
    if(confirmationIndex===null||confirmationIndex===undefined){
     const from=Math.max(end+1,globalPivotIndices.at(-1)+right);
     const to=Math.min(bars.length-1,end+maxBreakoutBars);
     for(let i=from;i<=to;i++){
      const level=thresholdAt(i),close=Number(bars[i].close),buffer=options.breakoutBufferPct??0;
      if(direction==="down"?close<level*(1-buffer/100):close>level*(1+buffer/100)){confirmationIndex=i;break;}
     }
    }
    if(confirmationIndex===null||confirmationIndex===undefined)continue;
    const confirmationLevel=thresholdAt(confirmationIndex);
    patterns.push({...candidate,asOf:bars.at(-1).date,status:"confirmed_by_close_beyond_neckline",confirmationDate:bars[confirmationIndex].date,confirmationLevel:Number(confirmationLevel.toFixed(6)),neckline:Number(confirmationLevel.toFixed(6)),direction,historyObserved:true,pivotIndices:globalPivotIndices});
   }
  }
  return {schemaVersion:1,status:"historical_confirmed_chart_events_only",asOf:bars.at(-1).date,parameters:{leftBars:left,rightBars:right,maxPatternAgeBars:maxAge,maxBreakoutBars},patterns,limitations:["History is reconstructed only from confirmed pivots and subsequent closes; it is not a live signal stream.","Each formation is identified by its pivot-date tuple; repeated formations are retained.","Breakout confirmation is a descriptive close beyond an explicit neckline, not proof of continuation.","No BUY, SELL, short-selling, leverage, stop, target, sizing or execution instruction is produced."]};
 }
 root.EGXChartPatterns={analyze,analyzeHistory};
})(typeof window!=="undefined"?window:globalThis);
