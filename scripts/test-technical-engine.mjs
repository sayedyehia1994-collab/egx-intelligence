import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source=await readFile(new URL("../assets/technical-engine.js",import.meta.url),"utf8");
const context={globalThis:{},window:{}};
vm.runInNewContext(source,context);
const engine=context.window.EGXTechnicalEngine||context.globalThis.EGXTechnicalEngine;
assert.ok(engine,"technical engine must export its API");

const bars=Array.from({length:40},(_,i)=>{
 const close=100+i;
 return {date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),open:close,high:close+1,low:close-1,close,volume:1000+i};
});
const result=engine.calculate(bars,{smaPeriods:[3],rsiPeriod:3,atrPeriod:3,adxPeriod:3,cciPeriod:3,relativeVolumePeriod:3});
assert.equal(result.rows.length,40);
assert.equal(result.rows[1].sma["3"],null);
assert.equal(result.rows[2].sma["3"],101);
assert.equal(result.rows[3].sma["3"],102);
assert.equal(result.rows[3].rsi,100);
assert.equal(result.rows[3].atr,2);
assert.equal(result.rows[5].plusDI,50);
assert.equal(result.rows[5].minusDI,0);
assert.equal(result.rows[5].adx,100);
assert.ok(Math.abs(result.rows[2].cci-100)<1e-10);
assert.ok(Math.abs(result.rows[3].cci-100)<1e-10);
assert.ok(Math.abs(result.rows[3].relativeVolume-(1003/1001))<1e-12);
assert.ok(Math.abs(result.rows[4].relativeVolume-(1004/1002))<1e-12);

const flat=bars.map(b=>({...b,open:10,high:11,low:9,close:10,volume:100}));
const flatResult=engine.calculate(flat,{smaPeriods:[2],rsiPeriod:3,atrPeriod:3,adxPeriod:3,cciPeriod:3,relativeVolumePeriod:3});
assert.equal(flatResult.rows[3].rsi,50);
assert.equal(flatResult.rows[3].atr,2);
assert.equal(flatResult.rows[5].adx,0);
assert.equal(flatResult.rows[3].cci,null);
const flatDecimal=bars.map(b=>({...b,open:10.1,high:10.1,low:10.1,close:10.1,volume:100}));
assert.equal(engine.cci(flatDecimal,20)[19],null);
const malformedOpen=[{...bars[0],open:"bad"}];
assert.ok(engine.validateBars(malformedOpen).errors.some(e=>e.code==="invalid_open"));
assert.equal(flatResult.rows[3].relativeVolume,1);

const short=engine.calculate(bars.slice(0,2),{smaPeriods:[3],rsiPeriod:3,atrPeriod:3,adxPeriod:3});
assert.deepEqual(JSON.parse(JSON.stringify(short.rows.map(r=>r.sma["3"]))),[null,null]);
assert.deepEqual(JSON.parse(JSON.stringify(short.rows.map(r=>r.rsi))),[null,null]);
assert.deepEqual(JSON.parse(JSON.stringify(short.rows.map(r=>r.atr))),[null,null]);
assert.deepEqual(JSON.parse(JSON.stringify(short.rows.map(r=>r.adx))),[null,null]);
assert.deepEqual(JSON.parse(JSON.stringify(short.rows.map(r=>r.cci))),[null,null]);
assert.deepEqual(JSON.parse(JSON.stringify(short.rows.map(r=>r.relativeVolume))),[null,null]);

const duplicate=[bars[0],{...bars[1],date:bars[0].date}];
assert.equal(engine.validateBars(duplicate).valid,false);
assert.ok(engine.validateBars(duplicate).errors.some(e=>e.code==="duplicate_date"));
const descending=[bars[1],bars[0]];
assert.ok(engine.validateBars(descending).errors.some(e=>e.code==="non_ascending_date"));
const invalid=[{...bars[0],high:bars[0].close-1}];
assert.ok(engine.validateBars(invalid).errors.some(e=>e.code==="inconsistent_ohlc"));
const badVolume=[{...bars[0],volume:-1}];
assert.ok(engine.validateBars(badVolume).errors.some(e=>e.code==="invalid_volume"));
const fractionalVolume=[{...bars[0],volume:1.5}];
assert.ok(engine.validateBars(fractionalVolume).errors.some(e=>e.code==="invalid_volume"));
const unsafeVolume=[{...bars[0],volume:Number.MAX_SAFE_INTEGER+1}];
assert.ok(engine.validateBars(unsafeVolume).errors.some(e=>e.code==="invalid_volume"));
const impossibleDate=[{...bars[0],date:"2026-02-30"}];
assert.ok(engine.validateBars(impossibleDate).errors.some(e=>e.code==="invalid_date"));

const zeroVolume=bars.slice(0,5).map(b=>({...b,volume:0}));
assert.equal(engine.relativeVolume(zeroVolume,3)[3],null);
assert.throws(()=>engine.calculate(bars,{smaPeriods:[0]}),/smaPeriods/);
const cciOnly=engine.cci(bars,3);
const rvOnly=engine.relativeVolume(bars,3);
assert.ok(Math.abs(cciOnly[2]-100)<1e-10);
assert.ok(Math.abs(rvOnly[3]-(1003/1001))<1e-12);

const gap=[bars[0],{...bars[1],date:"2026-01-20"}];
assert.equal(engine.validateBars(gap).valid,true);
assert.ok(engine.validateBars(gap).warnings.some(w=>w.code==="calendar_gap"));

const full=engine.calculate(bars,{smaPeriods:[3,5],rsiPeriod:3,atrPeriod:3,adxPeriod:3});
for(let cutoff=5;cutoff<bars.length;cutoff+=5){
 const prefix=engine.calculate(bars.slice(0,cutoff),{smaPeriods:[3,5],rsiPeriod:3,atrPeriod:3,adxPeriod:3});
 assert.deepEqual(JSON.parse(JSON.stringify(prefix.rows)),JSON.parse(JSON.stringify(full.rows.slice(0,cutoff))),"prefix invariance failed at "+cutoff);
}
console.log("Technical engine tests passed.");
