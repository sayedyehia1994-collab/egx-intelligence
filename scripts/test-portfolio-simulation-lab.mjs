import assert from "node:assert/strict";
import { runPortfolioSimulation, auditSignalDataQuality, excludeResearchQuarantine, applyListingStatusExclusions, filterDocumentsAfterDelisting, buildEconomicRobustnessAudit } from "./portfolio-simulation-lab.mjs";
const dates=[];const bars=[];
for(let i=0;i<2200;i++){
 const date=new Date(Date.UTC(2019,0,1+i+Math.floor(i/100)*10)).toISOString().slice(0,10);
 const close=100+i*.03+Math.sin(i/9)*2;
 dates.push(date);bars.push({date,open:close-.1,high:close+1,low:close-1,close,volume:1000+(i%17)*80});
}
const tickers=["AAA","BBB"];
const index={dates,asof:dates.at(-1),tickers};
const docs={};
for(const t of tickers)docs[t]={i:bars.map((_,i)=>i),o:bars.map(x=>x.open),h:bars.map(x=>x.high),l:bars.map(x=>x.low),c:bars.map(x=>x.close),v:bars.map(x=>x.volume)};
const flaggedPath=[
 {date:"2026-01-01",open:100,close:100,high:101,low:99},
 {date:"2026-01-02",open:100,close:100,high:102,low:98},
 {date:"2026-01-03",open:100,close:100,high:102,low:98},
 {date:"2026-01-04",open:100,close:125,high:145,low:90},
 {date:"2026-01-05",open:126,close:126,high:127,low:125},
 {date:"2026-03-01",open:127,close:127,high:128,low:126}
];
const cleanPath=Array.from({length:6},(_,i)=>({date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),open:100+i,close:100+i,high:101+i,low:99+i}));
const invalidPath=cleanPath.map(x=>({...x}));invalidPath[2]={...invalidPath[2],open:0};
const quality=auditSignalDataQuality([
 {ticker:"GAP",signalDate:"2025-12-31",entryDate:"2026-01-01",exitDate:"2026-03-01",path:flaggedPath,lookbackQuality:{core20BarWindow:{calendarSpanDays:25,maxInterbarGapDays:3}}},
 {ticker:"CLEAN",signalDate:"2025-12-31",entryDate:"2026-01-01",exitDate:"2026-01-06",path:cleanPath,lookbackQuality:{core20BarWindow:{calendarSpanDays:25,maxInterbarGapDays:3}}},
 {ticker:"BAD_PROXY",signalDate:"2025-12-31",entryDate:"2026-01-01",exitDate:"2026-01-06",path:invalidPath,lookbackQuality:{core20BarWindow:{calendarSpanDays:25,maxInterbarGapDays:3}}}
]);
assert.equal(quality.signalsAudited,3);
assert.equal(quality.flaggedCounts.holdingPeriodCalendarGap,1);
assert.equal(quality.flaggedCounts.interbarCalendarGap,1);
assert.equal(quality.flaggedCounts.extremeCloseToCloseMove,1);
assert.equal(quality.flaggedCounts.extremeIntradayRange,1);
assert.equal(quality.flaggedCounts.invalidOpenProxySignals,1,"non-positive previous-close proxy values must be flagged");
assert.equal(quality.variants.baseline.length,1);
assert.equal(quality.variants.rawUnscreened.length,3);
assert.equal(quality.variants.excludeStale.length,1);
assert.equal(quality.variants.excludeExtreme.length,1);
assert.equal(quality.variants.excludeStaleAndExtreme.length,1);
assert.equal(quality.diagnosticBreakdown.flaggedSignalsByTicker.length,2);
assert.equal(quality.diagnosticBreakdown.flaggedSignalsByTicker.find(x=>x.ticker==="BAD_PROXY").invalidOpenProxySignals,1);
assert.equal(quality.diagnosticBreakdown.invalidOpenProxySignalsByTicker.length,1);
assert.equal(quality.diagnosticBreakdown.invalidOpenProxySignalsByTicker[0].ticker,"BAD_PROXY");
assert.equal(quality.diagnosticBreakdown.invalidOpenProxySignalsBySignalYear[0].year,"2025");
assert.deepEqual(quality.diagnosticBreakdown.invalidOpenProxySamples[0].invalidProxyDates,["2026-01-03"]);
assert.equal(quality.diagnosticBreakdown.flaggedSignalsByTicker[0].ticker,"GAP");
assert.equal(quality.diagnosticBreakdown.flaggedSignalsBySignalYear[0].year,"2025");
assert.equal(quality.diagnosticBreakdown.topLongestHoldingPeriods[0].ticker,"GAP");
assert.equal(quality.diagnosticBreakdown.topLargestInterbarGaps[0].maxGapDays,55);
assert.equal(quality.flaggedCounts.missingFeatureLookbackQuality,0);
const lookbackQuality=auditSignalDataQuality([
 {ticker:"FRESH",signalDate:"2025-12-31",entryDate:"2026-01-01",exitDate:"2026-01-06",path:cleanPath,lookbackQuality:{core20BarWindow:{calendarSpanDays:25,maxInterbarGapDays:3}}},
 {ticker:"STALE",signalDate:"2025-12-31",entryDate:"2026-01-01",exitDate:"2026-01-06",path:cleanPath,lookbackQuality:{core20BarWindow:{calendarSpanDays:50,maxInterbarGapDays:11}}}
]);
assert.equal(lookbackQuality.lookbackFreshness.find(x=>x.gate.id==="strict_35d_7d_gap").freshSignals,1);
assert.equal(lookbackQuality.lookbackFreshness.find(x=>x.gate.id==="moderate_45d_10d_gap").freshSignals,1);
assert.equal(lookbackQuality.lookbackFreshness.find(x=>x.gate.id==="relaxed_60d_20d_gap").freshSignals,2);
assert.equal(lookbackQuality.flaggedCounts.core20LookbackSpanOver45Days,1);
assert.equal(lookbackQuality.flaggedCounts.core20LookbackGapOver10Days,1);

