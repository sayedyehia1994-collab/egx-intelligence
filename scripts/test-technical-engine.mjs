import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source=await readFile(new URL("../assets/technical-engine.js",import.meta.url),"utf8");
const zonesSource=await readFile(new URL("../assets/technical-zones.js",import.meta.url),"utf8");
const context={globalThis:{},window:{}};
vm.runInNewContext(source,context);
vm.runInNewContext(zonesSource,context);
const engine=context.window.EGXTechnicalEngine||context.globalThis.EGXTechnicalEngine;
assert.ok(engine,"technical engine must export its API");
assert.deepEqual(JSON.parse(JSON.stringify(engine.ema([1,2,3,4,5],3))),[null,null,2,3,4],"EMA must seed with the first-period SMA then apply exponential smoothing");
const tinyMacd=engine.macd([1,2,3,4,5,6],2,3,2);
assert.deepEqual(JSON.parse(JSON.stringify(tinyMacd.line)),[null,null,0.5,0.5,0.5,0.5]);
assert.deepEqual(JSON.parse(JSON.stringify(tinyMacd.signal)),[null,null,null,0.5,0.5,0.5]);
assert.deepEqual(JSON.parse(JSON.stringify(tinyMacd.histogram)),[null,null,null,0,0,0]);
assert.throws(()=>engine.ema([1,2,3],0),/EMA period/);
assert.throws(()=>engine.macd([1,2,3],3,2,1),/fastPeriod < slowPeriod/);
assert.throws(()=>engine.macd([1,2,3],1,2,0),/signal period/);
assert.deepEqual(JSON.parse(JSON.stringify(engine.cmf([{high:10,low:0,close:10,volume:100},{high:10,low:0,close:0,volume:100}],2))),[null,0]);
assert.deepEqual(JSON.parse(JSON.stringify(engine.mfi([{high:10,low:8,close:9,volume:10},{high:12,low:10,close:11,volume:10},{high:14,low:12,close:13,volume:10}],2))),[null,null,100]);
assert.deepEqual(JSON.parse(JSON.stringify(engine.obv([{close:10,volume:100},{close:11,volume:50},{close:10,volume:25},{close:10,volume:10}]))),[0,50,25,25]);
assert.deepEqual(JSON.parse(JSON.stringify(engine.obvChange([{close:10,volume:100},{close:11,volume:50},{close:10,volume:25}],2))),[null,null,25]);
assert.deepEqual(JSON.parse(JSON.stringify(engine.obv([{close:10,volume:100},{close:11,volume:null},{close:12,volume:100}]))),[0,null,null]);
assert.deepEqual(JSON.parse(JSON.stringify(engine.cmf([{high:10,low:8,close:9,volume:10},{high:10,low:8,close:9,volume:null}],1))),[0,null]);
assert.deepEqual(JSON.parse(JSON.stringify(engine.mfi([{high:10,low:8,close:9,volume:10},{high:12,low:10,close:11,volume:null}],1))),[null,null]);
assert.equal(engine.mfi([{high:10,low:8,close:9,volume:0},{high:12,low:10,close:11,volume:0}],1)[1],null,"zero total volume must remain unavailable, not neutral");
assert.throws(()=>engine.cmf([],0),/CMF period/);assert.throws(()=>engine.mfi([],0),/MFI period/);assert.throws(()=>engine.obvChange([],0),/OBV change period/);
assert.throws(()=>engine.confirmedSwings([],0,1),/swing leftBars/);assert.throws(()=>engine.confirmedSwings([],1,0),/swing rightBars/);


