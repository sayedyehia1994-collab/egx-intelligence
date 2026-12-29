import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const context={globalThis:{},window:{}};
vm.runInNewContext(await readFile(new URL("../assets/event-study.js",import.meta.url),"utf8"),context);
const api=context.window.EGXEventStudy;
assert.ok(api);
const bars=[
 {date:"2026-01-01",open:10,high:10.5,low:9.8,close:10.2},
 {date:"2026-01-02",open:10.2,high:11,low:10,close:10.8},
 {date:"2026-01-03",open:10.9,high:11.5,low:10.7,close:11.2},
 {date:"2026-01-04",open:11.1,high:11.3,low:10.5,close:10.8},
 {date:"2026-01-05",open:10.7,high:11.8,low:10.6,close:11.6},
 {date:"2026-01-06",open:11.7,high:12,low:11.4,close:11.9}
];
const result=api.study(bars,[{index:0,type:"upwardBreakout",date:bars[0].date}],{horizons:[1,3],roundTripCostBps:50});
assert.equal(result.samples[0].entryPrice,10.2,"entry must use next bar open, not event close");
assert.equal(result.samples[0].exitPrice,10.8);
assert.ok(Math.abs(result.samples[0].grossReturnPct-((10.8/10.2-1)*100))<1e-9);
assert.ok(Math.abs(result.samples[0].netReturnPct-(result.samples[0].grossReturnPct-0.5))<1e-9);
assert.ok(result.samples[0].mfePct>0);
assert.ok(result.samples[0].maePct<0);
assert.equal(result.samples[1].outcomeAvailableDate,"2026-01-04");
assert.equal(result.counts.complete,2);
const rows=[{date:"d1",upwardBreakout:{date:"d1",level:10}},{date:"d2",upwardRetest:{date:"d2",level:10},failedUpwardBreakout:null},{date:"d3",upwardContinuation:{date:"d3",level:10}}];
assert.deepEqual(JSON.parse(JSON.stringify(api.extractEvents(rows))),[
 {index:0,type:"upwardBreakout",date:"d1",level:10},
 {index:1,type:"upwardRetest",date:"d2",level:10},
 {index:2,type:"upwardContinuation",date:"d3",level:10}
]);
const overlap=api.study(bars,[{index:0,type:"breakout"},{index:1,type:"breakout"}],{horizons:[3]});
assert.equal(overlap.summary[0].overlappingN,1);
assert.equal(overlap.summary[0].nonOverlappingN,1);
const short=api.study(bars,[{index:4,type:"late"}],{horizons:[1,5]});
assert.equal(short.samples[0].status,"complete");
assert.equal(short.samples[1].status,"insufficient_forward_bars");
assert.throws(()=>api.study(bars,[],{horizons:[0]}),/horizons/);
assert.throws(()=>api.study(bars,[],{roundTripCostBps:-1}),/roundTripCostBps/);
assert.throws(()=>api.study(bars,[{index:99,type:"x"}]),/valid index/);
const invalid=api.study([{date:"d1",open:1,high:1,low:1,close:1},{date:"d2",open:null,high:2,low:1,close:1}], [{index:0,type:"x"}],{horizons:[1]});
assert.equal(invalid.samples[0].status,"invalid_forward_ohlc");
console.log("Event-study engine tests passed.");
