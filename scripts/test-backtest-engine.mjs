import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
globalThis.window=globalThis;
await import(pathToFileURL(resolve("assets/backtest-engine.js")).href);
const bars=[
 {open:100,high:101,low:99,close:100},
 {open:100,high:103,low:99,close:102},
 {open:102,high:103,low:97,close:98},
 {open:98,high:99,low:96,close:97},
 {open:97,high:101,low:96,close:100}
];
const r=globalThis.EGXBacktestEngine.evaluate({bars,signals:[{ticker:"AAA",index:0},{ticker:"BBB",index:1}],horizon:2,targetPct:2,stopPct:2});
assert.equal(r.sampleSize,2);
assert.equal(r.results[0].outcome,"target");
assert.equal(r.results[0].priceReturnPct,2);
assert.equal(r.results[1].outcome,"stop");
assert.equal(r.results[1].stopFirst,true);
assert.equal(r.positiveReturnRatePct,50);
assert.equal(r.stopFirstRatePct,50);
assert.equal(r.returnBasis,"gross_price_only_no_fees_no_slippage");
assert.throws(()=>globalThis.EGXBacktestEngine.evaluate({bars,signals:[],horizon:0}),/Invalid/);

// Same OHLC bar touches target and stop: conservative stop-first.
const ambiguous=[{open:100,high:101,low:99,close:100},{open:100,high:104,low:96,close:101}];
const a=globalThis.EGXBacktestEngine.evaluate({bars:ambiguous,signals:[{ticker:"AMB",index:0}],horizon:1,targetPct:2,stopPct:2});
assert.equal(a.results[0].outcome,"stop");
assert.equal(a.results[0].exitPrice,98);
assert.equal(a.results[0].stopFirst,true);

// Overnight gaps use the actual next-session open, not the threshold.
const gapStop=globalThis.EGXBacktestEngine.evaluate({bars:[bars[0],{open:100,high:101,low:99,close:100},{open:95,high:97,low:94,close:96}],signals:[{ticker:"GAP",index:0}],horizon:2,targetPct:2,stopPct:2});
assert.equal(gapStop.results[0].exitPrice,95);
const gapTarget=globalThis.EGXBacktestEngine.evaluate({bars:[bars[0],{open:100,high:101,low:99,close:100},{open:105,high:107,low:104,close:106}],signals:[{ticker:"GAP",index:0}],horizon:2,targetPct:2,stopPct:2});
assert.equal(gapTarget.results[0].exitPrice,105);

// Reject malformed OHLC bars, missing indices, and duplicate same-ticker/same-session signals.
const malformed=[bars[0],{open:100,high:99,low:98,close:100}];
const guarded=globalThis.EGXBacktestEngine.evaluate({bars:malformed,signals:[{ticker:"BAD",index:0},{ticker:"X",index:null},{ticker:"DUP",index:0},{ticker:"DUP",index:0}],horizon:1});
assert.equal(guarded.sampleSize,0);
assert.equal(guarded.duplicateSignalPolicy,"same_ticker_same_session_counted_once");
const duplicateCheck=globalThis.EGXBacktestEngine.evaluate({bars:[bars[0],bars[1]],signals:[{ticker:"DUP",index:0},{ticker:"DUP",index:0}],horizon:1,targetPct:2,stopPct:2});
assert.equal(duplicateCheck.sampleSize,1);
assert.equal(duplicateCheck.results.length,1);

// A previous-close proxy can sit outside today's range. It must never be treated as an auction open.
const closeBars=[
 {open:100,high:101,low:99,close:100},
 {open:90,high:101,low:99,close:100,openBasis:"previous_close"},
 {open:90,high:103,low:99,close:102,openBasis:"previous_close"}
];
const closeMode=globalThis.EGXBacktestEngine.evaluate({bars:closeBars,signals:[{ticker:"CLOSE",index:0}],horizon:1,targetPct:2,stopPct:2,entryMode:"next_close"});
assert.equal(closeMode.sampleSize,1);
assert.equal(closeMode.results[0].entryPrice,100);
assert.equal(closeMode.results[0].exitPrice,102);
assert.equal(closeMode.results[0].priceReturnPct,2);
assert.equal(closeMode.executionNote.includes("opening-price gap execution is unavailable"),true);

// Optional single-position policy suppresses overlapping signals for the same ticker.
const sequential=globalThis.EGXBacktestEngine.evaluate({bars:[bars[0],bars[0],bars[1],bars[4],bars[4]],signals:[{ticker:"ONE",index:0},{ticker:"ONE",index:1}],horizon:1,targetPct:2,stopPct:2,onePositionPerTicker:true});
assert.equal(sequential.sampleSize,1);
console.log("Backtest engine PASS: next-open and next-close execution, proxy-open guard, target/stop, same-bar stop-first, gap execution, OHLC validation, duplicate suppression, single-position policy and gross price-only return.");
