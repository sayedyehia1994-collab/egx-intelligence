import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const context={globalThis:{},window:{}};
for(const path of ["../assets/technical-engine.js","../assets/technical-zones.js","../assets/technical-patterns.js"])vm.runInNewContext(await readFile(new URL(path,import.meta.url),"utf8"),context);
const {EGXTechnicalEngine:engine,EGXTechnicalPatterns:patterns}=context.window;
assert.ok(engine&&patterns);
const values=[10,12,15,12,10,8,10,13,10,8,10,14,10,8,10,12,10,8,10,11,10,12,14,11,9,7,9,12,9,7,9,13,9,7,9,11,9,6,8,10,8];
const bars=values.map((close,i)=>({date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),open:close,high:close+.4,low:close-.4,close,volume:1000}));
const calc=engine.calculate(bars);
const baseline=patterns.analyze(bars,calc,{leftBars:1,rightBars:1,minPivotSeparation:2,patternTolerancePct:5,minPriceChangePct:.1,minRsiChange:.1});
assert.equal(baseline.status,"descriptive_pattern_observations_only");
assert.ok(["higher_highs_higher_lows","lower_highs_lower_lows","expanding_range","contracting_range","mixed_structure","insufficient_pivots"].includes(baseline.marketStructure));
assert.ok(baseline.divergences.every(d=>d.confirmedDate<=baseline.asOf));
assert.ok(baseline.patterns.every(p=>p.confirmedDate<=baseline.asOf));
assert.ok(baseline.limitations.some(x=>x.includes("No BUY, SELL")));
const future=[...bars,{date:"2026-02-12",open:20,high:21,low:19,close:20,volume:1000}];
const futureCalc=engine.calculate(future);
const extended=patterns.analyze(future,futureCalc,{leftBars:1,rightBars:1,minPivotSeparation:2,patternTolerancePct:5,minPriceChangePct:.1,minRsiChange:.1});
const confirmedBefore=extended.divergences.filter(d=>d.confirmedDate<=bars.at(-1).date);
assert.deepEqual(JSON.parse(JSON.stringify(baseline.divergences)),JSON.parse(JSON.stringify(confirmedBefore)));
assert.equal(patterns.analyze(bars,{rows:calc.rows.slice(1)}).reason,"indicator_row_count_mismatch");
assert.equal(patterns.analyze(bars,{rows:calc.rows.map((r,i)=>i===0?{...r,date:"1900-01-01"}:r)}).reason,"indicator_date_alignment_mismatch");
assert.throws(()=>patterns.analyze(bars,calc,{minPivotSeparation:0}),/invalid/);
const malformed=[...bars.slice(0,-1),{...bars.at(-1),high:1}];
assert.equal(patterns.analyze(malformed,calc).status,"blocked");

const divergenceCase=(closes,kind)=>{
 const sample=closes.map((close,i)=>({date:new Date(Date.UTC(2026,2,1+i)).toISOString().slice(0,10),open:close,high:close+.4,low:close-.4,close,volume:1000}));
 const base=engine.calculate(sample),pivots=context.window.EGXTechnicalZones.analyze(sample,{leftBars:1,rightBars:1}).pivots.filter(p=>p.kind===kind);
 assert.ok(pivots.length>=2);
 const [first,second]=pivots.slice(-2);
 const rows=base.rows.map(r=>({...r}));
 if(kind==="low"){assert.ok(second.price<first.price);rows[first.index].rsi=30;rows[second.index].rsi=50;}
 else{assert.ok(second.price>first.price);rows[first.index].rsi=70;rows[second.index].rsi=50;}
 const observed=patterns.analyze(sample,{rows},{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1});
 return observed;
};
const bullish=divergenceCase([10,8,6,8,12,9,7,9,13,10,8,10,14,9,6,9],"low");
assert.ok(bullish.divergences.some(d=>d.type==="potential_bullish_rsi_divergence"));
const bearish=divergenceCase([10,8,6,8,12,9,7,9,13,10,8,10,14,11],"high");
assert.ok(bearish.divergences.some(d=>d.type==="potential_bearish_rsi_divergence"));
\nconsole.log("Technical pattern and divergence tests passed.");