const bars=Array.from({length:40},(_,i)=>{
 const close=100+i;
 return {date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),open:close,high:close+1,low:close-1,close,volume:1000+i};
});
const result=engine.calculate(bars,{smaPeriods:[3],emaPeriods:[3],macdFastPeriod:2,macdSlowPeriod:3,macdSignalPeriod:2,rsiPeriod:3,atrPeriod:3,adxPeriod:3,cciPeriod:3,relativeVolumePeriod:3,cmfPeriod:3,mfiPeriod:3,obvChangePeriod:3});
assert.equal(result.rows.length,40);
assert.equal(result.rows[1].sma["3"],null);
assert.equal(result.rows[2].sma["3"],101);
assert.equal(result.rows[3].sma["3"],102);
assert.equal(result.rows[2].ema["3"],101);
assert.equal(result.rows[3].ema["3"],102);
assert.equal(result.rows[2].macdLine,0.5);
assert.equal(result.rows[3].macdSignal,0.5);
assert.equal(result.rows[3].macdHistogram,0);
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
const flatResult=engine.calculate(flat,{smaPeriods:[2],emaPeriods:[2],macdFastPeriod:2,macdSlowPeriod:3,macdSignalPeriod:2,rsiPeriod:3,atrPeriod:3,adxPeriod:3,cciPeriod:3,relativeVolumePeriod:3});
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
const impossibleDate=[{...bars[0],date:"2026-02-30"}];
assert.ok(engine.validateBars(impossibleDate).errors.some(e=>e.code==="invalid_date"));
const yearZeroDate=[{...bars[0],date:"0000-01-01"}];
assert.ok(engine.validateBars(yearZeroDate).errors.some(e=>e.code==="invalid_date"),"year zero must be rejected consistently with the other date validators");
const yearOneDate=[{...bars[0],date:"0001-01-01"}];
assert.equal(engine.validateBars(yearOneDate).valid,true,"Gregorian year 0001 must remain valid");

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

const full=engine.calculate(bars,{smaPeriods:[3,5],emaPeriods:[3,5],macdFastPeriod:2,macdSlowPeriod:3,macdSignalPeriod:2,rsiPeriod:3,atrPeriod:3,adxPeriod:3});
for(let cutoff=5;cutoff<bars.length;cutoff+=5){
 const prefix=engine.calculate(bars.slice(0,cutoff),{smaPeriods:[3,5],emaPeriods:[3,5],macdFastPeriod:2,macdSlowPeriod:3,macdSignalPeriod:2,rsiPeriod:3,atrPeriod:3,adxPeriod:3});
 assert.deepEqual(JSON.parse(JSON.stringify(prefix.rows)),JSON.parse(JSON.stringify(full.rows.slice(0,cutoff))),"prefix invariance failed at "+cutoff);
}

const downtrend=bars.map((b,i)=>{const close=200-i;return {...b,open:close,high:close+1,low:close-1,close,volume:100};});
const down=engine.calculate(downtrend,{smaPeriods:[3],emaPeriods:[3],macdFastPeriod:2,macdSlowPeriod:3,macdSignalPeriod:2,rsiPeriod:3,atrPeriod:3,adxPeriod:3,cciPeriod:3,relativeVolumePeriod:3});
assert.equal(down.rows[3].rsi,0,"persistent losses must produce RSI 0");
assert.equal(down.rows[5].plusDI,0,"downtrend must not produce positive directional movement");
assert.equal(down.rows[5].minusDI,50,"downtrend minusDI must use Wilder-smoothed true range");
assert.equal(down.rows[5].adx,100,"persistent one-way downside movement must produce ADX 100");
assert.ok(Math.abs(down.rows[3].cci+100)<1e-10,"linear downtrend CCI must be -100");

const volumeSpike=bars.slice(0,5).map((b,i)=>({...b,volume:i===4?250:100}));
assert.equal(engine.relativeVolume(volumeSpike,3)[3],1,"relative volume must use only the three preceding completed bars");
assert.equal(engine.relativeVolume(volumeSpike,3)[4],2.5,"current volume spike must be divided by the prior-bar mean");
const missingVolume=bars.slice(0,5).map((b,i)=>({...b,volume:i===2?null:100}));
assert.equal(engine.relativeVolume(missingVolume,3)[3],null,"missing prior volume must not be silently treated as zero");

const gapBars=[
 {date:"2026-01-01",open:10,high:11,low:9,close:10,volume:100},
 {date:"2026-01-02",open:12,high:13,low:12,close:12,volume:100}
];
assert.equal(engine.atr(gapBars,2)[1],2.5,"ATR must include the previous-close gap in true range");

const prefixLength=12;
const changedFuture=bars.map((b,i)=>i<prefixLength?{...b}:{...b,open:b.open*3,high:b.high*3,low:b.low*3,close:b.close*3,volume:b.volume*10});
const changedResult=engine.calculate(changedFuture,{smaPeriods:[3,5],emaPeriods:[3,5],macdFastPeriod:2,macdSlowPeriod:3,macdSignalPeriod:2,rsiPeriod:3,atrPeriod:3,adxPeriod:3,cciPeriod:3,relativeVolumePeriod:3});
const noLookaheadBaseline=engine.calculate(bars,{smaPeriods:[3,5],emaPeriods:[3,5],macdFastPeriod:2,macdSlowPeriod:3,macdSignalPeriod:2,rsiPeriod:3,atrPeriod:3,adxPeriod:3,cciPeriod:3,relativeVolumePeriod:3});
assert.deepEqual(
 JSON.parse(JSON.stringify(changedResult.rows.slice(0,prefixLength))),
 JSON.parse(JSON.stringify(noLookaheadBaseline.rows.slice(0,prefixLength))),
 "future observations must not alter any previously computed indicator"
);

