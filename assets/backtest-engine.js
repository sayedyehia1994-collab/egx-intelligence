/* Deterministic, price-only historical event evaluator. No fees, no slippage, no synthetic data. */
(function(root){
  "use strict";
  const n=v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v))?Number(v):null;
  const validBar=b=>{
    if(!b)return false;
    const o=n(b.open),h=n(b.high),l=n(b.low),c=n(b.close);
    return [o,h,l,c].every(v=>v!==null&&v>0)&&h>=Math.max(o,l,c)&&l<=Math.min(o,h,c);
  };
  function evaluate({bars,signals,horizon=5,targetPct=2,stopPct=2}={}){
    if(!Array.isArray(bars)||!Array.isArray(signals)||!Number.isInteger(horizon)||horizon<1||!Number.isFinite(targetPct)||targetPct<=0||!Number.isFinite(stopPct)||stopPct<=0) throw new TypeError("Invalid bars, signals, horizon, targetPct or stopPct");
    const results=[],seen=new Set();
    for(const signal of signals){
      if(!signal||signal.index===null||signal.index===undefined||signal.index==="")continue;
      const i=Number(signal.index),ticker=String(signal.ticker||"");
      if(!Number.isInteger(i)||i<0||i>=bars.length-1||!validBar(bars[i+1]))continue;
      const key=ticker+"|"+i;
      if(seen.has(key))continue;
      seen.add(key);
      const entry=n(bars[i+1].open);
      if(!(entry>0))continue;
      const target=entry*(1+targetPct/100),stop=entry*(1-stopPct/100);
      let outcome="time_exit",exit=null,exitIndex=null,stopFirst=false;
      const last=Math.min(bars.length-1,i+horizon);
      for(let j=i+1;j<=last;j++){
        const b=bars[j];if(!validBar(b))continue;
        const o=n(b.open),h=n(b.high),l=n(b.low);
        if(o<=stop){outcome="stop";exit=o;exitIndex=j;stopFirst=true;break;}
        if(o>=target){outcome="target";exit=o;exitIndex=j;break;}
        const hitStop=l<=stop,hitTarget=h>=target;
        if(hitStop&&hitTarget){outcome="stop";exit=stop;exitIndex=j;stopFirst=true;break;}
        if(hitStop){outcome="stop";exit=stop;exitIndex=j;stopFirst=true;break;}
        if(hitTarget){outcome="target";exit=target;exitIndex=j;break;}
        if(j===last){exit=n(b.close);exitIndex=j;}
      }
      if(!(exit>0))continue;
      const priceReturnPct=(exit-entry)/entry*100;
      results.push({ticker,signalIndex:i,entryIndex:i+1,exitIndex,entryPrice:entry,exitPrice:exit,outcome,stopFirst,priceReturnPct});
    }
    const count=results.length,wins=results.filter(x=>x.priceReturnPct>0).length;
    const avg=count?results.reduce((s,x)=>s+x.priceReturnPct,0)/count:null;
    const targets=results.filter(x=>x.outcome==="target").length,stops=results.filter(x=>x.stopFirst).length;
    return {horizon,targetPct,stopPct,sampleSize:count,positiveReturnCount:wins,positiveReturnRatePct:count?wins/count*100:null,targetHitRatePct:count?targets/count*100:null,stopFirstRatePct:count?stops/count*100:null,averagePriceReturnPct:avg,results,returnBasis:"gross_price_only_no_fees_no_slippage",ambiguityPolicy:"same_bar_target_and_stop_counts_as_stop",duplicateSignalPolicy:"same_ticker_same_session_counted_once",ohlcValidation:"positive_prices_and_consistent_ohlc_required"};
  }
  root.EGXBacktestEngine={evaluate};
})(typeof window!=="undefined"?window:globalThis);
