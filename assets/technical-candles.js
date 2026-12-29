/* Deterministic Japanese candlestick observations. No trade signals or context inference. */
(function(root){
"use strict";
const num=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isFinite(Number(v))?Number(v):null;
function candle(b){const o=num(b.open),h=num(b.high),l=num(b.low),c=num(b.close);if([o,h,l,c].some(v=>v===null)||h<l||o<l||o>h||c<l||c>h)return null;const range=h-l,body=Math.abs(c-o),upper=h-Math.max(o,c),lower=Math.min(o,c)-l;return {open:o,high:h,low:l,close:c,range,body,upperWick:upper,lowerWick:lower,bullish:c>o,bearish:c<o,flat:c===o,bodyPct:range?body/range:0,upperPct:range?upper/range:0,lowerPct:range?lower/range:0,mid:(o+c)/2};}
function analyze(bars,options={}){const base=root.EGXTechnicalEngine;if(!base||typeof base.validateBars!=="function")throw new Error("EGXTechnicalEngine must be loaded first");const validation=base.validateBars(bars);if(!validation.valid)throw new TypeError("Invalid OHLCV bars; candlestick analysis blocked");if(!Array.isArray(bars)||bars.length<1)throw new TypeError("At least one bar is required");const cs=bars.map(candle);if(cs.some(c=>c===null))throw new TypeError("Candlestick analysis requires valid open/high/low/close on every bar");const last=cs.length-1,patterns=[],a=cs[last],b=cs[last-1],c=cs[last-2],d=cs[last-3],e=cs[last-4],tickTol=options.equalPriceTolerance??0.002,smallBody=options.smallBodyRatio??0.30;if(!Number.isFinite(tickTol)||tickTol<0||!Number.isFinite(smallBody)||smallBody<0||smallBody>1)throw new TypeError("equalPriceTolerance must be non-negative and smallBodyRatio must be between 0 and 1");
const near=(x,y)=>Math.abs(x-y)<=Math.max(Math.abs(x),Math.abs(y),Number.MIN_VALUE)*tickTol;
const add=(type,family,bias,from=last,notes="")=>patterns.push({type,family,bias,firstDate:bars[from].date,lastDate:bars[last].date,confirmationDate:bars[last].date,status:"descriptive_candidate",notes});
const bullishGap=(x,y)=>y.low>x.high,bearishGap=(x,y)=>y.high<x.low;
const small=x=>x.bodyPct<=smallBody, long=x=>x.bodyPct>=0.65, marubozu=x=>x.bodyPct>=0.9&&x.upperPct<=0.05&&x.lowerPct<=0.05;
const single=[];
if(a.range===0)single.push("four_price_doji");
else{
 if(a.bodyPct<=0.1){single.push("doji");if(a.upperPct>=0.35&&a.lowerPct>=0.35)single.push("long_legged_doji");if(a.lowerPct<=0.05&&a.upperPct>=0.65)single.push("gravestone_doji");if(a.upperPct<=0.05&&a.lowerPct>=0.65)single.push("dragonfly_doji");}
 if(a.bodyPct>=0.9)single.push("marubozu");
 if(small(a)&&a.upperPct>=0.25&&a.lowerPct>=0.25)single.push("spinning_top");
 if(a.bodyPct<=0.15&&a.upperPct>=0.25&&a.lowerPct>=0.25)single.push("high_wave");
 if(a.lowerWick>=2*Math.max(a.body,1e-12)&&a.upperPct<=0.08)single.push("hammer_or_hanging_man_shape");
 if(a.upperWick>=2*Math.max(a.body,1e-12)&&a.lowerPct<=0.08)single.push("inverted_hammer_or_shooting_star_shape");
 if(long(a)&&a.lowerPct<=0.05&&a.upperPct<=0.05)single.push("belt_hold");
}
for(const type of single)add(type,"single_candle",type.includes("doji")||type==="spinning_top"||type==="high_wave"?"neutral_or_indecision":type.includes("hammer")||type.includes("shooting")?"context_dependent_reversal_shape":a.bullish?"bullish_candle":"bearish_candle");
if(b){
 if(b.bearish&&a.bullish&&a.open<=b.close&&a.close>=b.open)add("bullish_engulfing","two_candle","bullish_reversal_candidate",last-1);
 if(b.bullish&&a.bearish&&a.open>=b.close&&a.close<=b.open)add("bearish_engulfing","two_candle","bearish_reversal_candidate",last-1);
 if(b.bearish&&a.bullish&&a.open>b.close&&a.close<b.open)add("bullish_harami","two_candle","potential_pause",last-1);
 if(b.bullish&&a.bearish&&a.open<b.close&&a.close>b.open)add("bearish_harami","two_candle","potential_pause",last-1);
 if(b.bodyPct>0.1&&a.bodyPct<=0.1&&a.high<=Math.max(b.open,b.close)&&a.low>=Math.min(b.open,b.close))add("harami_cross","two_candle","potential_reversal_or_pause",last-1);
 if(a.high<b.high&&a.low>b.low)add("inside_bar","two_candle","range_compression",last-1);
 if(a.high>b.high&&a.low<b.low)add("outside_bar","two_candle","range_expansion",last-1);
 if(b.bearish&&a.bullish&&a.open<b.low&&a.close>b.mid&&a.close<b.open)add("piercing_line","two_candle","bullish_reversal_candidate",last-1);
 if(b.bullish&&a.bearish&&a.open>b.high&&a.close<b.mid&&a.close>b.open)add("dark_cloud_cover","two_candle","bearish_reversal_candidate",last-1);
 if(near(a.high,b.high))add("tweezer_top","two_candle","potential_bearish_reversal",last-1,"Equal-high tolerance is configurable; trend context is not inferred.");
 if(near(a.low,b.low))add("tweezer_bottom","two_candle","potential_bullish_reversal",last-1,"Equal-low tolerance is configurable; trend context is not inferred.");
 if(b.bearish&&a.bullish&&near(a.close,b.close))add("bullish_matching_close","two_candle","potential_support",last-1);
 if(b.bullish&&a.bearish&&near(a.close,b.close))add("bearish_matching_close","two_candle","potential_resistance",last-1);
 if(b.bearish&&a.bullish&&near(a.close,b.close))add("bullish_counterattack","two_candle","potential_bullish_reversal",last-1);
 if(b.bullish&&a.bearish&&near(a.close,b.close))add("bearish_counterattack","two_candle","potential_bearish_reversal",last-1);
 if(bullishGap(b,a))add("bullish_gap","two_candle","gap_observation",last-1);
 if(bearishGap(b,a))add("bearish_gap","two_candle","gap_observation",last-1);
 if(b.bearish&&a.bullish&&near(a.open,b.open))add("bullish_separating_lines_candidate","two_candle","continuation_candidate",last-1);
 if(b.bullish&&a.bearish&&near(a.open,b.open))add("bearish_separating_lines_candidate","two_candle","continuation_candidate",last-1);
 if(b.bearish&&a.bullish&&marubozu(b)&&marubozu(a)&&a.open>b.open)add("bullish_kicking_candidate","two_candle","strong_reversal_shape",last-1,"Requires true real-body gap; rare and sensitive to price-limit mechanics.");
 if(b.bullish&&a.bearish&&marubozu(b)&&marubozu(a)&&a.open<b.open)add("bearish_kicking_candidate","two_candle","strong_reversal_shape",last-1,"Requires true real-body gap; rare and sensitive to price-limit mechanics.");
}
if(c&&b){
 const midC=c.mid;
 if(c.bearish&&small(b)&&a.bullish&&a.close>midC)add("morning_star","three_candle","bullish_reversal_candidate",last-2);
 if(c.bullish&&small(b)&&a.bearish&&a.close<midC)add("evening_star","three_candle","bearish_reversal_candidate",last-2);
 if(c.bearish&&b.bodyPct<=0.1&&a.bullish&&bearishGap(c,b)&&bullishGap(b,a)&&a.close>midC)add("abandoned_baby_bottom_candidate","three_candle","bullish_reversal_candidate",last-2);
 if(c.bullish&&b.bodyPct<=0.1&&a.bearish&&bullishGap(c,b)&&bearishGap(b,a)&&a.close<midC)add("abandoned_baby_top_candidate","three_candle","bearish_reversal_candidate",last-2);
 if(c.flat&&b.flat&&a.flat&&near(c.open,b.open)&&near(b.open,a.open))add("tri_star_candidate","three_candle","potential_reversal",last-2);
 if(c.bullish&&b.bearish&&b.open<c.close&&b.close>c.open&&a.bearish&&a.close<c.open)add("three_inside_down_candidate","three_candle","bearish_reversal_candidate",last-2);
 if(c.bearish&&b.bullish&&b.open>c.close&&b.close<c.open&&a.bullish&&a.close>c.open)add("three_inside_up_candidate","three_candle","bullish_reversal_candidate",last-2);
 if(c.bearish&&b.bullish&&b.open<=c.close&&b.close>=c.open&&a.bullish&&a.close>b.close)add("three_outside_up_candidate","three_candle","bullish_reversal_candidate",last-2);
 if(c.bullish&&b.bearish&&b.open>=c.close&&b.close<=c.open&&a.bearish&&a.close<b.close)add("three_outside_down_candidate","three_candle","bearish_reversal_candidate",last-2);
 if(c.bearish&&b.bullish&&a.bearish&&near(c.close,a.close)&&b.close>Math.max(c.close,a.close))add("stick_sandwich_candidate","three_candle","potential_support",last-2);
 if(c.bullish&&b.bullish&&a.bullish&&c.close<b.close&&b.close<a.close&&[a,b,c].every(long))add("three_white_soldiers","three_candle","bullish_sequence",last-2);
 if(c.bearish&&b.bearish&&a.bearish&&c.close>b.close&&b.close>a.close&&[a,b,c].every(long))add("three_black_crows","three_candle","bearish_sequence",last-2);
 if(c.bullish&&b.bullish&&a.bullish&&a.open>b.open&&a.close>c.close&&[a,b,c].every(x=>x.upperWick>x.body*0.5))add("advance_block_candidate","three_candle","possible_bullish_exhaustion",last-2);
 if(c.bearish&&b.bearish&&a.bearish&&a.open<b.open&&a.close<c.close&&[a,b,c].every(x=>x.lowerWick>x.body*0.5))add("deliberation_or_stall_candidate","three_candle","possible_bearish_exhaustion",last-2);
}
if(e&&d&&c&&b){
 const contained=x=>x.high<=e.high&&x.low>=e.low;
 if(e.bullish&&long(e)&&d.bearish&&c.bearish&&b.bearish&&a.bullish&&[d,c,b].every(x=>small(x)&&contained(x))&&a.close>e.close)add("rising_three_methods_candidate","five_candle","bullish_continuation_candidate",last-4,"One long bullish candle, three smaller bearish candles contained within its range, then a bullish close above the first candle.");
 if(e.bearish&&long(e)&&d.bullish&&c.bullish&&b.bullish&&a.bearish&&[d,c,b].every(x=>small(x)&&contained(x))&&a.close<e.close)add("falling_three_methods_candidate","five_candle","bearish_continuation_candidate",last-4,"One long bearish candle, three smaller bullish candles contained within its range, then a bearish close below the first candle.");
}
return {schemaVersion:2,status:"candlestick_observations_only",asOf:bars[last].date,parameters:{equalPriceTolerance:tickTol,smallBodyRatio:smallBody},patterns,latestCandle:{date:bars[last].date,bodyPct:Number(a.bodyPct.toFixed(4)),upperWick:Number(a.upperWick.toFixed(6)),lowerWick:Number(a.lowerWick.toFixed(6)),range:a.range,direction:a.bullish?"bullish":a.bearish?"bearish":"flat"},coverageFamilies:["single candle","two-candle combinations","three-candle combinations","multi-candle continuation candidates"],limitations:["Pattern definitions are deterministic approximations of named Japanese candle formations; definitions vary across schools and data vendors.","Context-dependent names (hammer/hanging man, inverted hammer/shooting star) are reported as shapes because trend context is not inferred here.","Patterns are not probabilities, forecasts or standalone signals.","Daily OHLC cannot reveal intrabar ordering, true opening-auction mechanics or tick-level gaps.","EGX price limits, illiquidity, stale prices, splits and rights issues can distort apparent gaps and formations.","No BUY, SELL, short-selling, leverage, stop, target, sizing or execution instruction is produced."]};}
root.EGXCandlestickPatterns={analyze,candle};
})(typeof window!=="undefined"?window:globalThis);
