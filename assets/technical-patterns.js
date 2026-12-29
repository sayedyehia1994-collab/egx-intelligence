/* Confirmed price structure and RSI divergence observations; not signals. */
(function(root){
 "use strict";
 const finite=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isFinite(Number(v));
 const num=v=>finite(v)?Number(v):null;
 function analyze(bars,calculation,options={}){
  const engine=root.EGXTechnicalEngine,zonesEngine=root.EGXTechnicalZones;
  if(!engine||!zonesEngine)throw new Error("Technical indicator and swing-zone engines must be loaded first");
  const validation=engine.validateBars(bars);
  if(!validation.valid)return {status:"blocked",reason:"invalid_ohlcv",validation,structure:null,divergences:[],patterns:[]};
  const rows=calculation?.rows;
  if(!Array.isArray(rows)||rows.length!==bars.length)return {status:"blocked",reason:"indicator_row_count_mismatch",validation,structure:null,divergences:[],patterns:[]};
  for(let i=0;i<bars.length;i++)if(rows[i]?.date!==bars[i]?.date)return {status:"blocked",reason:"indicator_date_alignment_mismatch",index:i,validation,structure:null,divergences:[],patterns:[]};
  const tolerancePct=options.patternTolerancePct??1.25,minSeparation=options.minPivotSeparation??3,minPriceChangePct=options.minPriceChangePct??0.25,minRsiChange=options.minRsiChange??2;
  if(!Number.isFinite(tolerancePct)||tolerancePct<0||!Number.isInteger(minSeparation)||minSeparation<1||!Number.isFinite(minPriceChangePct)||minPriceChangePct<0||!Number.isFinite(minRsiChange)||minRsiChange<0)throw new TypeError("invalid pattern options");
  const swing=zonesEngine.analyze(bars,{leftBars:options.leftBars??3,rightBars:options.rightBars??3,tolerancePct:options.zoneTolerancePct??0.75,maxZones:options.maxZones??8});
  if(swing.status!=="descriptive_zones_only")return {status:"blocked",reason:"swing_analysis_blocked",validation,structure:null,divergences:[],patterns:[]};
  const highs=swing.pivots.filter(p=>p.kind==="high").sort((a,b)=>a.index-b.index),lows=swing.pivots.filter(p=>p.kind==="low").sort((a,b)=>a.index-b.index);
  const compare=(a,b)=>a.price>b.price?"higher":a.price<b.price?"lower":"equal";
  function legState(points){if(points.length<2)return "insufficient_pivots";const a=points.at(-2),b=points.at(-1);return compare(b,a);}
  const highState=legState(highs),lowState=legState(lows);
  let marketStructure="insufficient_pivots";
  if(highState==="higher"&&lowState==="higher")marketStructure="higher_highs_higher_lows";
  else if(highState==="lower"&&lowState==="lower")marketStructure="lower_highs_lower_lows";
  else if(highState==="higher"&&lowState==="lower")marketStructure="expanding_range";
  else if(highState==="lower"&&lowState==="higher")marketStructure="contracting_range";
  else if(highState!=="insufficient_pivots"&&lowState!=="insufficient_pivots")marketStructure="mixed_structure";
  const divergences=[];
  for(const [kind,points] of [["low",lows],["high",highs]]){
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(b.index-a.index<minSeparation)continue;
    const rsiA=num(rows[a.index]?.rsi),rsiB=num(rows[b.index]?.rsi);
    if(rsiA===null||rsiB===null)continue;
    const priceChangePct=(b.price/a.price-1)*100,rsiChange=rsiB-rsiA;
    if(Math.abs(priceChangePct)<minPriceChangePct||Math.abs(rsiChange)<minRsiChange)continue;
    if(kind==="low"&&priceChangePct<0&&rsiChange>0)divergences.push({type:"potential_bullish_rsi_divergence",pivotKind:kind,firstDate:a.pivotDate,secondDate:b.pivotDate,confirmedDate:b.confirmedDate,priceChangePct:Number(priceChangePct.toFixed(4)),rsiFirst:rsiA,rsiSecond:rsiB,rsiChange:Number(rsiChange.toFixed(4))});
    if(kind==="high"&&priceChangePct>0&&rsiChange<0)divergences.push({type:"potential_bearish_rsi_divergence",pivotKind:kind,firstDate:a.pivotDate,secondDate:b.pivotDate,confirmedDate:b.confirmedDate,priceChangePct:Number(priceChangePct.toFixed(4)),rsiFirst:rsiA,rsiSecond:rsiB,rsiChange:Number(rsiChange.toFixed(4))});
   }
  }
  const patterns=[];
  for(const [kind,points] of [["high",highs],["low",lows]]){
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(b.index-a.index<minSeparation)continue;
    const diffPct=Math.abs((b.price/a.price-1)*100);
    if(diffPct<=tolerancePct)patterns.push({type:kind==="high"?"potential_double_top":"potential_double_bottom",firstDate:a.pivotDate,secondDate:b.pivotDate,confirmedDate:b.confirmedDate,firstLevel:a.price,secondLevel:b.price,differencePct:Number(diffPct.toFixed(4)),status:"unconfirmed_without_neckline_break"});
   }
  }
  return {schemaVersion:1,status:"descriptive_pattern_observations_only",asOf:bars.at(-1).date,marketStructure,legs:{swingHighs:highState,swingLows:lowState},confirmedPivotCount:swing.pivots.length,divergences,patterns,limitations:["Patterns are candidate descriptions, not confirmed chart formations or forecasts.","Divergence compares RSI at confirmed price-pivot bars; it does not imply a reversal.","Double tops/bottoms are unconfirmed until a separately validated neckline break; no neckline break is asserted here.","No BUY, SELL, short-selling, leverage, stop, target, position sizing or execution instruction is produced.","All observations inherit input source, issuer identity, exchange calendar, price-basis and corporate-action limitations."]};
 }
 root.EGXTechnicalPatterns={analyze};
})(typeof window!=="undefined"?window:globalThis);
