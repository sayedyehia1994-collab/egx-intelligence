import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const context={globalThis:{},window:{}};
for(const path of ["../assets/technical-engine.js","../assets/technical-trend-volatility.js"])vm.runInNewContext(await readFile(new URL(path,import.meta.url),"utf8"),context);
const engine=context.window.EGXTechnicalEngine,api=context.window.EGXTrendVolatility;
assert.ok(engine&&api);
const bars=Array.from({length:90},(_,i)=>{
 const close=20+i*.12+Math.sin(i/3)*.7,open=close+Math.sin(i)*.15;
 return {date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),open,high:Math.max(open,close)+.35+(i%4)*.03,low:Math.min(open,close)-.3-(i%3)*.02,close,volume:1000+i*7};
});
for(const [name,period] of [["dema",20],["tema",20],["hma",20]]) {
 const values=api[name](bars.map(x=>x.close),period);
 assert.equal(values.length,bars.length);
 assert.ok(values.slice(-5).every(Number.isFinite));
}
const st=api.supertrend(bars,10,3),psar=api.parabolicSar(bars),kc=api.keltner(bars),ch=api.chandelier(bars),pv=api.parkinsonVolatility(bars,20);
assert.equal(st.length,bars.length);assert.equal(psar.length,bars.length);assert.equal(kc.length,bars.length);assert.equal(ch.length,bars.length);assert.equal(pv.length,bars.length);
assert.ok(st.slice(9).every(x=>x&&["up","down"].includes(x.direction)&&Number.isFinite(x.value)));
assert.ok(psar.slice(1).every(x=>x&&Number.isFinite(x.value)));
assert.ok(kc.slice(19).every(x=>x&&x.upper>x.middle&&x.middle>x.lower));
assert.ok(ch.slice(21).every(x=>x&&Number.isFinite(x.long)&&Number.isFinite(x.short)));
assert.ok(pv.slice(19).every(Number.isFinite));
const report=api.calculate(bars);
assert.equal(report.status,"descriptive_trend_volatility_metrics_only");
assert.equal(report.rows.at(-1).date,bars.at(-1).date);
assert.ok(report.rows.at(-1).atrPercent>0);
assert.ok(report.limitations.some(x=>x.includes("No BUY, SELL")));
const prefix=api.calculate(bars.slice(0,70));
assert.deepEqual(JSON.parse(JSON.stringify(prefix.rows)),JSON.parse(JSON.stringify(api.calculate(bars).rows.slice(0,70))));
assert.throws(()=>api.hma([1,2,3],1),/period/);
assert.throws(()=>api.supertrend(bars,10,0),/multiplier/);
assert.throws(()=>api.calculate([{...bars[0],high:1}]),/Invalid OHLCV/);
console.log("Trend and volatility indicator tests passed.");
