/* Deterministic, price-only historical event evaluator. No fees, no slippage, no synthetic data. */
(function(root){
  "use strict";
  const n=v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v))?Number(v):null;
  const validRangeBar=b=>{
    if(!b)return false;
    const h=n(b.high),l=n(b.low),c=n(b.close);
    return [h,l,c].every(v=>v!==null&&v>0)&&h>=l&&h>=c&&l<=c;
  };
  const validOpenBar=b=>{
    if(!validRangeBar(b))return false;
    const o=n(b.open),h=n(b.high),l=n(b.low);
    return o!==null&&o>0&&h>=o&&l<=o;
  };
  function evaluate({bars,signals,horizon=5,targetPct=2,stopPct=2,entryMode="next_open",onePositionPerTicker=false}={}){
    if(!Array.isArray(bars)||!Array.isArray(signals)||!Number.isInteger(horizon)||horizon<1||!Number.isFinite(targetPct)||targetPct<=0||!Number.isFinite(stopPct)||stopPct<=0||!["next_open","next_close"].includes(entryMode)) throw new TypeError("Invalid bars, signals, horizon, targetPct, stopPct or entryMode");
    const results=[],seen=new Set(),blockedUntil=new Map();
    const ordered=signals.map((signal,ordinal)=>({signal,ordinal})).sort((a,b)=>Number(a.signal?.index)-Number(b.signal?.index)||String(a.signal?.ticker||"").localeCompare(String(b.signal?.ticker||""))||a.ordinal-b.ordinal);
    for(const item of ordered){
      const signal=item.signal;
      if(!signal||signal.index===null||signal.index===undefined||signal.index==="")continue;
      const i=Number(signal.index),ticker=String(signal.ticker||"");
      if(!Number.isInteger(i)||i<0||i>=bars.length-1)continue;
      const key=ticker+"|"+i;
      if(seen.has(key))continue;
      seen.add(key);
      if(onePositionPerTicker&&i<=(blockedUntil.get(ticker)??-1))continue;
      const entryIndex=i+1,entryBar=bars[entryIndex];
      const entryValid=entryMode==="next_open"?validOpenBar(entryBar):validRangeBar(entryBar);
      if(!entryValid)continue;
      const entry=n(entryMode==="next_open"?entryBar.open:entryBar.close);
      if(!(entry>0))continue;
      const target=entry*(1+targetPct/100),stop=entry*(1-stopPct/100);
      let outcome="time_exit",exit=null,exitIndex=null,stopFirst=false;
      const last=entryMode==="next_open"?Math.min(bars.length-1,i+horizon):Math.min(bars.length-1,entryIndex+horizon);
      const first=entryMode==="next_open"?entryIndex:entryIndex+1;
      for(let j=first;j<=last;j++){
        const b=bars[j];
        if(!(entryMode==="next_open"?validOpenBar(b):validRangeBar(b)))continue;
        const o=n(b.open),h=n(b.high),l=n(b.low),c=n(b.close);
        if(entryMode==="next_open"&&o<=stop){outcome="stop";exit=o;exitIndex=j;stopFirst=true;break;}
        if(entryMode==="next_open"&&o>=target){outcome="target";exit=o;exitIndex=j;break;}
        const hitStop=l<=stop,hitTarget=h>=target;
        if(hitStop&&hitTarget){outcome="stop";exit=entryMode==="next_close"?Math.min(stop,c):stop;exitIndex=j;stopFirst=true;break;}
        if(hitStop){outcome="stop";exit=entryMode==="next_close"?Math.min(stop,c):stop;exitIndex=j;stopFirst=true;break;}
        if(hitTarget){outcome="target";exit=target;exitIndex=j;break;}
        if(j===last){exit=c;exitIndex=j;}
      }
      if(!(exit>0)||exitIndex===null)continue;
      const priceReturnPct=(exit-entry)/entry*100;
      results.push({ticker,signalIndex:i,entryIndex,exitIndex,entryPrice:entry,exitPrice:exit,outcome,stopFirst,priceReturnPct});
      if(onePositionPerTicker)blockedUntil.set(ticker,exitIndex);
    }
    const count=results.length,wins=results.filter(x=>x.priceReturnPct>0).length;
    const avg=count?results.reduce((s,x)=>s+x.priceReturnPct,0)/count:null;
    const targets=results.filter(x=>x.outcome==="target").length,stops=results.filter(x=>x.stopFirst).length;
    return {horizon,targetPct,stopPct,entryMode,onePositionPerTicker,sampleSize:count,positiveReturnCount:wins,positiveReturnRatePct:count?wins/count*100:null,targetHitRatePct:count?targets/count*100:null,stopFirstRatePct:count?stops/count*100:null,averagePriceReturnPct:avg,results,returnBasis:"gross_price_only_no_fees_no_slippage",ambiguityPolicy:"same_bar_target_and_stop_counts_as_stop",duplicateSignalPolicy:"same_ticker_same_session_counted_once",positionPolicy:onePositionPerTicker?"one_position_per_ticker_until_exit":"overlapping_signals_allowed",executionNote:entryMode==="next_close"?"Entry at next available traded-bar close; opening-price gap execution is unavailable and stop fills use min(stop,close).":"Entry and gap handling use the reported next-session open.",ohlcValidation:entryMode==="next_close"?"positive high/low/close with close inside range; open is not used":"positive prices and consistent OHLC required"};
  }
  root.EGXBacktestEngine={evaluate};
})(typeof window!=="undefined"?window:globalThis);