const quarantineEvents=[
 {id:"Q1",ticker:"SUCE",from:"2026-09-08",to:"2026-12-24"},
 {id:"Q2",ticker:"WATP",from:"2026-11-30",to:"2026-12-14"}
];
const quarantineResult=excludeResearchQuarantine([
 {ticker:"SUCE",entryDate:"2026-09-07",exitDate:"2026-09-14",path:[{date:"2026-09-07"},{date:"2026-09-14"}]},
 {ticker:"WATP",entryDate:"2026-11-30",exitDate:"2026-12-07",path:[{date:"2026-11-30"},{date:"2026-12-07"}]},
 {ticker:"AAA",entryDate:"2026-08-01",exitDate:"2026-08-08",path:[{date:"2026-08-01"},{date:"2026-08-08"}]}
],quarantineEvents);
assert.equal(quarantineResult.excludedCount,2);
assert.equal(quarantineResult.kept.length,1);
assert.equal(quarantineResult.quarantined[0].eventIds[0],"Q1");

const orasWindow=excludeResearchQuarantine([
 {ticker:"ORAS",entryDate:"2026-11-27",exitDate:"2026-12-04",path:[{date:"2026-11-27"},{date:"2026-11-30"},{date:"2026-12-04"}]},
 {ticker:"ORAS",entryDate:"2026-12-01",exitDate:"2026-12-08",path:[{date:"2026-12-01"},{date:"2026-12-08"}]},
 {ticker:"AAA",entryDate:"2026-11-27",exitDate:"2026-12-04",path:[{date:"2026-11-27"},{date:"2026-11-30"},{date:"2026-12-04"}]}
],[{id:"ORAS-share-issuance-extreme-price-window-2026-11-30",ticker:"ORAS",from:"2026-11-30",to:"2026-11-30"}]);
assert.equal(orasWindow.excludedCount,1,"ORAS signal path crossing the share-issuance discontinuity must be quarantined in event-window sensitivity");
assert.equal(orasWindow.kept.length,2,"ORAS paths outside the event date and other tickers must remain available");
assert.equal(orasWindow.quarantined[0].eventIds[0],"ORAS-share-issuance-extreme-price-window-2026-11-30");

