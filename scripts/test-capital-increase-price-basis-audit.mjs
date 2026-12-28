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

const fercDates=[];
for(let i=0;i<260;i++)fercDates.push(new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10));
const fercDoc={i:[],h:[],l:[],c:[],v:[]};
for(let i=0;i<260;i++){
 const close=50+i*.1;
 fercDoc.i.push(i);fercDoc.h.push(close+1);fercDoc.l.push(close-1);fercDoc.c.push(close);fercDoc.v.push(200+i%13);
}
const fercExpected=globalThis.EGXTechnicalEngine.calculate(
 fercDates.map((date,i)=>({date,high:fercDoc.h[i],low:fercDoc.l[i],close:fercDoc.c[i],volume:fercDoc.v[i]})),
 {smaPeriods:[20,50,200],rsiPeriod:14,adxPeriod:14,relativeVolumePeriod:30}
).rows.at(-1);
const fercFields=["ticker","price","sma20","sma50","sma200","rsi","adx","relvol"];
const fercScreener={source:"TradingView scanner (egypt)",session_date:fercDates.at(-1),fields:fercFields,rows:[[
 "FERC",fercDoc.c.at(-1),fercExpected.sma["20"],fercExpected.sma["50"],fercExpected.sma["200"],
 fercExpected.rsi,fercExpected.adx,fercExpected.relativeVolume
]]};
const fercRegister={asOf:"2026-12-27",events:[{
 id:"FERC-merger-reference-price-reset",type:"capital_increase_unclassified",
 instrument:{ticker:"FERC",name:"Ferchem Misr for Fertilizers and Chemicals"},
 reportedDate:"2025-09-09",
 terms:{sharesBefore:17550000,sharesAfter:400000000,shareIncrease:382450000,listingAndTradingEffectiveDate:"2025-09-10"},
 primaryEvidenceUrl:null,eventEvidenceUrl:"https://example.invalid/secondary",
 eventEvidenceQuality:"secondary_reproduction_of_exchange_notice"
}]};
const fercReport=buildCapitalIncreasePriceBasisAudit(
 {asof:fercDates.at(-1),dates:fercDates,tickers:["FERC"]},
 {FERC:fercDoc},fercScreener,fercRegister
);
const fercDiagnostic=fercReport.events[0];
assert.equal(fercDiagnostic.status,"secondary_source_context_only_not_price_basis_verified");
assert.equal(fercDiagnostic.priceBasisDiscrimination.meaningfulPriceImprovement,false);
assert.equal(fercDiagnostic.priceBasisDiscrimination.primaryEvidenceAvailable,false);
assert.equal(fercDiagnostic.sourceEvidence.issuerReleaseUrl,null,
 "FERC must not inherit the unrelated ORAS issuer release");
assert.equal(fercDiagnostic.sourceEvidence.eventEvidenceUrl,"https://example.invalid/secondary");
assert.equal(fercDiagnostic.adjustmentReady,false);
assert.equal(fercDiagnostic.automaticAdjustmentEnabled,false);

console.log("Capital-increase price-basis diagnostic contract PASS.");
