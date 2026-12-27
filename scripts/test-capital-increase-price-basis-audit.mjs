import assert from "node:assert/strict";
import "../assets/technical-engine.js";
import { buildCapitalIncreasePriceBasisAudit } from "./run-capital-increase-price-basis-audit.mjs";

const dates=[];
for(let i=0;i<260;i++)dates.push(new Date(Date.UTC(2026,3,1+i)).toISOString().slice(0,10));
const effectiveDate="2026-11-30";
const index={asof:dates.at(-1),dates,tickers:["ORAS"]};
const factor=2;
const doc={i:[],h:[],l:[],c:[],v:[]};
const adjustedBars=[];
for(let i=0;i<260;i++){
 const adjustedClose=100+i*.5;
 const rawClose=dates[i]<effectiveDate?adjustedClose/factor:adjustedClose;
 doc.i.push(i);doc.h.push(rawClose+1);doc.l.push(rawClose-1);doc.c.push(rawClose);doc.v.push(100+i%11);
 adjustedBars.push({date:dates[i],high:adjustedClose+1,low:adjustedClose-1,close:adjustedClose,volume:100+i%11});
}
const expected=globalThis.EGXTechnicalEngine.calculate(adjustedBars,{smaPeriods:[20,50,200],rsiPeriod:14,adxPeriod:14,relativeVolumePeriod:30}).rows.at(-1);
const fields=["ticker","price","sma20","sma50","sma200","rsi","adx","relvol"];
const screener={source:"TradingView scanner (egypt)",session_date:dates.at(-1),fields,rows:[["ORAS",doc.c.at(-1),expected.sma["20"],expected.sma["50"],expected.sma["200"],expected.rsi,expected.adx,expected.relativeVolume]]};
const register={asOf:"2026-11-30",events:[{id:"test-capital-increase",type:"capital_increase_unclassified",instrument:{ticker:"ORAS",name:"Orascom Construction PLC"},reportedDate:effectiveDate,terms:{sharesBefore:100,sharesAfter:200,listingAndTradingEffectiveDate:effectiveDate},primaryEvidenceUrl:"official-test-source"}]};
const report=buildCapitalIncreasePriceBasisAudit(index,{ORAS:doc},screener,register);
assert.equal(report.policy.automaticAdjustmentEnabled,false);
assert.equal(report.policy.adjustmentReadyEvents,0);
assert.equal(report.events.length,1);
const event=report.events[0];
assert.equal(event.status,"strong_historical_price_basis_match_research_only");
assert.ok(event.metricErrors.sma50.rawAbsError>1);
assert.ok(event.metricErrors.sma50.adjustedAbsError<1e-6);
assert.ok(event.metricErrors.sma200.adjustedAbsError<1e-6);
assert.ok(event.metricErrors.rsi14.adjustedAbsError<1e-6);
assert.equal(event.adjustmentReady,false);
console.log("Capital-increase price-basis diagnostic contract PASS.");