const delistingEvents=[
 {id:"NCGC-delist",ticker:"NCGC",from:"2021-06-11",to:"2026-12-24",classification:"reported_final_delisting"},
 {id:"SMPP-delist",ticker:"SMPP",from:"2021-12-09",to:"2026-12-24",classification:"reported_final_delisting"}
];
const delistingSignals=[
 {ticker:"NCGC",entryDate:"2022-04-18",exitDate:"2022-04-25",path:[{date:"2022-04-18"},{date:"2022-04-25"}]},
 {ticker:"SMPP",entryDate:"2022-05-30",exitDate:"2022-06-06",path:[{date:"2022-05-30"},{date:"2022-06-06"}]},
 {ticker:"AAA",entryDate:"2022-05-30",exitDate:"2022-06-06",path:[{date:"2022-05-30"},{date:"2022-06-06"}]}
];
const listingFiltered=applyListingStatusExclusions({rawUnscreened:delistingSignals,baseline:delistingSignals,excludeStale:delistingSignals,excludeExtreme:delistingSignals,excludeStaleAndExtreme:delistingSignals},delistingEvents);
assert.equal(listingFiltered.variants.rawUnscreened.length,3,"raw diagnostic must remain available");
assert.equal(listingFiltered.variants.baseline.length,1,"post-delisting EGX bars must be excluded from the primary baseline");
assert.equal(listingFiltered.audit.excludedCount,2);
assert.equal(listingFiltered.audit.quarantined.length,2);
const inactiveMarketEvent={id:"DGTZ-inactive-regime",ticker:"DGTZ",from:"2026-12-09",to:"2026-12-27",classification:"inactive_market_mandatory_delisting_process"};
const inactiveMarketSignal={ticker:"DGTZ",entryDate:"2026-12-10",exitDate:"2026-12-17",path:[{date:"2026-12-10"},{date:"2026-12-17"}]};
const inactiveMarketFiltered=applyListingStatusExclusions({rawUnscreened:[inactiveMarketSignal],baseline:[inactiveMarketSignal]},[inactiveMarketEvent]);
assert.equal(inactiveMarketFiltered.variants.rawUnscreened.length,1,"raw diagnostic path remains available");
assert.equal(inactiveMarketFiltered.variants.baseline.length,0,"inactive-market regime path is excluded from baseline");
assert.equal(inactiveMarketFiltered.audit.quarantined[0].eventIds[0],"DGTZ-inactive-regime");
const statusIndex={dates:["2021-06-10","2022-04-18","2026-12-24"]};
const statusDoc={i:[0,1,2],o:[10,11,12],h:[11,12,13],l:[9,10,11],c:[10,11,12],v:[100,200,300]};
const statusFiltered=filterDocumentsAfterDelisting(statusIndex,{NCGC:statusDoc,SMPP:statusDoc},[
 {id:"NCGC-delist",ticker:"NCGC",from:"2021-06-11",classification:"reported_final_delisting"},
 {id:"SMPP-delist",ticker:"SMPP",from:"2021-12-09",classification:"reported_final_delisting"}
]);
assert.deepEqual(statusFiltered.documents.NCGC.i,[0],"post-delisting bars must be removed before feature generation");
assert.deepEqual(statusFiltered.documents.SMPP.c,[10]);
assert.equal(statusFiltered.excludedBars,4);
assert.equal(statusFiltered.excludedBarsByTicker.NCGC.lastRetainedDate,"2021-06-10");
assert.equal(statusDoc.i.length,3,"source history must remain immutable");
const inactiveDataIndex={dates:["2026-12-08","2026-12-10","2026-12-17","2026-12-28"]};
const inactiveDataDoc={i:[0,1,2,3],o:[10,11,12,13],h:[11,12,13,14],l:[9,10,11,12],c:[10,11,12,13],v:[100,200,300,400]};
const inactiveDataRetained=filterDocumentsAfterDelisting(inactiveDataIndex,{DGTZ:inactiveDataDoc},[inactiveMarketEvent]);
assert.deepEqual(inactiveDataRetained.documents.DGTZ.i,[0,1,2,3],"bounded inactive-market quarantine must not truncate source history");
const postDelistIndex={dates:["2020-09-09","2020-09-23","2020-10-06","2022-05-23","2026-12-24"]};
const postDelistFiltered=filterDocumentsAfterDelisting(postDelistIndex,{
 ALEX:{i:[0,1],o:[6,6],h:[6,6],l:[6,6],c:[6,6],v:[10,20]},
 EITP:{i:[2,3,4],o:[7,2,7],h:[7,2,7],l:[7,2,7],c:[7,2,7],v:[10,20,30]}
},[
 {id:"ALEX-delist",ticker:"ALEX",from:"2020-09-10",classification:"reported_final_delisting"},
 {id:"EITP-delist",ticker:"EITP",from:"2020-10-07",classification:"reported_final_delisting"}
]);
assert.deepEqual(postDelistFiltered.documents.ALEX.i,[0],"ALEX bars after final EGX delisting must be excluded");
assert.deepEqual(postDelistFiltered.documents.EITP.i,[2],"EITP OTC/OPR bars must not be treated as EGX sessions");
assert.equal(postDelistFiltered.excludedBars,3);
const report=runPortfolioSimulation(index,docs,{startingCapital:100000,maxPositions:2,costs:[10,25,50]});
assert.equal(report.status,"exploratory_portfolio_simulation_not_validated");
assert.equal(report.scenarios.length,3);
assert.ok(report.economicRobustnessAudit);
assert.equal(report.economicRobustnessAudit.productionGate.eligible,false);
assert.ok(report.economicRobustnessAudit.productionGate.blockers.length>=4);
assert.ok(["incomplete_evidence","fragile_to_cost_or_data_screening","exploratory_not_yet_robust"].includes(report.economicRobustnessAudit.status));
assert.ok(report.economicRobustnessAudit.evidenceCoverage);
assert.equal(report.economicRobustnessAudit.productionGate.eligible,false);
assert.ok(report.economicRobustnessAudit.freshnessThresholdSensitivity.selectionPolicy.includes("Do not choose"));
const syntheticEconomicAudit=buildEconomicRobustnessAudit([
 {costBpsPerSide:10,baseline:{validation2023:{totalReturnPct:20,maxDrawdownPct:-8,profitFactor:1.4,tradeCount:20}},excludeExtreme:{validation2023:{totalReturnPct:15,maxDrawdownPct:-9,profitFactor:1.2,tradeCount:18}},excludeStaleAndExtreme:{validation2023:{totalReturnPct:12,maxDrawdownPct:-10,profitFactor:1.1,tradeCount:15}}},
 {costBpsPerSide:25,baseline:{validation2023:{totalReturnPct:12,maxDrawdownPct:-10,profitFactor:1.2,tradeCount:20}},excludeExtreme:{validation2023:{totalReturnPct:1,maxDrawdownPct:-12,profitFactor:1.01,tradeCount:18}},excludeStaleAndExtreme:{validation2023:{totalReturnPct:0,maxDrawdownPct:-13,profitFactor:1,tradeCount:15}},freshnessSensitivity:[
  {gate:{id:"strict_35d_7d_gap"},validation2023:{totalReturnPct:22,maxDrawdownPct:-8,profitFactor:1.4,tradeCount:15}},
  {gate:{id:"moderate_45d_10d_gap"},validation2023:{totalReturnPct:13,maxDrawdownPct:-9,profitFactor:1.2,tradeCount:17}},
  {gate:{id:"relaxed_60d_20d_gap"},validation2023:{totalReturnPct:4,maxDrawdownPct:-14,profitFactor:1.05,tradeCount:20}}
 ]},
 {costBpsPerSide:50,baseline:{validation2023:{totalReturnPct:-3,maxDrawdownPct:-20,profitFactor:.95,tradeCount:20}}}
]);
assert.equal(syntheticEconomicAudit.status,"fragile_to_cost_or_data_screening");
assert.equal(syntheticEconomicAudit.costStress["50BpsFailsPositiveNetEdge"],true);
assert.equal(syntheticEconomicAudit.extremeMoveSensitivity.materialDependence,true);
assert.equal(syntheticEconomicAudit.extremeMoveSensitivity.combinedScreenReturnDifferencePercentagePoints,12);
assert.equal(syntheticEconomicAudit.freshnessThresholdSensitivity.materialThresholdDependence,true);
const twoGateEconomicAudit=buildEconomicRobustnessAudit([
 {costBpsPerSide:10,baseline:{validation2023:{totalReturnPct:20,maxDrawdownPct:-8,profitFactor:1.4,tradeCount:20}}},
 {costBpsPerSide:25,baseline:{validation2023:{totalReturnPct:12,maxDrawdownPct:-10,profitFactor:1.2,tradeCount:20}},
  excludeExtreme:{validation2023:{totalReturnPct:10,maxDrawdownPct:-11,profitFactor:1.1,tradeCount:18}},
  excludeStaleAndExtreme:{validation2023:{totalReturnPct:9,maxDrawdownPct:-12,profitFactor:1.05,tradeCount:15}},
  freshnessSensitivity:[
   {gate:{id:"strict_35d_7d_gap"},validation2023:{totalReturnPct:11,maxDrawdownPct:-8,profitFactor:1.2,tradeCount:15}},
   {gate:{id:"relaxed_60d_20d_gap"},validation2023:{totalReturnPct:9,maxDrawdownPct:-9,profitFactor:1.1,tradeCount:18}}
  ]},
 {costBpsPerSide:50,baseline:{validation2023:{totalReturnPct:2,maxDrawdownPct:-15,profitFactor:1.05,tradeCount:20}}}
]);
assert.equal(twoGateEconomicAudit.status,"incomplete_evidence");
assert.ok(twoGateEconomicAudit.evidenceCoverage.missing.includes("freshness_threshold_variants"),
 "two freshness thresholds must not satisfy a three-gate evidence contract");
