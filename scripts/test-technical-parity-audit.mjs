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
const aaa=makeDoc(209),bbb=makeDoc(208);
const bars=aaa.i.map((ix,i)=>({date:dates[ix],high:aaa.h[i],low:aaa.l[i],close:aaa.c[i],volume:aaa.v[i]}));
const expected=globalThis.EGXTechnicalEngine.calculate(bars,{smaPeriods:[20,50,200],rsiPeriod:14,adxPeriod:14,relativeVolumePeriod:30});
const last=expected.rows.at(-1);
const fields=["ticker","price","sma20","sma50","sma200","rsi","adx","relvol"];
const row=(ticker,price,values)=>[ticker,price,values.sma20,values.sma50,values.sma200,values.rsi,values.adx,values.relativeVolume];
const screener={source:"TradingView scanner (egypt)",market:"egypt",currency:"EGP",session_date:"2026-12-27",asof:"2026-12-27T17:36:38+02:00",fields,rows:[
 row("AAA",aaa.c.at(-1),{sma20:last.sma["20"],sma50:last.sma["50"],sma200:last.sma["200"],rsi:last.rsi,adx:last.adx,relativeVolume:last.relativeVolume}),
 row("BBB",bbb.c.at(-1),{sma20:1,sma50:1,sma200:1,rsi:1,adx:1,relativeVolume:1})
]};
const report=buildTechnicalParityAudit(index,{AAA:aaa,BBB:bbb},screener);
assert.equal(report.status,"research_only_reference_comparison_not_formula_certification");
assert.equal(report.totals.screenerRows,2);
assert.equal(report.totals.sameAsOf,1);
assert.equal(report.totals.priceMatched,1);
assert.equal(report.totals.staleHistories,1);
for(const key of ["sma20","sma50","sma200","rsi14","adx14","relativeVolume30"]){
 assert.equal(report.metricStats[key].n,1,key+" sample count");
 assert.equal(report.metricStats[key].mae,0,key+" exact fixture match");
}
console.log("Technical scanner-reference parity audit contract PASS.");