assert.throws(()=>engine.rsi([1,2,3],1),/RSI period/);
assert.throws(()=>engine.calculate(bars,{emaPeriods:[0]}),/emaPeriods/);
assert.throws(()=>engine.atr(bars,0),/ATR period/);
assert.throws(()=>engine.adx(bars,1),/ADX period/);
assert.throws(()=>engine.cci(bars,1),/CCI period/);
assert.throws(()=>engine.relativeVolume(bars,0),/relative-volume period/);
assert.throws(()=>engine.calculate(bars,{cmfPeriod:0}),/cmfPeriod/);assert.throws(()=>engine.calculate(bars,{mfiPeriod:0}),/mfiPeriod/);assert.throws(()=>engine.calculate(bars,{obvChangePeriod:0}),/obvChangePeriod/);


const swingBars=[
 {date:"2026-01-01",high:2,low:1,close:1.5,volume:10},
 {date:"2026-01-02",high:3,low:2,close:2.5,volume:10},
 {date:"2026-01-03",high:5,low:3,close:4,volume:10},
 {date:"2026-01-04",high:3,low:2,close:2.5,volume:10},
 {date:"2026-01-05",high:2,low:0.5,close:1,volume:10},
 {date:"2026-01-06",high:3,low:2,close:2.5,volume:10},
 {date:"2026-01-07",high:6,low:4,close:5,volume:10},
 {date:"2026-01-08",high:3,low:2,close:2.5,volume:10},
 {date:"2026-01-09",high:2,low:0.75,close:1.5,volume:10},
 {date:"2026-01-10",high:3,low:2,close:2.5,volume:10},
 {date:"2026-01-11",high:4,low:1,close:2,volume:10}
];
const swings=engine.confirmedSwings(swingBars,1,1);
assert.equal(swings[2].confirmedHigh,null,"pivot must not be visible on its own date");
assert.equal(swings[3].confirmedHigh.pivotDate,"2026-01-03");
assert.equal(swings[3].confirmedHigh.confirmationDate,"2026-01-04");
assert.equal(swings[9].structure,"higher_high_higher_low");
const swingCalc=engine.calculate(swingBars,{smaPeriods:[2],emaPeriods:[2],macdFastPeriod:1,macdSlowPeriod:2,macdSignalPeriod:1,rsiPeriod:2,atrPeriod:2,adxPeriod:2,cciPeriod:2,relativeVolumePeriod:2,cmfPeriod:2,mfiPeriod:2,obvChangePeriod:2,swingLeftBars:1,swingRightBars:1});
assert.equal(swingCalc.rows[2].confirmedSwingHigh,null);
assert.equal(swingCalc.rows[3].confirmedSwingHigh.pivotDate,"2026-01-03");
assert.equal(swingCalc.rows[9].swingStructure,"higher_high_higher_low");
const tied=[{date:"2026-02-01",high:2,low:1,close:1.5},{date:"2026-02-02",high:5,low:2,close:3},{date:"2026-02-03",high:5,low:1.5,close:3},{date:"2026-02-04",high:2,low:1,close:1.5}];
assert.equal(engine.confirmedSwings(tied,1,1)[2].confirmedHigh,null,"equal adjacent highs are not a unique pivot");
const tiedHighZones=context.window.EGXTechnicalZones.analyze(tied,{leftBars:1,rightBars:1});
assert.equal(tiedHighZones.pivots.filter(p=>p.kind==="high").length,0,"zone clustering must reject the same tied high plateau as the engine");
const tiedLow=[{date:"2026-02-11",high:5,low:4,close:4.5},{date:"2026-02-12",high:6,low:1,close:3},{date:"2026-02-13",high:5,low:1,close:3},{date:"2026-02-14",high:6,low:4,close:5}];
assert.equal(engine.confirmedSwings(tiedLow,1,1)[2].confirmedLow,null,"equal adjacent lows are not a unique pivot");
assert.equal(context.window.EGXTechnicalZones.analyze(tiedLow,{leftBars:1,rightBars:1}).pivots.filter(p=>p.kind==="low").length,0,"zone clustering must reject the same tied low plateau as the engine");
const zoneParity=context.window.EGXTechnicalZones.analyze(swingBars,{leftBars:1,rightBars:1});
const engineParity=engine.confirmedSwings(swingBars,1,1).flatMap(row=>[row.confirmedHigh,row.confirmedLow].filter(Boolean).map(p=>({kind:p.type,index:p.pivotIndex,pivotDate:p.pivotDate,confirmedDate:p.confirmationDate})));
assert.deepEqual(JSON.parse(JSON.stringify(zoneParity.pivots.map(p=>({kind:p.kind,index:p.index,pivotDate:p.pivotDate,confirmedDate:p.confirmedDate})))),JSON.parse(JSON.stringify(engineParity)),"zones and technical engine must emit identical confirmed pivots");