const incompleteEconomicAudit=buildEconomicRobustnessAudit([{costBpsPerSide:25,baseline:{validation2023:{totalReturnPct:2,profitFactor:1.1,tradeCount:4}}}]);
assert.equal(incompleteEconomicAudit.status,"incomplete_evidence");
assert.equal(incompleteEconomicAudit.evidenceCoverage.complete,false);
assert.ok(incompleteEconomicAudit.productionGate.blockers[0].includes("incomplete"));

assert.equal(report.portfolioRules.startingCapital,100000);
assert.equal(report.portfolioRules.maxPositions,2);
assert.ok(report.scenarios.every(s=>s.baseline&&s.rawUnscreened&&s.baseline.validation2023&&s.baseline.previouslyViewedDiagnostic2024to2026));
assert.ok(report.scenarios.every(s=>s.excludeStale&&s.excludeExtreme&&s.excludeStaleAndExtreme&&s.excludeFlaggedEventWindows));
assert.ok(report.scenarios.every(s=>s.freshnessSensitivity.length===3));

assert.ok(report.scenarios.every(s=>s.freshnessSensitivity.every(g=>
 g.robustnessVariants.length===4&&
 g.robustnessVariants.some(v=>v.id==="fresh_excluding_extreme_moves")&&
 g.robustnessVariants.some(v=>v.id==="fresh_excluding_flagged_event_windows")&&
 g.robustnessVariants.some(v=>v.id==="fresh_excluding_extreme_and_flagged_events")
)));
assert.ok(report.scenarios.every(s=>s.freshnessSensitivity.every(g=>
 g.robustnessVariants.every(v=>v.validation2023&&v.previouslyViewedDiagnostic2024to2026&&
 !Object.hasOwn(v.validation2023,"closedTrades"))
)));
assert.ok(report.scenarios.every(s=>s.freshnessSensitivity.every(g=>{
 const variants=Object.fromEntries(g.robustnessVariants.map(v=>[v.id,v]));
 return variants.fresh_excluding_extreme_moves.eligibleSignals<=variants.fresh_only.eligibleSignals&&
  variants.fresh_excluding_flagged_event_windows.eligibleSignals<=variants.fresh_only.eligibleSignals&&
  variants.fresh_excluding_extreme_and_flagged_events.eligibleSignals<=variants.fresh_only.eligibleSignals;
})),"freshness robustness variants must be subsets of the fresh-only signal set");

