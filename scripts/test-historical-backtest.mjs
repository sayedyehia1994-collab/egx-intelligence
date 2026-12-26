import assert from "node:assert/strict";
import { normalizeSeries, generateSignals, runPrototype } from "./run-historical-backtest.mjs";

const dates=Array.from({length:300},(_,i)=>new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10));
const closes=Array.from({length:300},(_,i)=>100+i*0.04+Math.sin(i*0.7)*0.3);
const series={i:[],o:[],h:[],l:[],c:[],v:[]};
for(let i=0;i<300;i++){
  series.i.push(i);
  series.o.push(i?closes[i-1]:closes[i]-0.1); // previous-close proxy, not an auction open
  series.h.push(closes[i]+0.5);
  series.l.push(closes[i]-0.5);
  series.c.push(closes[i]);
  series.v.push(i===10?0:1000);
}
const index={asof:dates.at(-1),dates,tickers:{0:"TEST"}};
const normalized=normalizeSeries(index,series);
assert.equal(normalized.audit.rawBars,300);
assert.equal(normalized.audit.zeroVolumeBars,1);
assert.equal(normalized.bars.length,299);
assert.equal(normalized.bars[0].openBasis,"previous_close");
assert.ok(normalized.bars.every(b=>b.close>=b.low&&b.close<=b.high));
const signals=generateSignals(normalized.bars,"TEST");
assert.ok(signals.every(s=>s.index<normalized.bars.length-1));
const report=runPrototype(index,{TEST:series});
assert.equal(report.status,"exploratory_not_validated");
assert.equal(report.dataset.audit.tickerFilesLoaded,1);
assert.equal(report.results.length,8);
assert.equal(report.strategy.highWindowTickerTradingBars,252);
const panelWindowReport=runPrototype(index,{TEST:series},{highWindow:200});
assert.equal(panelWindowReport.strategy.highWindowTickerTradingBars,200);
assert.ok(report.results.every(r=>r.stopPct===2&&r.horizonTickerTradingBars>=2&&r.horizonTickerTradingBars<=5));
assert.ok(report.limitations.some(x=>x.includes("survivorship bias")));
console.log("Historical data runner PASS: aligned bars, previous-close proxy handling, zero-volume exclusion, no-lookahead signal window and exploratory-only output.");
