import assert from "node:assert/strict";
import { buildMarketDataQuality } from "./build-market-data-quality.mjs";

const dates=Array.from({length:40},(_,i)=>new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10));
const clean={i:[34,35,36,37,38,39],h:[101,102,103,104,105,106],l:[99,100,101,102,103,104],c:[100,101,102,103,104,105],v:[1000,1100,1200,1300,1400,1500]};
const stale={i:[10,11,12,13,14,15],h:[101,102,103,104,105,106],l:[99,100,101,102,103,104],c:[100,101,102,103,104,105],v:[1000,1100,1200,1300,1400,1500]};
const jump={i:[34,35,36,37,38,39],h:[101,102,103,104,130,132],l:[99,100,101,102,120,125],c:[100,101,102,103,125,130],v:[1000,1100,1200,1300,1400,1500]};
const gap={i:[34,35,36,37,38,39],h:[101,102,103,104,105,106],l:[99,100,101,102,103,104],c:[100,101,102,103,104,105],v:[1000,1100,1200,1300,1400,1500]};
gap.i=[10,11,12,20,30,39];
const invalid={i:[34,35],h:[101,99],l:[99,100],c:[100,100],v:[1000,1000]};
const report=buildMarketDataQuality({asof:dates.at(-1),dates,tickers:["CLEAN","STALE","JUMP","GAP","INVALID","MISSING"]},{
 CLEAN:clean,STALE:stale,JUMP:jump,GAP:gap,INVALID:invalid,MISSING:null
});
assert.equal(report.totals.tickerCount,6);
assert.equal(report.tickers.CLEAN.technicalStatus,"pass");
assert.equal(report.tickers.CLEAN.status,"pass","clean data should pass the data-quality classification");
assert.equal(report.totals.pass,1,"the pass counter must include clean tickers");
assert.equal(report.totals.review,0,"clean tickers must not be counted as historical-review cases");
assert.equal(report.tickers.CLEAN.tradeEligible,false,"global corporate-action basis must keep automated trading closed");
assert.equal(report.tickers.STALE.technicalStatus,"blocked");
assert.ok(report.tickers.STALE.reasons.some(x=>x.includes("الحداثة")));
assert.equal(report.tickers.JUMP.technicalStatus,"blocked");
assert.ok(report.tickers.JUMP.maxCloseMovePctRecent>20);
assert.equal(report.tickers.GAP.technicalStatus,"blocked");
assert.ok(report.tickers.GAP.maxGapSessionsRecent>5);
assert.equal(report.tickers.INVALID.technicalStatus,"blocked");
assert.equal(report.tickers.MISSING.status,"blocked");
assert.equal(report.global.corporateActionBasisVerified,false);
assert.equal(report.global.tradeGate,"blocked_until_corporate_actions_data_rights_and_models_are_verified");
console.log("Market data quality audit PASS: per-ticker freshness, gaps, extreme moves, malformed bars and fail-closed trade policy.");