assert.ok(report.scenarios.every(s=>s.freshnessSensitivity.find(x=>x.gate.id==="strict_35d_7d_gap").eligibleSignals<=s.freshnessSensitivity.find(x=>x.gate.id==="relaxed_60d_20d_gap").eligibleSignals));
assert.ok(report.scenarios.every(s=>!Object.hasOwn(s.freshnessSensitivity[0].validation2023,"closedTrades")));
assert.equal(report.dataQualityAudit.lookbackFreshness.length,3);
assert.equal(report.dataQualityAudit.thresholds.core20LookbackGates.length,3);
assert.ok(report.dataQualityAudit.flaggedCounts.core20LookbackGapOver10Days>0);
assert.ok(report.scenarios.every(s=>s.baseline.validation2023.concentrationAudit&&s.baseline.previouslyViewedDiagnostic2024to2026.concentrationAudit));
assert.ok(report.dataQualityAudit&&report.dataQualityAudit.flaggedCounts.anyFlag>=0);
assert.ok(report.listingStatusAudit&&report.listingStatusAudit.excludedSignals===0);
assert.equal(report.flaggedEventWindowSensitivity.excludedSignals,0);
assert.ok(report.scenarios.every(s=>s.baseline.validation2023.endingEquity<=s.baseline.validation2023.startingCapital||s.baseline.validation2023.tradeCount>0));
assert.ok(report.limitations.some(x=>x.includes("not an untouched holdout")));
assert.ok(report.limitations.some(x=>x.includes("14 calendar days")));
assert.ok(report.decision.includes("does not approve a BUY"));
console.log("Portfolio simulation lab PASS: capital accounting, costs, position limits, period separation, stale-trade blocking, data-quality flags and sensitivity variants.");

