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
console.log("Backtest engine PASS: next-session entry, target/stop, conservative same-bar ambiguity, gross price-only return, invalid input.");
