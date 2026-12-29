import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const ctx={globalThis:{},window:{}};
for(const f of ["technical-engine.js","technical-advanced.js"])vm.runInNewContext(await readFile(new URL("../assets/"+f,import.meta.url),"utf8"),ctx);
const base=ctx.window.EGXTechnicalEngine,adv=ctx.window.EGXAdvancedTechnical;
const bars=Array.from({length:100},(_,i)=>{const c=100+i*0.4+Math.sin(i/3)*2;return {date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),open:c-0.2,high:c+1,low:c-1,close:c,volume:1000+i*7};});
const out=adv.calculate(bars);
assert.equal(out.rows.length,bars.length);
assert.equal(out.rows[18].bollinger.middle,null);
assert.notEqual(out.rows[19].bollinger.middle,null);
assert.equal(out.rows[24].macd.line,null);
assert.notEqual(out.rows[33].macd.signal,null);
assert.notEqual(out.rows[13].stochastic.k,null);
assert.notEqual(out.rows[13].williamsR14,null);
assert.notEqual(out.rows[12].roc12,null);
assert.notEqual(out.rows[14].mfi14,null);
assert.equal(out.rows[0].obv,0);
assert.ok(Number.isFinite(out.rows.at(-1).cmf20));
assert.ok(Number.isFinite(out.rows.at(-1).donchian20.upper));
assert.ok(Number.isFinite(out.rows.at(-1).ichimoku.tenkan));
for(let cut=60;cut<bars.length;cut+=10){const prefix=adv.calculate(bars.slice(0,cut));assert.deepEqual(JSON.parse(JSON.stringify(prefix.rows)),JSON.parse(JSON.stringify(out.rows.slice(0,cut))),"advanced prefix invariance failed");}
const bad=bars.map(b=>({...b}));bad[10].high=bad[10].close-2;assert.throws(()=>adv.calculate(bad),/Invalid OHLCV/);
assert.throws(()=>adv.ema([1,2,3],0),/period/);
assert.equal(base.validateBars(bars).valid,true);
assert.deepEqual(JSON.parse(JSON.stringify(adv.ema([1,2,3],2))),[null,1.5,2.5]);
assert.ok(Math.abs(adv.wma([1,2,3],3)[2]-(14/6))<1e-12);
const flatMacd=adv.macd([7,7,7,7,7,7,7,7,7,7],2,3,2);
assert.equal(flatMacd.line[2],0);
assert.ok(Math.abs(flatMacd.histogram[4])<1e-12);
const flatBands=adv.bollinger([5,5,5,5],3,2);
assert.equal(flatBands.width[2],0);
assert.equal(flatBands.percentB[2],null);
const flowBars=[
 {date:"2026-01-01",open:9,high:10,low:8,close:10,volume:100},
 {date:"2026-01-02",open:10,high:11,low:9,close:11,volume:100},
 {date:"2026-01-03",open:11,high:12,low:10,close:12,volume:100},
 {date:"2026-01-04",open:12,high:13,low:11,close:13,volume:100}
];
assert.equal(adv.stochastic(flowBars,2,2).k[1],100);
assert.equal(adv.williamsR(flowBars,2)[1],0);
assert.ok(Math.abs(adv.roc([10,11,12],2)[2]-20)<1e-10);
assert.equal(adv.moneyFlowIndex(flowBars,2)[2],100);
const missingVolume=flowBars.map((b,i)=>i===2?{...b,volume:null}:b);
assert.equal(adv.moneyFlowIndex(missingVolume,2)[2],null);
assert.deepEqual(JSON.parse(JSON.stringify(adv.obv(flowBars))),[0,100,200,300]);
assert.deepEqual(JSON.parse(JSON.stringify(adv.adl(flowBars))),[100,200,300,400]);
assert.equal(adv.cmf(flowBars,2)[1],1);
assert.equal(adv.donchian(flowBars,2).upper[1],11);
assert.equal(adv.ichimoku(flowBars,2,3,4).tenkan[1],9.5);

const priorVolumeMissing=flowBars.map((b,i)=>i===0?{...b,volume:null}:b);
assert.equal(adv.moneyFlowIndex(priorVolumeMissing,2)[2],100,"MFI must not require volume before its calculation window");
assert.deepEqual(JSON.parse(JSON.stringify(adv.obv(missingVolume))),[0,100,null,null],"OBV must remain unknown after a missing cumulative volume contribution");
assert.deepEqual(JSON.parse(JSON.stringify(adv.adl(missingVolume))),[100,200,null,null],"ADL must remain unknown after a missing cumulative volume contribution");
console.log("Advanced technical studies tests passed.");