const mkitIndex={dates:["2026-08-12","2026-08-13","2026-08-14"]};
const mkitDoc={i:[0,1,2],o:[20,21,22],h:[21,22,23],l:[19,20,21],c:[20,21,22],v:[100,200,300]};
const mkitFiltered=filterDocumentsAfterDelisting(mkitIndex,{MKIT:mkitDoc},[
 {id:"MKIT-delist",ticker:"MKIT",from:"2026-08-13",classification:"reported_final_delisting"}
]);
assert.deepEqual(mkitFiltered.documents.MKIT.i,[0],"MKIT bars from the first post-delisting EGX session must be excluded");
assert.equal(mkitFiltered.excludedBars,2);
assert.equal(mkitDoc.i.length,3,"MKIT raw source history must remain immutable");

const otcIndex={dates:["2020-12-02","2020-12-03","2021-02-07","2021-02-08","2023-11-16","2023-11-19","2026-12-27"]};
const otcDoc={i:[0,1,2,3,4,5,6],o:[10,11,12,13,14,15,16],h:[11,12,13,14,15,16,17],l:[9,10,11,12,13,14,15],c:[10,11,12,13,14,15,16],v:[100,200,300,400,500,600,700]};
const otcFiltered=filterDocumentsAfterDelisting(otcIndex,{PACH:otcDoc,SUCE:otcDoc,TORA:otcDoc,WATP:otcDoc},[
 {id:"PACH-delist",ticker:"PACH",from:"2023-11-19",classification:"reported_final_delisting"},
 {id:"SUCE-delist",ticker:"SUCE",from:"2021-02-08",classification:"reported_final_delisting"},
 {id:"TORA-delist",ticker:"TORA",from:"2021-02-08",classification:"reported_final_delisting"},
 {id:"WATP-delist",ticker:"WATP",from:"2020-12-03",classification:"reported_final_delisting"}
]);
assert.deepEqual(otcFiltered.documents.PACH.i,[0,1,2,3,4], "PACH must retain its last EGX session and exclude first OTC/OPR session onward");
assert.deepEqual(otcFiltered.documents.SUCE.i,[0,1,2], "SUCE must retain the final pre-delisting session and exclude bars from the effective date onward");
assert.deepEqual(otcFiltered.documents.TORA.i,[0,1,2], "TORA must retain the final pre-delisting session and exclude bars from the effective date onward");
assert.deepEqual(otcFiltered.documents.WATP.i,[0], "WATP post-delisting OTC bars must be excluded");
assert.equal(otcFiltered.excludedBars,16);
assert.equal(otcDoc.i.length,7,"shared raw OTC source fixture must remain immutable");
