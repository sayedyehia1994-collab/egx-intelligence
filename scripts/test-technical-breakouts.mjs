import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const context={globalThis:{},window:{}};
for(const path of ["../assets/technical-engine.js","../assets/technical-zones.js","../assets/technical-breakouts.js"])vm.runInNewContext(await readFile(new URL(path,import.meta.url),"utf8"),context);
const {EGXTechnicalEngine:engine,EGXTechnicalBreakouts:breakouts}=context.window;
assert.ok(engine&&breakouts);
const rows=[
 [9.2,9.5,8.9],[9.4,10,9.1],[9.3,9.6,9.0],[9.4,9.7,9.1],
 [9.5,10,9.2],[9.5,9.8,9.3],[10.5,10.7,9.5],[10.2,10.4,9.95]
];
const bars=rows.map(([close,high,low],i)=>({date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),open:close,high,low,close,volume:1000}));
const options={leftBars:1,rightBars:1,zoneTolerancePct:1.5,minTouches:2,maxDistancePct:20,breakoutBufferPct:0.1,retestTolerancePct:1,maxRetestBars:4,failureTolerancePct:1};
const report=breakouts.analyze(bars,options);
assert.equal(report.status,"causal_breakout_observations_only");
assert.ok(report.events.some(e=>e.type==="upside_breakout_candidate"&&e.eventDate===bars[6].date));
assert.ok(report.events.some(e=>e.type==="upside_retest_hold_candidate"&&e.eventDate===bars[7].date));
assert.ok(report.events.every(e=>e.confirmedDate<=report.asOf));
const failedBars=bars.slice(0,7).concat([{...bars[7],open:9.7,high:10,low:9.5,close:9.7}]);
const failed=breakouts.analyze(failedBars,options);
assert.ok(failed.events.some(e=>e.type==="failed_upside_breakout_candidate"&&e.eventDate===failedBars[7].date));
const supportRows=[
 [10,10.5,9.5],[9.5,10,9],[9.6,10,9.2],[9.4,9.8,9.1],
 [9.3,9.7,9],[9.5,9.8,9.2],[8.5,9.6,8.4],[8.7,9.05,8.5]
];
const supportBars=supportRows.map(([close,high,low],i)=>({date:new Date(Date.UTC(2026,1,1+i)).toISOString().slice(0,10),open:close,high,low,close,volume:1000}));
const downside=breakouts.analyze(supportBars,options);
assert.ok(downside.events.some(e=>e.type==="downside_breakdown_candidate"&&e.eventDate===supportBars[6].date));
assert.ok(downside.events.some(e=>e.type==="downside_retest_rejection_candidate"&&e.eventDate===supportBars[7].date));
const failedDownBars=supportBars.slice(0,7).concat([{...supportBars[7],open:9.2,high:9.3,low:9.05,close:9.2}]);
const failedDown=breakouts.analyze(failedDownBars,options);
assert.ok(failedDown.events.some(e=>e.type==="failed_downside_breakdown_candidate"&&e.eventDate===failedDownBars[7].date));
const roleChangeRows=rows.slice(0,6).concat([[10.005,10.006,9.8],[10.5,10.7,9.5],[10.2,10.4,9.95]]);
const roleChangeBars=roleChangeRows.map(([close,high,low],i)=>({date:new Date(Date.UTC(2026,2,1+i)).toISOString().slice(0,10),open:close,high,low,close,volume:1000}));
const roleChange=breakouts.analyze(roleChangeBars,options);
assert.ok(roleChange.events.some(e=>e.type==="upside_breakout_candidate"&&e.eventDate===roleChangeBars[7].date),"A zone role flip must not suppress a buffered resistance crossing");
const prefix=breakouts.analyze(bars.slice(0,7),options);
const extended=breakouts.analyze(bars,options);
assert.deepEqual(JSON.parse(JSON.stringify(prefix.events)),JSON.parse(JSON.stringify(extended.events.filter(e=>e.eventDate<=bars[6].date))));
assert.ok(prefix.openCandidates.some(e=>e.direction==="up"));
assert.equal(breakouts.analyze([{...bars[0],high:1}],options).status,"blocked");
assert.throws(()=>breakouts.analyze(bars,{...options,maxRetestBars:0}),/invalid/);
assert.ok(report.limitations.some(x=>x.includes("No BUY, SELL")));
console.log("Technical breakout and retest tests passed.");
