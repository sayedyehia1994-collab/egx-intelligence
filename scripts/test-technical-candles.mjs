import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const ctx={globalThis:{},window:{}};
for(const f of ["technical-engine.js","technical-candles.js"])vm.runInNewContext(await readFile(new URL("../assets/"+f,import.meta.url),"utf8"),ctx);
const api=ctx.window.EGXCandlestickPatterns;
const mk=(d,o,h,l,c)=>({date:d,open:o,high:h,low:l,close:c,volume:1000});
const doji=api.analyze([mk("2026-01-01",10,11,9,10.02)]);
assert.ok(doji.patterns.some(p=>p.type==="doji"));
assert.ok(api.analyze([mk("2026-01-01",10,12,8,10)]).patterns.some(p=>p.type==="long_legged_doji"));
assert.ok(api.analyze([mk("2026-01-01",10,12,10,10)]).patterns.some(p=>p.type==="gravestone_doji"));
assert.ok(api.analyze([mk("2026-01-01",10,10,8,10)]).patterns.some(p=>p.type==="dragonfly_doji"));
assert.ok(api.analyze([mk("2026-01-01",10,12,9.9,11.9)]).patterns.some(p=>p.type==="marubozu"));
const engulf=api.analyze([mk("2026-01-01",10,10.5,8,8.5),mk("2026-01-02",8.2,11,8,10.8)]);
assert.ok(engulf.patterns.some(p=>p.type==="bullish_engulfing"));
const inside=api.analyze([mk("2026-01-01",10,12,8,10),mk("2026-01-02",10,11,9,10.5)]);
assert.ok(inside.patterns.some(p=>p.type==="inside_bar"));
const outside=api.analyze([mk("2026-01-01",10,11,9,10),mk("2026-01-02",10,12,8,11)]);
assert.ok(outside.patterns.some(p=>p.type==="outside_bar"));
const morning=api.analyze([mk("2026-01-01",12,12.5,9,9.5),mk("2026-01-02",9.4,9.8,9,9.5),mk("2026-01-03",9.6,12,9.5,11.5)]);
assert.ok(morning.patterns.some(p=>p.type==="morning_star"));
const tweezer=api.analyze([mk("2026-01-01",10,12,9,11),mk("2026-01-02",11,12.001,9.5,10)]);
assert.ok(tweezer.patterns.some(p=>p.type==="tweezer_top"));
const harami=api.analyze([mk("2026-01-01",12,12.5,9,9.5),mk("2026-01-02",10,11,9.8,10.5)]);
assert.ok(harami.patterns.some(p=>p.type==="bullish_harami"));
const evening=api.analyze([mk("2026-01-01",9,12,8.5,11.5),mk("2026-01-02",11.6,11.8,11.2,11.5),mk("2026-01-03",11.4,11.5,8.8,9)]);
assert.ok(evening.patterns.some(p=>p.type==="evening_star"));
const soldiers=api.analyze([mk("2026-01-01",8,9.5,7.8,9.2),mk("2026-01-02",9.1,10.5,9,10.2),mk("2026-01-03",10.1,11.5,10,11.2)]);
assert.ok(soldiers.patterns.some(p=>p.type==="three_white_soldiers"));
const risingThree=api.analyze([
 mk("2026-01-01",10,13,9.8,12.8),
 mk("2026-01-02",12.7,12.9,12,12.2),
 mk("2026-01-03",12.2,12.5,11.9,12.1),
 mk("2026-01-04",12.1,12.4,11.8,12.0),
 mk("2026-01-05",12.0,13.5,11.9,13.3)
]);
assert.ok(risingThree.patterns.some(p=>p.type==="rising_three_methods_candidate"&&p.family==="five_candle"&&p.firstDate==="2026-01-01"));
const invalid=[mk("2026-01-01",10,11,9,10)];invalid[0].open=null;
assert.throws(()=>api.analyze(invalid),/valid open/);
console.log("Candlestick pattern tests passed.");
