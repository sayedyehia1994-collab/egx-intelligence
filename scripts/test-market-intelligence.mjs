import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

globalThis.window=globalThis;
await import(pathToFileURL(resolve("assets/market-intelligence.js")).href);
const rows=[
 {ticker:"A",sector_ar:"بنوك",change:2,above_sma50:true,above_sma200:true,perf_1w:3,perf_1m:8,turnover:600},
 {ticker:"B",sector_ar:"بنوك",change:-1,above_sma50:false,above_sma200:false,perf_1w:-2,perf_1m:-4,turnover:300},
 {ticker:"C",sector_ar:"عقارات",change:0,above_sma50:true,above_sma200:true,perf_1w:1,perf_1m:4,turnover:100},
 {ticker:"D",sector_ar:"عقارات",change:1,above_sma50:true,above_sma200:true,perf_1w:2,perf_1m:6,turnover:0},
 {ticker:"E",sector_ar:"عقارات",change:null,above_sma50:null,above_sma200:null,perf_1w:null,perf_1m:null,turnover:null}
];
const result=globalThis.EGXMarketIntelligence.summarize(rows);
assert.equal(result.universe,5);
assert.equal(result.changeCoverage,4);
assert.equal(result.advancers,2);
assert.equal(result.decliners,1);
assert.equal(result.unchanged,1);
assert.equal(result.above50Coverage,4);
assert.equal(result.above50Count,3);
assert.equal(result.breadth50Pct,75);
assert.equal(result.above200Coverage,4);
assert.equal(result.breadth200Pct,75);
assert.equal(result.median1w,1.5);
assert.equal(result.median1m,5);
assert.equal(result.breadthLabel,"اتساع إيجابي");
assert.equal(result.sectors.length,2);
assert.equal(result.sectors[0].sector,"عقارات");
assert.equal(result.sectors[0].count,3);
assert.ok(Math.abs(result.sectors.reduce((s,x)=>s+x.turnoverSharePct,0)-100)<1e-9);
assert.equal(globalThis.EGXMarketIntelligence.summarize([]).breadth50Pct,null);
console.log("Market intelligence contract PASS: breadth coverage, advance/decline, median returns, sector rotation, and missing-data handling.");