const breakoutBars=[
 {date:"2026-03-01",open:8,high:9,low:7,close:8,volume:100},
 {date:"2026-03-02",open:9,high:10,low:8,close:9,volume:100},
 {date:"2026-03-03",open:8,high:9,low:7,close:8,volume:100},
 {date:"2026-03-04",open:10,high:12,low:9,close:11,volume:150},
 {date:"2026-03-05",open:10.5,high:11,low:9.9,close:10.5,volume:120},
 {date:"2026-03-06",open:11,high:13,low:10.5,close:12.5,volume:130},
 {date:"2026-03-07",open:12,high:12.5,low:10,close:10,volume:140}
];
const swingFixture=Array(breakoutBars.length).fill(null);swingFixture[2]={latestHigh:{price:10,confirmationDate:"2026-03-03"}};
const breakoutEvents=engine.confirmedBreakouts(breakoutBars,Array(7).fill(1),swingFixture,{relativeVolumeValues:Array(7).fill(1.8)});
assert.equal(breakoutEvents[3].upwardBreakout.level,10,"breakout uses resistance confirmed before the current bar");assert.equal(breakoutEvents[3].upwardBreakout.relativeVolume,1.8,"breakout retains contemporaneous relative-volume context");
assert.equal(breakoutEvents[4].upwardRetest.level,10,"retest requires touch and close back above resistance");assert.equal(breakoutEvents[4].upwardRetest.relativeVolume,1.8);
const deepUndercutBars=[...breakoutBars.slice(0,4),{date:"2026-03-05",open:10.5,high:11,low:9.5,close:10.5,volume:120}];
const deepUndercut=engine.confirmedBreakouts(deepUndercutBars,Array(5).fill(1),swingFixture.slice(0,5));
assert.equal(deepUndercut[4].upwardRetest,null,"a deep undercut beyond the symmetric ATR tolerance must not count as a successful retest");
assert.equal(deepUndercut[4].phase,"awaiting_retest");
assert.equal(breakoutEvents[5].upwardContinuation.level,10,"continuation requires close above breakout-bar high after retest");assert.equal(breakoutEvents[5].upwardContinuation.relativeVolume,1.8);
const failedBars=[...breakoutBars.slice(0,5),{date:"2026-03-06",open:10.5,high:11,low:9.5,close:9.8,volume:130}];
const failedEvents=engine.confirmedBreakouts(failedBars,Array(6).fill(1),swingFixture.slice(0,6));
assert.equal(failedEvents[5].failedUpwardBreakout.level,10,"close back at/below resistance after retest marks failure");
assert.equal(engine.confirmedBreakouts(breakoutBars.slice(0,3),Array(3).fill(1),swingFixture.slice(0,3))[2].upwardBreakout,null,"no event before a post-confirmation crossing");
assert.throws(()=>engine.confirmedBreakouts(breakoutBars,[],swingFixture),/align/);
assert.throws(()=>engine.confirmedBreakouts(breakoutBars,Array(7).fill(1),swingFixture,{maxRetestBars:0}),/maxRetestBars/);
const breakoutFull=engine.confirmedBreakouts(breakoutBars,Array(7).fill(1),swingFixture);
for(let cut=1;cut<breakoutBars.length;cut++)assert.deepEqual(JSON.parse(JSON.stringify(engine.confirmedBreakouts(breakoutBars.slice(0,cut),Array(cut).fill(1),swingFixture.slice(0,cut)))),JSON.parse(JSON.stringify(breakoutFull.slice(0,cut))),"breakout lifecycle must be prefix invariant");
console.log("Technical engine tests passed.");
