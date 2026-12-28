import assert from "node:assert/strict";
import { measureExcursion, runExcursionDiagnostics, summarizeStopExecution, summarizeSameBarResolution, summarizeSameBarResolutionByYear, isSameBarTargetStopAmbiguous } from "./strategy-excursion-diagnostics.mjs";

const bars=[
  {date:"2020-01-01",high:10,low:9,close:9.5},
  {date:"2020-01-02",high:11,low:9.8,close:10.5},
  {date:"2020-01-03",high:12,low:9,close:11}
];
const trade={entryIndex:1,exitIndex:2,entryPrice:10};
const excursion=measureExcursion(bars,trade);
assert.ok(Math.abs(excursion.mfePct-20)<1e-9);
assert.ok(Math.abs(excursion.maePct+10)<1e-9);
assert.equal(excursion.excursionBars,1);
assert.equal(measureExcursion(bars,{...trade,exitIndex:1}),null);

assert.equal(isSameBarTargetStopAmbiguous({high:104,low:97},{outcome:"stop",entryPrice:100},3,2),true);
assert.equal(isSameBarTargetStopAmbiguous({high:102.9,low:97},{outcome:"stop",entryPrice:100},3,2),false);
assert.equal(isSameBarTargetStopAmbiguous({high:104,low:98.1},{outcome:"stop",entryPrice:100},3,2),false);
assert.equal(isSameBarTargetStopAmbiguous({high:104,low:97},{outcome:"target",entryPrice:100},3,2),false);

const stopSummary=summarizeStopExecution([
  {outcome:"stop",priceReturnPct:-2},
  {outcome:"stop",priceReturnPct:-2.5,sameBarTargetStopAmbiguous:true},
  {outcome:"stop",priceReturnPct:-4,sameBarTargetStopAmbiguous:false},
  {outcome:"target",priceReturnPct:3}
],2);
assert.equal(stopSummary.stopTradeCount,3);
assert.equal(stopSummary.sameBarTargetStopAmbiguityCount,1);
assert.ok(Math.abs(stopSummary.sameBarTargetStopAmbiguityRatePct-33.3333)<1e-4);
assert.equal(stopSummary.closeThroughStopCount,2);
assert.ok(Math.abs(stopSummary.closeThroughStopRatePct-66.6667)<1e-4);
assert.ok(Math.abs(stopSummary.averageOvershootPct-0.8333)<1e-4);
assert.equal(stopSummary.medianOvershootPct,0.5);
assert.equal(stopSummary.maximumOvershootPct,2);
assert.equal(summarizeStopExecution([],2).closeThroughStopRatePct,null);
const ambiguitySensitivity=summarizeSameBarResolution([
  {outcome:"stop",priceReturnPct:-2,targetPct:3,sameBarTargetStopAmbiguous:true},
  {outcome:"stop",priceReturnPct:-2.5,targetPct:3,sameBarTargetStopAmbiguous:false},
  {outcome:"target",priceReturnPct:3,targetPct:3,sameBarTargetStopAmbiguous:false},
  {outcome:"time_exit",priceReturnPct:1,targetPct:3,sameBarTargetStopAmbiguous:false}
]);
assert.equal(ambiguitySensitivity.ambiguousStopTradeCount,1);
assert.equal(ambiguitySensitivity.ambiguousStopTradeRatePct,50);
assert.equal(ambiguitySensitivity.stopFirst.sampleSize,4);
assert.equal(ambiguitySensitivity.targetFirstUpperBound.sampleSize,4);
assert.equal(ambiguitySensitivity.stopFirst.averageReturnPct,-0.125);
assert.equal(ambiguitySensitivity.targetFirstUpperBound.averageReturnPct,1.125);
assert.equal(ambiguitySensitivity.averageReturnDeltaPct,1.25);
assert.ok(ambiguitySensitivity.interpretation.includes("optimistic OHLC ordering sensitivity"));
assert.equal(summarizeSameBarResolution([]).averageReturnDeltaPct,null);
const yearlySensitivity=summarizeSameBarResolutionByYear([
  {year:2024,outcome:"stop",priceReturnPct:-2,targetPct:3,sameBarTargetStopAmbiguous:true},
  {year:2024,outcome:"target",priceReturnPct:3,targetPct:3,sameBarTargetStopAmbiguous:false},
  {year:2025,outcome:"stop",priceReturnPct:-2.5,targetPct:3,sameBarTargetStopAmbiguous:false},
  {year:2025,outcome:"stop",priceReturnPct:-2,targetPct:3,sameBarTargetStopAmbiguous:true},
  {year:"invalid",outcome:"stop",priceReturnPct:-2,targetPct:3,sameBarTargetStopAmbiguous:true}
]);
assert.deepEqual(Object.keys(yearlySensitivity),["2024","2025"]);
assert.equal(yearlySensitivity["2024"].ambiguousStopTradeCount,1);
assert.equal(yearlySensitivity["2024"].ambiguousStopTradeRatePct,100);
assert.equal(yearlySensitivity["2025"].ambiguousStopTradeCount,1);
assert.equal(yearlySensitivity["2025"].ambiguousStopTradeRatePct,50);
assert.equal(yearlySensitivity["2025"].stopFirst.sampleSize,2);
assert.equal(yearlySensitivity["2025"].targetFirstUpperBound.sampleSize,2);
assert.deepEqual(summarizeSameBarResolutionByYear([]),{});



const synthetic=[];
for(let i=0;i<260;i++){
  const close=100+i*.12+Math.sin(i/4)*.7;
  synthetic.push({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),open:close-.1,high:close+.7,low:close-.7,close,volume:1000+(i%7)*10});
}
const dates=synthetic.map(x=>x.date);
const index={dates,asof:dates.at(-1),tickers:["TEST"]};
const doc={i:synthetic.map((_,i)=>i),o:synthetic.map(x=>x.open),h:synthetic.map(x=>x.high),l:synthetic.map(x=>x.low),c:synthetic.map(x=>x.close),v:synthetic.map(x=>x.volume)};
const report=runExcursionDiagnostics(index,{TEST:doc},{exclusions:{events:[{id:"TEST-inactive",ticker:"TEST",from:synthetic[220].date,to:synthetic[220].date,classification:"inactive_market_mandatory_delisting_process"}]}});
assert.equal(report.status,"exploratory_excursion_diagnostics_not_validated");
assert.equal(report.hardRegimeExclusionAudit.eventsLoaded,1);
assert.ok(report.hardRegimeExclusionAudit.excludedSignalsByHorizon);
assert.ok(report.hardRegimeExclusionAudit.incompleteOutcomeSignalsByHorizon);
assert.ok(report.strategies.trend_pullback);
for(const strategy of Object.values(report.strategies)) for(const row of Object.values(strategy)) {
  assert.ok(row.all.sampleSize>=0);
  if(row.all.sampleSize) {
    assert.ok(Number.isFinite(row.all.averageMfePct));
    assert.ok(Number.isFinite(row.all.averageMaePct));
  }
}
console.log("Strategy excursion diagnostics PASS: excludes entry-bar range and reports MFE/MAE without changing trade outcomes.");
