/* Trend and volatility research studies; causal, deterministic and score-free. */
(function(root){
 "use strict";
 const finite=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isFinite(Number(v));
 const n=v=>finite(v)?Number(v):null;
 const period=(p,min=1)=>{if(!Number.isInteger(p)||p<min)throw new TypeError("period must be an integer >= "+min);return p;};
 function wma(values,p){
  period(p);const out=Array(values.length).fill(null),den=p*(p+1)/2;
  for(let i=p-1;i<values.length;i++){const w=values.slice(i-p+1,i+1);if(w.some(v=>!finite(v)))continue;out[i]=w.reduce((s,v,j)=>s+Number(v)*(j+1),0)/den;}
  return out;
 }
 function ema(values,p){
  period(p);const out=Array(values.length).fill(null);let seed=[],current=null;
  for(let i=0;i<values.length;i++){const v=n(values[i]);if(v===null){seed=[];current=null;continue;}if(current===null){seed.push(v);if(seed.length===p){current=seed.reduce((a,b)=>a+b,0)/p;out[i]=current;}}else{current=(2/(p+1))*v+(1-2/(p+1))*current;out[i]=current;}}
  return out;
 }
 function dema(values,p){const a=ema(values,p),b=ema(a,p);return a.map((v,i)=>v===null||b[i]===null?null:2*v-b[i]);}
 function tema(values,p){const a=ema(values,p),b=ema(a,p),c=ema(b,p);return a.map((v,i)=>v===null||b[i]===null||c[i]===null?null:3*v-3*b[i]+c[i]);}
 function hma(values,p){
  period(p,2);const half=Math.max(1,Math.floor(p/2)),rootPeriod=Math.max(1,Math.floor(Math.sqrt(p))),a=wma(values,half),b=wma(values,p),diff=a.map((v,i)=>v===null||b[i]===null?null:2*v-b[i]);return wma(diff,rootPeriod);
 }
 function supertrend(bars,p=10,multiplier=3){
  period(p);if(!Number.isFinite(multiplier)||multiplier<=0)throw new TypeError("multiplier must be positive");
  const engine=root.EGXTechnicalEngine;if(!engine)throw new Error("EGXTechnicalEngine must be loaded first");
  const atr=engine.atr(bars,p),out=Array(bars.length).fill(null);let finalUpper=null,finalLower=null,direction=null;
  for(let i=0;i<bars.length;i++){
   if(atr[i]===null)continue;
   const mid=(Number(bars[i].high)+Number(bars[i].low))/2,upper=mid+multiplier*atr[i],lower=mid-multiplier*atr[i];
   if(finalUpper===null){finalUpper=upper;finalLower=lower;direction=Number(bars[i].close)>=mid?1:-1;}
   else{
    const prevClose=Number(bars[i-1].close);
    finalUpper=upper<finalUpper||prevClose>finalUpper?upper:finalUpper;
    finalLower=lower>finalLower||prevClose<finalLower?lower:finalLower;
    if(direction===1&&Number(bars[i].close)<finalLower)direction=-1;
    else if(direction===-1&&Number(bars[i].close)>finalUpper)direction=1;
   }
   out[i]={value:direction===1?finalLower:finalUpper,direction:direction===1?"up":"down",upper:finalUpper,lower:finalLower,atr:atr[i]};
  }
  return out;
 }
 function parabolicSar(bars,step=0.02,maxStep=0.2){
  if(!Number.isFinite(step)||step<=0||!Number.isFinite(maxStep)||maxStep<step)throw new TypeError("invalid PSAR acceleration parameters");
  const out=Array(bars.length).fill(null);if(bars.length<2)return out;
  let up=Number(bars[1].close)>=Number(bars[0].close),af=step,ep=up?Math.max(Number(bars[0].high),Number(bars[1].high)):Math.min(Number(bars[0].low),Number(bars[1].low));
  let sar=up?Math.min(Number(bars[0].low),Number(bars[1].low)):Math.max(Number(bars[0].high),Number(bars[1].high));
  out[1]={value:sar,direction:up?"up":"down",extremePoint:ep,acceleration:af};
  for(let i=2;i<bars.length;i++){
   const priorSar=sar;sar=priorSar+af*(ep-priorSar);
   if(up)sar=Math.min(sar,Number(bars[i-1].low),Number(bars[i-2].low));
   else sar=Math.max(sar,Number(bars[i-1].high),Number(bars[i-2].high));
   const high=Number(bars[i].high),low=Number(bars[i].low);
   if(up&&low<sar){up=false;sar=ep;ep=low;af=step;}
   else if(!up&&high>sar){up=true;sar=ep;ep=high;af=step;}
   else if(up&&high>ep){ep=high;af=Math.min(maxStep,af+step);}
   else if(!up&&low<ep){ep=low;af=Math.min(maxStep,af+step);}
   out[i]={value:sar,direction:up?"up":"down",extremePoint:ep,acceleration:af};
  }
  return out;
 }
 function keltner(bars,emaPeriod=20,atrPeriod=10,multiplier=2){
  period(emaPeriod);period(atrPeriod);if(!Number.isFinite(multiplier)||multiplier<=0)throw new TypeError("multiplier must be positive");
  const engine=root.EGXTechnicalEngine;if(!engine)throw new Error("EGXTechnicalEngine must be loaded first");
  const mid=ema(bars.map(b=>Number(b.close)),emaPeriod),atr=engine.atr(bars,atrPeriod);
  return mid.map((v,i)=>v===null||atr[i]===null?null:{middle:v,upper:v+multiplier*atr[i],lower:v-multiplier*atr[i],atr:atr[i]});
 }
 function chandelier(bars,p=22,multiplier=3){
  period(p);if(!Number.isFinite(multiplier)||multiplier<=0)throw new TypeError("multiplier must be positive");
  const engine=root.EGXTechnicalEngine;if(!engine)throw new Error("EGXTechnicalEngine must be loaded first");
  const atr=engine.atr(bars,p),out=Array(bars.length).fill(null);
  for(let i=p-1;i<bars.length;i++){if(atr[i]===null)continue;const w=bars.slice(i-p+1,i+1),high=Math.max(...w.map(b=>Number(b.high))),low=Math.min(...w.map(b=>Number(b.low)));out[i]={long:high-multiplier*atr[i],short:low+multiplier*atr[i],highestHigh:high,lowestLow:low,atr:atr[i]};}
  return out;
 }
 function parkinsonVolatility(bars,p=20,annualization=252){
  period(p);if(!Number.isFinite(annualization)||annualization<=0)throw new TypeError("annualization must be positive");
  const out=Array(bars.length).fill(null),den=4*Math.log(2);
  for(let i=p-1;i<bars.length;i++){const w=bars.slice(i-p+1,i+1);if(w.some(b=>Number(b.high)<=0||Number(b.low)<=0))continue;const variance=w.reduce((s,b)=>s+Math.log(Number(b.high)/Number(b.low))**2,0)/(den*p);out[i]=Math.sqrt(variance*annualization)*100;}
  return out;
 }
 function calculate(bars,options={}){
  const engine=root.EGXTechnicalEngine;if(!engine)throw new Error("EGXTechnicalEngine must be loaded first");
  const validation=engine.validateBars(bars);if(!validation.valid)throw new TypeError("Invalid OHLCV bars; trend/volatility studies blocked");
  const closes=bars.map(b=>Number(b.close)),p=options.period??20,atrPeriod=options.atrPeriod??14;
  const values={
   dema:dema(closes,options.demaPeriod??20),tema:tema(closes,options.temaPeriod??20),
   hma:hma(closes,options.hmaPeriod??20),
   supertrend:supertrend(bars,options.supertrendPeriod??10,options.supertrendMultiplier??3),
   parabolicSar:parabolicSar(bars,options.psarStep??0.02,options.psarMaxStep??0.2),
   keltner:keltner(bars,options.keltnerEmaPeriod??20,options.keltnerAtrPeriod??10,options.keltnerMultiplier??2),
   chandelier:chandelier(bars,options.chandelierPeriod??22,options.chandelierMultiplier??3),
   parkinsonVolatility:parkinsonVolatility(bars,options.parkinsonPeriod??20,options.annualization??252),
   atrPercent:engine.atr(bars,atrPeriod).map((v,i)=>v===null?null:v/closes[i]*100)
  };
  return {schemaVersion:1,status:"descriptive_trend_volatility_metrics_only",asOf:bars.at(-1).date,parameters:{demaPeriod:options.demaPeriod??20,temaPeriod:options.temaPeriod??20,hmaPeriod:options.hmaPeriod??20,supertrendPeriod:options.supertrendPeriod??10,supertrendMultiplier:options.supertrendMultiplier??3,psarStep:options.psarStep??0.02,psarMaxStep:options.psarMaxStep??0.2,keltnerEmaPeriod:options.keltnerEmaPeriod??20,keltnerAtrPeriod:options.keltnerAtrPeriod??10,keltnerMultiplier:options.keltnerMultiplier??2,chandelierPeriod:options.chandelierPeriod??22,chandelierMultiplier:options.chandelierMultiplier??3,parkinsonPeriod:options.parkinsonPeriod??20,annualization:options.annualization??252,atrPeriod},rows:bars.map((bar,i)=>({date:bar.date,dema:values.dema[i],tema:values.tema[i],hma:values.hma[i],supertrend:values.supertrend[i],parabolicSar:values.parabolicSar[i],keltner:values.keltner[i],chandelier:values.chandelier[i],parkinsonVolatilityPct:values.parkinsonVolatility[i],atrPercent:values.atrPercent[i]})),limitations:["All calculations use only current and prior bars; no future bars are referenced.","PSAR and Supertrend are descriptive trend-following overlays, not entry/exit instructions.","Chandelier levels are volatility-distance measurements, not user stops or targets.","Parkinson volatility uses high/low ranges and does not capture overnight gaps; compare with close-based estimators separately.","Daily OHLCV cannot establish intraday path, executable fills, spread or market impact.","No BUY, SELL, short-selling, leverage, stop, target, sizing or execution instruction is produced."]};
 }
 root.EGXTrendVolatility={wma,ema,dema,tema,hma,supertrend,parabolicSar,keltner,chandelier,parkinsonVolatility,calculate};
})(typeof window!=="undefined"?window:globalThis);
