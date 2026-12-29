/* Unified descriptive technical snapshot; research-only and deliberately score-free. */
(function(root){
 "use strict";
 function analyze(bars,options={}){
  const base=root.EGXTechnicalEngine,advanced=root.EGXAdvancedTechnical,contextEngine=root.EGXTechnicalContext;
  const zonesEngine=root.EGXTechnicalZones,patternsEngine=root.EGXTechnicalPatterns;
  const breakoutEngine=root.EGXTechnicalBreakouts,candlesEngine=root.EGXCandlestickPatterns,trendEngine=root.EGXTrendVolatility,chartEngine=root.EGXChartPatterns,studyEngine=root.EGXTechnicalEventStudy;
  const required=[base,advanced,contextEngine,zonesEngine,patternsEngine,breakoutEngine,candlesEngine,trendEngine,chartEngine,studyEngine];
  if(required.some(x=>!x))throw new Error("All technical research modules must be loaded before unified analysis");
  const validation=base.validateBars(bars);
  if(!validation.valid)return {status:"blocked",reason:"invalid_ohlcv",validation,asOf:null};
  const indicators=base.calculate(bars,options.indicatorOptions??{});
  const advancedIndicators=advanced.calculate(bars,options.advancedOptions??{});
  const context=contextEngine.evaluate(bars,indicators,options.contextOptions??{});
  const zones=zonesEngine.analyze(bars,options.zoneOptions??{});
  const patterns=patternsEngine.analyze(bars,indicators,options.patternOptions??{});
  const breakouts=breakoutEngine.analyze(bars,options.breakoutOptions??{});
  const candlesticks=candlesEngine.analyze(bars,options.candlestickOptions??{});
  const trendVolatility=trendEngine.calculate(bars,options.trendVolatilityOptions??{});
  const chartPatterns=chartEngine.analyze(bars,options.chartPatternOptions??{});\n  const chartPatternHistory=chartEngine.analyzeHistory(bars,options.chartPatternOptions??{});
  const priorExternal=options.eventStudyOptions?.additionalEvents??[];
  if(!Array.isArray(priorExternal))throw new TypeError("eventStudyOptions.additionalEvents must be an array");
  const breakoutEvents=breakouts.events.map(event=>({...event,source:"technical_breakout"}));
  const chartPatternEvents=chartPatternHistory.patterns.filter(event=>event.confirmationDate).map(event=>({
   ...event,
   eventDate:event.lastPivotDate,
   confirmedDate:event.confirmationDate,
   breakoutDate:event.confirmationDate,
   direction:event.direction,
   level:event.confirmationLevel??event.neckline,
   source:"technical_chart_pattern"
  }));
  const eventStudy=studyEngine.analyze(bars,indicators,{
   ...(options.eventStudyOptions??{}),
   patternOptions:options.eventStudyOptions?.patternOptions??options.patternOptions??{},
   additionalEvents:[...priorExternal,...breakoutEvents,...chartPatternEvents]
  });
  const observations=[];
  if(context.context.trendAlignment==="bullish_stack"&&patterns.marketStructure==="lower_highs_lower_lows")observations.push("moving_average_and_swing_structure_conflict");
  if(context.context.trendAlignment==="bearish_stack"&&patterns.marketStructure==="higher_highs_higher_lows")observations.push("moving_average_and_swing_structure_conflict");
  if(context.context.trendAlignment==="bullish_stack"&&patterns.marketStructure==="higher_highs_higher_lows")observations.push("moving_average_and_swing_structure_alignment");
  if(context.context.trendAlignment==="bearish_stack"&&patterns.marketStructure==="lower_highs_lower_lows")observations.push("moving_average_and_swing_structure_alignment");
  const latestBreakout=breakouts.events.at(-1);
  if(latestBreakout&&latestBreakout.eventDate===bars.at(-1).date)observations.push("latest_bar_contains_"+latestBreakout.type);
  return {
   schemaVersion:1,status:"descriptive_technical_snapshot_only",asOf:bars.at(-1).date,barCount:bars.length,
   components:{
    indicators:{status:"calculated",asOf:indicators.rows.at(-1).date,latest:indicators.rows.at(-1)},
    advancedIndicators:{status:"calculated",asOf:advancedIndicators.rows.at(-1).date,latest:advancedIndicators.rows.at(-1)},
    context,zones,patterns,breakouts,candlesticks,trendVolatility,chartPatterns,chartPatternHistory,eventStudy
   },
   observations,
   methodology:{evidenceGroups:["trend and directional pressure","confirmed swing structure","momentum and volatility","volume participation","price zones and breakouts","candlestick descriptions","trend and volatility overlays","classical chart-pattern geometry","historical confirmed chart-pattern events"],aggregation:"No composite score, probability or correlated-indicator vote is calculated.",eventStudy:"Retrospective only; forward outcomes are not available at event time."},
   limitations:[
    "This is a unified descriptive research snapshot, not a forecast or trade recommendation.",
    "Indicator agreement is not proof of predictive edge; correlated features are not counted as independent votes.",
    "Supertrend, PSAR and Chandelier values are descriptive overlays, not entry, exit, stop or target instructions.",
    "Classical chart formations require confirmed pivots and explicit neckline geometry; developing patterns are not confirmed breakouts.",
    "Event-study forward returns are retrospective and must never be exposed as current information.",
    "Daily OHLC cannot establish intraday execution, queue position, spread or market impact.",
    "All modules inherit source rights, ticker identity, point-in-time universe, liquidity, price-basis and corporate-action limitations.",
    "No BUY, SELL, short-selling, leverage, stop, target, position sizing, order or execution instruction is produced."
   ]
  };
 }
 root.EGXTechnicalAnalysis={analyze};
})(typeof window!=="undefined"?window:globalThis);
