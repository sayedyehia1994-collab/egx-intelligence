/* Interpretable technical context; deliberately not a trade-signal engine. */
(function(root){
  "use strict";
  const finite = value => value !== null && value !== undefined && value !== "" &&
    typeof value !== "boolean" && Number.isFinite(Number(value));
  const value = input => finite(input) ? Number(input) : null;
  function evaluate(bars, calculation, options = {}) {
    const engine=root.EGXTechnicalEngine;
    if(!engine||typeof engine.validateBars!=="function")throw new Error("EGXTechnicalEngine must be loaded first");
    const validation=engine.validateBars(bars);
    if(!validation.valid)return {status:"blocked",reason:"invalid_ohlcv",validation,context:null};
    const rows=calculation?.rows;
    if(!Array.isArray(rows)||rows.length!==bars.length)return {status:"blocked",reason:"indicator_row_count_mismatch",validation,context:null};
    for(let i=0;i<bars.length;i++)if(rows[i]?.date!==bars[i]?.date)return {status:"blocked",reason:"indicator_date_alignment_mismatch",index:i,validation,context:null};
    const lastBar=bars[bars.length-1],last=rows[rows.length-1],close=value(lastBar.close);
    const sma20=value(last.sma?.["20"]),sma50=value(last.sma?.["50"]),sma200=value(last.sma?.["200"]);
    const ema20=value(last.ema?.["20"]),ema50=value(last.ema?.["50"]),ema200=value(last.ema?.["200"]);
    const macdLine=value(last.macdLine),macdSignal=value(last.macdSignal);
    const rsi=value(last.rsi),adx=value(last.adx),plusDI=value(last.plusDI),minusDI=value(last.minusDI),atr=value(last.atr),relativeVolume=value(last.relativeVolume);
    const cmfValue=value(last.cmf),mfiValue=value(last.mfi),obvDelta=value(last.obvChange);
    const swingStructure=last.swingStructure??"insufficient_history",latestSwingHigh=last.latestConfirmedSwingHigh??null,latestSwingLow=last.latestConfirmedSwingLow??null;\n    const breakoutState={phase:last.breakoutPhase??"idle",activeLevel:last.activeBreakoutLevel??null,upwardBreakout:last.upwardBreakout??null,upwardRetest:last.upwardRetest??null,failedUpwardBreakout:last.failedUpwardBreakout??null,upwardContinuation:last.upwardContinuation??null};
    const thresholds={adxStrong:options.adxStrong??25,adxWeak:options.adxWeak??20,rsiPositive:options.rsiPositive??55,rsiNegative:options.rsiNegative??45,rsiOverbought:options.rsiOverbought??70,rsiOversold:options.rsiOversold??30,relativeVolumeElevated:options.relativeVolumeElevated??1.5,relativeVolumeSubdued:options.relativeVolumeSubdued??0.75};
    if(!(thresholds.adxStrong>thresholds.adxWeak)||!(thresholds.rsiPositive>thresholds.rsiNegative)||!(thresholds.rsiOverbought>thresholds.rsiPositive)||!(thresholds.rsiOversold<thresholds.rsiNegative)||!(thresholds.relativeVolumeElevated>thresholds.relativeVolumeSubdued))throw new TypeError("context thresholds are inconsistent");
    const trendReady=[close,sma20,sma50,sma200].every(v=>v!==null);
    let trendAlignment="insufficient_history",priceVsSma50="unavailable";
    if(close!==null&&sma50!==null)priceVsSma50=close>sma50?"above":close<sma50?"below":"at";
    if(trendReady){if(close>sma20&&sma20>sma50&&sma50>sma200)trendAlignment="bullish_stack";else if(close<sma20&&sma20<sma50&&sma50<sma200)trendAlignment="bearish_stack";else trendAlignment="mixed";}
    const emaTrendReady=[close,ema20,ema50,ema200].every(v=>v!==null);
    let emaTrendAlignment="insufficient_history";
    if(emaTrendReady){if(close>ema20&&ema20>ema50&&ema50>ema200)emaTrendAlignment="bullish_stack";else if(close<ema20&&ema20<ema50&&ema50<ema200)emaTrendAlignment="bearish_stack";else emaTrendAlignment="mixed";}
    const macdState=macdLine===null?"unavailable":macdLine>0?"positive":macdLine<0?"negative":"neutral";
    const macdSignalRelation=macdLine===null||macdSignal===null?"unavailable":macdLine>macdSignal?"above_signal":macdLine<macdSignal?"below_signal":"at_signal";
    const trendStrength=adx===null?"unavailable":adx>=thresholds.adxStrong?"strong":adx<thresholds.adxWeak?"weak":"developing";
    const directionalPressure=plusDI===null||minusDI===null?"unavailable":plusDI>minusDI?"positive":minusDI>plusDI?"negative":"balanced";
    const momentum=rsi===null?"unavailable":rsi>=thresholds.rsiPositive?"positive":rsi<=thresholds.rsiNegative?"negative":"neutral";
    const momentumExtreme=rsi===null?"unavailable":rsi>=thresholds.rsiOverbought?"overbought":rsi<=thresholds.rsiOversold?"oversold":"within_range";
    const participation=relativeVolume===null?"unavailable":relativeVolume>=thresholds.relativeVolumeElevated?"elevated":relativeVolume<=thresholds.relativeVolumeSubdued?"subdued":"typical";
    const moneyFlowPressure=cmfValue===null?"unavailable":cmfValue>0?"positive":cmfValue<0?"negative":"neutral";
    const moneyFlowIndexState=mfiValue===null?"unavailable":mfiValue>50?"positive":mfiValue<50?"negative":"balanced";
    const obvDirection=obvDelta===null?"unavailable":obvDelta>0?"rising":obvDelta<0?"falling":"flat";
    const volatilityPct=atr===null||close===null||close<=0?null:100*atr/close,observations=[];
    if((trendAlignment==="bullish_stack"&&directionalPressure==="negative")||(trendAlignment==="bearish_stack"&&directionalPressure==="positive"))observations.push("trend_directional_pressure_conflict");
    if((trendAlignment==="bullish_stack"&&momentum==="negative")||(trendAlignment==="bearish_stack"&&momentum==="positive"))observations.push("trend_momentum_conflict");
    if(momentumExtreme==="overbought")observations.push("momentum_overbought");
    if(momentumExtreme==="oversold")observations.push("momentum_oversold");
    if(participation==="elevated")observations.push("volume_above_reference");
    if(participation==="subdued")observations.push("volume_below_reference");
    if(moneyFlowPressure==="positive"&&obvDirection==="falling")observations.push("money_flow_obv_conflict");
    if(moneyFlowPressure==="negative"&&obvDirection==="rising")observations.push("money_flow_obv_conflict");
    return {schemaVersion:1,status:"descriptive_context_only",asOf:lastBar.date,context:{trendAlignment,emaTrendAlignment,priceVsSma50,trendStrength,directionalPressure,momentum,momentumExtreme,macdState,macdSignalRelation,participation,moneyFlowPressure,moneyFlowIndexState,obvDirection,swingStructure,breakoutPhase:breakoutState.phase,atrPct:volatilityPct===null?null:Number(volatilityPct.toFixed(6)),observations},inputs:{close,sma20,sma50,sma200,ema20,ema50,ema200,macdLine,macdSignal,cmf:cmfValue,mfi:mfiValue,obvChange:obvDelta,latestConfirmedSwingHigh:latestSwingHigh,latestConfirmedSwingLow:latestSwingLow,breakoutState,rsi,adx,plusDI,minusDI,atr,relativeVolume,rsi14:rsi,adx14:adx,plusDI14:plusDI,minusDI14:minusDI,atr14:atr,indicatorPeriods:{rsi:calculation.parameters?.rsiPeriod??14,adx:calculation.parameters?.adxPeriod??14,atr:calculation.parameters?.atrPeriod??14,relativeVolume:calculation.parameters?.relativeVolumePeriod??20,emaPeriods:calculation.parameters?.emaPeriods??[20,50,200],macdFast:calculation.parameters?.macdFastPeriod??12,macdSlow:calculation.parameters?.macdSlowPeriod??26,macdSignal:calculation.parameters?.macdSignalPeriod??9,cmf:calculation.parameters?.cmfPeriod??20,mfi:calculation.parameters?.mfiPeriod??14,obvChange:calculation.parameters?.obvChangePeriod??20,swingLeftBars:calculation.parameters?.swingLeftBars??3,swingRightBars:calculation.parameters?.swingRightBars??3,breakoutAtrBuffer:calculation.parameters?.breakoutAtrBuffer??0.1,retestAtrTolerance:calculation.parameters?.retestAtrTolerance??0.25,maxRetestBars:calculation.parameters?.maxRetestBars??10}},thresholds,validation,limitations:["No composite score or probability is calculated.","No BUY, SELL, short-selling, leverage or execution instruction is produced.","Swing pivots are available only on their confirmation date; pivotDate is historical metadata and must not be treated as the event date.","Upward breakout, retest, failure and continuation events use only previously confirmed resistance; event dates are observation dates, not execution instructions.","Interpretation inherits all source, identity, price-basis and corporate-action limitations of the input bars."]};
  }
  root.EGXTechnicalContext={evaluate};
})(typeof window!=="undefined"?window:globalThis);
