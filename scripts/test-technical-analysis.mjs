import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const context={globalThis:{},window:{}};
const files=["technical-engine.js","technical-advanced.js","technical-context.js","technical-zones.js","technical-patterns.js","technical-breakouts.js","technical-candles.js","technical-event-study.js","technical-trend-volatility.js","technical-chart-patterns.js","technical-analysis.js"];
for(const file of files)vm.runInNewContext(await readFile(new URL("../assets/"+file,import.meta.url),"utf8"),context);
const api=context.window.EGXTechnicalAnalysis;
assert.ok(api);
const rows=[
 [9.2,9.5,8.9],[9.4,10,9.1],[9.3,9.6,9.0],[9.4,9.7,9.1],
 [9.5,10,9.2],[9.5,9.8,9.3],[10.5,10.7,9.5],[10.2,10.4,9.95]
];
const bars=rows.map(([close,high,low],i)=>({date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),open:close,high,low,close,volume:1000}));
const options={breakoutOptions:{leftBars:1,rightBars:1,zoneTolerancePct:1.5,minTouches:2,maxDistancePct:20,breakoutBufferPct:.1,retestTolerancePct:1,maxRetestBars:4,failureTolerancePct:1},eventStudyOptions:{horizons:[1,2]}};
const result=api.analyze(bars,options);
assert.equal(result.status,"descriptive_technical_snapshot_only");
assert.equal(result.asOf,bars.at(-1).date);
assert.equal(result.components.indicators.latest.date,result.asOf);
assert.equal(result.components.advancedIndicators.latest.date,result.asOf);
assert.equal(result.components.trendVolatility.status,"descriptive_trend_volatility_metrics_only");
assert.equal(result.components.trendVolatility.rows.at(-1).date,result.asOf);
assert.ok(result.components.trendVolatility.rows.at(-1).atrPercent===null||Number.isFinite(result.components.trendVolatility.rows.at(-1).atrPercent));\nassert.equal(result.components.chartPatterns.status,"objective_chart_pattern_observations_only");\nassert.equal(result.components.chartPatterns.asOf,result.asOf);
assert.ok(result.components.breakouts.events.some(e=>e.type==="upside_breakout_candidate"&&e.eventDate===bars[6].date));
assert.ok(result.components.eventStudy.events.some(e=>e.eventType==="upside_breakout_candidate"&&e.eventSource==="technical_breakout"));
const measured=result.components.eventStudy.events.find(e=>e.eventType==="upside_breakout_candidate");
assert.equal(measured.outcomes.find(o=>o.horizon===1).targetDate,bars[7].date);
assert.ok(result.limitations.some(x=>x.includes("No BUY, SELL")));
assert.ok(!("recommendation" in result)&&!("signals" in result));
const prefix=api.analyze(bars.slice(0,7),options);
assert.deepEqual(JSON.parse(JSON.stringify(prefix.components.breakouts.events)),JSON.parse(JSON.stringify(result.components.breakouts.events.filter(e=>e.eventDate<=bars[6].date))));
assert.deepEqual(JSON.parse(JSON.stringify(prefix.components.zones.pivots)),JSON.parse(JSON.stringify(result.components.zones.pivots.filter(p=>p.confirmedDate<=bars[6].date))));
const invalid=[...bars.slice(0,-1),{...bars.at(-1),high:1}];
assert.equal(api.analyze(invalid,options).status,"blocked");
assert.throws(()=>api.analyze(bars,{eventStudyOptions:{additionalEvents:{}}}),/must be an array/);
console.log("Unified technical analysis integration tests passed.");
