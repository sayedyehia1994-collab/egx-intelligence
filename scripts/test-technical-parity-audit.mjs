import assert from "node:assert/strict";
import "../assets/technical-engine.js";
import { buildTechnicalParityAudit } from "./run-technical-parity-audit.mjs";

const dates=Array.from({length:210},(_,i)=>new Date(Date.UTC(2026,5,1+i)).toISOString().slice(0,10));
dates[209]="2026-12-27";
const index={asof:"2026-12-27",dates,tickers:["AAA","BBB"]};
function makeDoc(last){
 const doc={i:[],h:[],l:[],c:[],v:[]};
 for(let i=0;i<=last;i++){const close=50+i*.1;doc.i.push(i);doc.h.push(close+1);doc.l.push(close-1);doc.c.push(close);doc.v.push(100+i%7);}
 return doc;
}
const aaa=makeDoc(209),bbb=makeDoc(208),ccc=makeDoc(209);
for(const key of ["i","h","l","c","v"])ccc[key]=ccc[key].slice(-49);
const bars=aaa.i.map((ix,i)=>({date:dates[ix],high:aaa.h[i],low:aaa.l[i],close:aaa.c[i],volume:aaa.v[i]}));
const expected=globalThis.EGXTechnicalEngine.calculate(bars,{smaPeriods:[20,50,200],rsiPeriod:14,adxPeriod:14,relativeVolumePeriod:30});
const last=expected.rows.at(-1);
const cccBars=ccc.i.map((ix,i)=>({date:dates[ix],high:ccc.h[i],low:ccc.l[i],close:ccc.c[i],volume:ccc.v[i]}));
const cccLast=globalThis.EGXTechnicalEngine.calculate(cccBars,{smaPeriods:[20,50,200],rsiPeriod:14,adxPeriod:14,relativeVolumePeriod:30}).rows.at(-1);
const fields=["ticker","price","sma20","sma50","sma200","rsi","adx","relvol"];
const row=(ticker,price,values)=>[ticker,price,values.sma20,values.sma50,values.sma200,values.rsi,values.adx,values.relativeVolume];
function parityRow(ticker,doc,sessionDates){
 const series=doc.i.map((ix,i)=>({date:sessionDates[ix],high:doc.h[i],low:doc.l[i],close:doc.c[i],volume:doc.v[i]}));
 const value=globalThis.EGXTechnicalEngine.calculate(series,{smaPeriods:[20,50,200],rsiPeriod:14,adxPeriod:14,relativeVolumePeriod:30}).rows.at(-1);
 return row(ticker,doc.c.at(-1),{sma20:value.sma["20"],sma50:value.sma["50"],sma200:value.sma["200"],rsi:value.rsi,adx:value.adx,relativeVolume:value.relativeVolume});
}
const screener={source:"TradingView scanner (egypt)",market:"egypt",currency:"EGP",session_date:"2026-12-27",asof:"2026-12-27T17:36:38+02:00",fields,rows:[
 row("AAA",aaa.c.at(-1),{sma20:last.sma["20"],sma50:last.sma["50"],sma200:last.sma["200"],rsi:last.rsi,adx:last.adx,relativeVolume:last.relativeVolume}),
 row("BBB",bbb.c.at(-1),{sma20:1,sma50:1,sma200:1,rsi:1,adx:1,relativeVolume:1}),
 row("CCC",ccc.c.at(-1),{sma20:cccLast.sma["20"],sma50:cccLast.sma["50"],sma200:cccLast.sma["200"],rsi:cccLast.rsi,adx:cccLast.adx,relativeVolume:cccLast.relativeVolume})
]};
const report=buildTechnicalParityAudit(index,{AAA:aaa,BBB:bbb,CCC:ccc},screener);
assert.equal(report.status,"research_only_reference_comparison_not_formula_certification");
assert.equal(report.totals.screenerRows,3);
assert.equal(report.totals.sameAsOf,2);
assert.equal(report.totals.priceMatched,2);
assert.equal(report.totals.staleHistories,1);
for(const key of ["sma20","sma50","sma200","rsi14","adx14","relativeVolume30"]){
 assert.ok(report.metricStats[key].n>=1,key+" raw sample count");
 assert.equal(report.metricStats[key].mae,0,key+" exact fixture match");
 assert.equal(report.longHistoryCohort.metricStats[key].n,1,key+" long-history sample count");
 assert.equal(report.longHistoryCohort.metricStats[key].mae,0,key+" long-history exact fixture match");
}
assert.deepEqual(report.longHistoryCohort.policy,{minimumBars:200,lookbackBars:200,maxCalendarSpanDays:450,maxInterbarGapDays:20});
assert.equal(report.longHistoryCohort.counts.priceMatchedHistories,2);
assert.equal(report.longHistoryCohort.counts.eligibleHistories,1);
assert.equal(report.longHistoryCohort.counts.insufficientHistory,1);
assert.equal(report.longHistoryCohort.counts.calendarSpanExceeded,0);
assert.equal(report.longHistoryCohort.counts.interbarGapExceeded,0);
assert.equal(report.diagnostics.find(x=>x.ticker==="CCC").longHistoryQuality.reason,"insufficient_history");

const calendarStart=Date.UTC(2025,0,1),calendarEnd=Date.UTC(2026,11,27);
const calendarDates=Array.from({length:210},(_,i)=>new Date(calendarStart+Math.round((calendarEnd-calendarStart)*i/209)).toISOString().slice(0,10));
const calendarDoc=makeDoc(209);
const calendarIndex={asof:"2026-12-27",dates:calendarDates,tickers:["CALENDAR"]};
const calendarReport=buildTechnicalParityAudit(calendarIndex,{CALENDAR:calendarDoc},{...screener,rows:[parityRow("CALENDAR",calendarDoc,calendarDates)]});
assert.equal(calendarReport.longHistoryCohort.counts.calendarSpanExceeded,1);
assert.equal(calendarReport.diagnostics[0].longHistoryQuality.reason,"calendar_span_exceeded");

const gapEnd=Date.UTC(2026,11,27),gapStart=gapEnd-234*86400000;
const gapDates=Array.from({length:210},(_,i)=>new Date(gapStart+(i+(i>=100?25:0))*86400000).toISOString().slice(0,10));
const gapDoc=makeDoc(209);
const gapIndex={asof:"2026-12-27",dates:gapDates,tickers:["GAP"]};
const gapReport=buildTechnicalParityAudit(gapIndex,{GAP:gapDoc},{...screener,rows:[parityRow("GAP",gapDoc,gapDates)]});
assert.equal(gapReport.longHistoryCohort.counts.interbarGapExceeded,1);
assert.equal(gapReport.diagnostics[0].longHistoryQuality.reason,"interbar_gap_exceeded");
console.log("Technical scanner-reference parity audit contract PASS.");
