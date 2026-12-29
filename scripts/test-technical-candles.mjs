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
const lowPricedTweezer=api.analyze([mk("2026-01-03",0.010,0.012,0.009,0.011),mk("2026-01-04",0.011,0.0121,0.0095,0.010)]);
assert.ok(!lowPricedTweezer.patterns.some(p=>p.type==="tweezer_top"),"Relative equal-price tolerance must not become a large absolute tolerance below one currency unit");
const closeLowPricedTweezer=api.analyze([mk("2026-01-03",0.010,0.012,0.009,0.011),mk("2026-01-04",0.011,0.012001,0.0095,0.010)]);
assert.ok(closeLowPricedTweezer.patterns.some(p=>p.type==="tweezer_top"));
assert.throws(()=>api.analyze([mk("2026-01-01",10,12,9,11),mk("2026-01-02",11,12,9.5,10)],{equalPriceTolerance:-0.1}),/equalPriceTolerance/);
assert.throws(()=>api.analyze([mk("2026-01-01",10,12,9,11)],{smallBodyRatio:1.1}),/smallBodyRatio/);
const harami=api.analyze([mk("2026-01-01",12,12.5,9,9.5),mk("2026-01-02",10,11,9.8,10.5)]);
assert.ok(harami.patterns.some(p=>p.type==="bullish_harami"));
const evening=api.analyze([mk("2026-01-01",9,12,8.5,11.5),mk("2026-01-02",11.6,11.8,11.2,11.5),mk("2026-01-03",11.4,11.5,8.8,9)]);
assert.ok(evening.patterns.some(p=>p.type==="evening_star"));
const soldiers=api.analyze([mk("2026-01-01",8,9.5,7.8,9.2),mk("2026-01-02",9.1,10.5,9,10.2),mk("2026-01-03",10.1,11.5,10,11.2)]);
assert.ok(soldiers.patterns.some(p=>p.type==="three_white_soldiers"));
const risingThree=api.analyze([
 mk("2026-01-01",10,13,9.8,12.8),
 mk("2026-01-02",12.7,12.9,12,12.55),
 mk("2026-01-03",12.55,12.7,12.2,12.45),
 mk("2026-01-04",12.45,12.6,12.1,12.35),
 mk("2026-01-05",12.0,13.5,11.9,13.3)
]);
assert.ok(risingThree.patterns.some(p=>p.type==="rising_three_methods_candidate"&&p.family==="five_candle"&&p.firstDate==="2026-01-01"));
const fallingThree=api.analyze([
 mk("2026-02-01",13,13.2,10,10.2),
 mk("2026-02-02",10.3,11,10.1,10.4),
 mk("2026-02-03",10.4,10.8,10.2,10.5),
 mk("2026-02-04",10.5,10.9,10.3,10.6),
 mk("2026-02-05",11.0,11.1,9.5,9.7)
]);
assert.ok(fallingThree.patterns.some(p=>p.type==="falling_three_methods_candidate"&&p.family==="five_candle"&&p.firstDate==="2026-02-01"));
const shortFirstRising=api.analyze([
 mk("2026-03-05",10,10.5,9.5,10.02),
 mk("2026-03-06",10.0,10.2,9.8,9.9),
 mk("2026-03-07",9.9,10.1,9.8,9.92),
 mk("2026-03-08",9.92,10.0,9.8,9.9),
 mk("2026-03-09",9.8,10.5,9.7,10.4)
]);
assert.ok(!shortFirstRising.patterns.some(p=>p.type==="rising_three_methods_candidate"),"A short first candle must not qualify as rising three methods");
const partialRising=api.analyze([
 mk("2026-03-01",10,13,9.8,12.8),
 mk("2026-03-02",12.7,12.9,12,12.2),
 mk("2026-03-03",12.2,12.5,11.9,12.1),
 mk("2026-03-04",12.1,12.4,11.8,12.0)
]);
assert.ok(!partialRising.patterns.some(p=>p.type==="rising_three_methods_candidate"));
const invalid=[mk("2026-01-01",10,11,9,10)];invalid[0].open=null;
assert.throws(()=>api.analyze(invalid),/valid open/);
const counterattack=api.analyze([mk("2026-04-01",12,12.2,9.8,10),mk("2026-04-02",8,10.2,7.8,10)]);
assert.ok(counterattack.patterns.some(p=>p.type==="bullish_counterattack"));
const separating=api.analyze([mk("2026-04-03",10,10.2,7.8,8),mk("2026-04-04",10,12.2,9.8,12)]);
assert.ok(separating.patterns.some(p=>p.type==="bullish_separating_lines_candidate"));
const kicking=api.analyze([mk("2026-04-05",12,12,10,10),mk("2026-04-06",13,15,13,15)]);
assert.ok(kicking.patterns.some(p=>p.type==="bullish_kicking_candidate"));
const abandonedBottom=api.analyze([mk("2026-04-07",12,13,10,10.5),mk("2026-04-08",9.6,9.8,9.4,9.6),mk("2026-04-09",10.2,12,10,11.8)]);
assert.ok(abandonedBottom.patterns.some(p=>p.type==="abandoned_baby_bottom_candidate"));
const insideUp=api.analyze([mk("2026-04-10",12,12.5,7.5,8),mk("2026-04-11",9,10.5,8.8,10),mk("2026-04-12",10.1,13,10,12.8)]);
assert.ok(insideUp.patterns.some(p=>p.type==="three_inside_up_candidate"));
const outsideUp=api.analyze([mk("2026-04-13",12,12.5,7.5,8),mk("2026-04-14",7.4,12.7,7.2,12.6),mk("2026-04-15",12.7,13.8,12.5,13.5)]);
assert.ok(outsideUp.patterns.some(p=>p.type==="three_outside_up_candidate"));
const sandwich=api.analyze([mk("2026-04-16",12,12.5,9.8,10),mk("2026-04-17",10,13.2,9.8,13),mk("2026-04-18",12,12.2,9.8,10)]);
assert.ok(sandwich.patterns.some(p=>p.type==="stick_sandwich_candidate"));
const counterattack=api.analyze([mk("2026-04-01",12,12.2,9.8,10),mk("2026-04-02",8,10.2,7.8,10)]);
assert.ok(counterattack.patterns.some(p=>p.type==="bullish_counterattack"));
const separating=api.analyze([mk("2026-04-03",10,10.2,7.8,8),mk("2026-04-04",10,12.2,9.8,12)]);
assert.ok(separating.patterns.some(p=>p.type==="bullish_separating_lines_candidate"));
const kicking=api.analyze([mk("2026-04-05",12,12,10,10),mk("2026-04-06",13,15,13,15)]);
assert.ok(kicking.patterns.some(p=>p.type==="bullish_kicking_candidate"));
const abandonedBottom=api.analyze([mk("2026-04-07",12,13,10,10.5),mk("2026-04-08",9.6,9.8,9.4,9.6),mk("2026-04-09",10.2,12,10,11.8)]);
assert.ok(abandonedBottom.patterns.some(p=>p.type==="abandoned_baby_bottom_candidate"));
const insideUp=api.analyze([mk("2026-04-10",12,12.5,7.5,8),mk("2026-04-11",9,10.5,8.8,10),mk("2026-04-12",10.1,13,10,12.8)]);
assert.ok(insideUp.patterns.some(p=>p.type==="three_inside_up_candidate"));
const outsideUp=api.analyze([mk("2026-04-13",12,12.5,7.5,8),mk("2026-04-14",7.4,12.7,7.2,12.6),mk("2026-04-15",12.7,13.8,12.5,13.5)]);
assert.ok(outsideUp.patterns.some(p=>p.type==="three_outside_up_candidate"));
const sandwich=api.analyze([mk("2026-04-16",12,12.5,9.8,10),mk("2026-04-17",10,13.2,9.8,13),mk("2026-04-18",12,12.2,9.8,10)]);
assert.ok(sandwich.patterns.some(p=>p.type==="stick_sandwich_candidate"));
console.log("Candlestick pattern tests passed.");
