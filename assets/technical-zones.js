/* Confirmed swing pivots and descriptive price zones; no trade signals. */
(function(root){
 "use strict";
 const finite=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isFinite(Number(v));
 const num=v=>finite(v)?Number(v):null;
 function analyze(bars,options={}){
  const engine=root.EGXTechnicalEngine;
  if(!engine||typeof engine.validateBars!=="function")throw new Error("EGXTechnicalEngine must be loaded first");
  const validation=options._validated?{valid:true}:engine.validateBars(bars);
  if(!validation.valid)return {status:"blocked",reason:"invalid_ohlcv",validation,zones:[],pivots:[]};
  const left=options.leftBars??3,right=options.rightBars??3,tolerancePct=options.tolerancePct??0.75,maxZones=options.maxZones??8;
  if(!Number.isInteger(left)||left<1||!Number.isInteger(right)||right<1||!Number.isFinite(tolerancePct)||tolerancePct<0||!Number.isInteger(maxZones)||maxZones<1)throw new TypeError("invalid swing-zone options");
  const close=num(bars.at(-1).close),pivots=options._pivots?[...options._pivots]:[];
  // A pivot is only admitted after the configured right-hand confirmation bars have closed.
  if(!options._pivots){
   for(let i=left;i<bars.length-right;i++){
    const high=num(bars[i].high),low=num(bars[i].low);
    const prior=bars.slice(i-left,i),later=bars.slice(i+1,i+right+1);
    const pivotHigh=prior.every(b=>high>num(b.high))&&later.every(b=>high>=num(b.high));
    const pivotLow=prior.every(b=>low<num(b.low))&&later.every(b=>low<=num(b.low));
    if(pivotHigh)pivots.push({kind:"high",price:high,pivotDate:bars[i].date,confirmedDate:bars[i+right].date,index:i});
    if(pivotLow)pivots.push({kind:"low",price:low,pivotDate:bars[i].date,confirmedDate:bars[i+right].date,index:i});
   }
  }
  const tolerance=close*tolerancePct/100,clusters=[];
  for(const pivot of [...pivots].sort((a,b)=>a.price-b.price||a.index-b.index)){
   let cluster=clusters.find(c=>Math.abs(c.price/pivot.price-1)*100<=tolerancePct);
   if(!cluster){cluster={price:pivot.price,min:pivot.price,max:pivot.price,touches:0,firstTouchDate:pivot.pivotDate,lastTouchDate:pivot.pivotDate,kinds:[],confirmedThrough:pivot.confirmedDate};clusters.push(cluster);}
   cluster.touches++;cluster.min=Math.min(cluster.min,pivot.price);cluster.max=Math.max(cluster.max,pivot.price);
   cluster.price=cluster.price+(pivot.price-cluster.price)/cluster.touches;
   if(!cluster.kinds.includes(pivot.kind))cluster.kinds.push(pivot.kind);
   if(pivot.pivotDate<cluster.firstTouchDate)cluster.firstTouchDate=pivot.pivotDate;
   if(pivot.pivotDate>cluster.lastTouchDate)cluster.lastTouchDate=pivot.pivotDate;
   if(pivot.confirmedDate>cluster.confirmedThrough)cluster.confirmedThrough=pivot.confirmedDate;
  }
  const zones=clusters.map((c,i)=>({id:"zone-"+(i+1),level:Number(c.price.toFixed(6)),lower:Number(c.min.toFixed(6)),upper:Number(c.max.toFixed(6)),touches:c.touches,role:c.price>close?"resistance":c.price<close?"support":"at_market",pivotKinds:c.kinds,firstTouchDate:c.firstTouchDate,lastTouchDate:c.lastTouchDate,confirmedThrough:c.confirmedThrough,distancePct:Number(((c.price/close-1)*100).toFixed(4))}))
   .sort((a,b)=>Math.abs(a.distancePct)-Math.abs(b.distancePct)||b.touches-a.touches).slice(0,maxZones);
  return {schemaVersion:1,status:"descriptive_zones_only",asOf:bars.at(-1).date,confirmation:{leftBars:left,rightBars:right,confirmedOnly:true},tolerancePct,priceTolerance:Number(tolerance.toFixed(6)),pivots,zones,limitations:["Zones are historical pivot clusters, not guaranteed support or resistance.","Pivots are unavailable until all rightBars confirmation bars have closed.","Tolerance is a configurable descriptive convention, not EGX-calibrated.","No BUY, SELL, short-selling, leverage, stop, target or execution instruction is produced.","Results inherit source, issuer identity, exchange calendar, adjusted-price and corporate-action limitations of input bars."]};
 }
 root.EGXTechnicalZones={analyze};
})(typeof window!=="undefined"?window:globalThis);
