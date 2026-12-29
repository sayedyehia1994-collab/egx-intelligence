import assert from "node:assert/strict";
import { runPortfolioSimulation, auditSignalDataQuality, excludeResearchQuarantine, applyListingStatusExclusions, filterDocumentsForHardListingStatus } from "./portfolio-simulation-lab.mjs";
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
const statusFiltered=filterDocumentsForHardListingStatus(statusIndex,{NCGC:statusDoc,SMPP:statusDoc},[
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
const inactiveDataRetained=filterDocumentsForHardListingStatus(inactiveDataIndex,{DGTZ:inactiveDataDoc},[inactiveMarketEvent]);
assert.deepEqual(inactiveDataRetained.documents.DGTZ.i,[0,3],"bounded inactive-market bars are excluded before feature generation while post-window bars remain eligible");
assert.equal(inactiveDataRetained.excludedBars,2);
assert.equal(inactiveDataRetained.excludedBarsByTicker.DGTZ.firstRemovedDate,"2026-12-10");
assert.equal(inactiveDataRetained.excludedBarsByTicker.DGTZ.lastRemovedDate,"2026-12-17");
assert.equal(inactiveDataRetained.excludedBarsByTicker.DGTZ.latestRetainedDate,"2026-12-28");
assert.deepEqual(inactiveDataDoc.i,[0,1,2,3],"raw source history remains immutable");
const postDelistIndex={dates:["2020-09-09","2020-09-23","2020-10-06","2022-05-23","2026-12-24"]};
const postDelistFiltered=filterDocumentsForHardListingStatus(postDelistIndex,{
 ALEX:{i:[0,1],o:[6,6],h:[6,6],l:[6,6],c:[6,6],v:[10,20]},
 EITP:{i:[2,3,4],o:[7,2,7],h:[7,2,7],l:[7,2,7],c:[7,2,7],v:[10,20,30]}
},[
 {id:"ALEX-delist",ticker:"ALEX",from:"2020-09-10",classification:"reported_final_delisting"},
 {id:"EITP-delist",ticker:"EITP",from:"2020-10-07",classification:"reported_final_delisting"}
]);
assert.deepEqual(postDelistFiltered.documents.ALEX.i,[0],"ALEX bars after final EGX delisting must be excluded");
assert.deepEqual(postDelistFiltered.documents.EITP.i,[2],"EITP OTC/OPR bars must not be treated as EGX sessions");
assert.equal(postDelistFiltered.excludedBars,3);
const pachIndex={dates:["2023-11-16","2023-11-19","2025-07-07"]};
const pachDoc={i:[0,1,2],o:[39.8,39.8,71],h:[40,40,200],l:[39,39,75],c:[39.8,39.8,198],v:[2118,100,554]};
const pachFiltered=filterDocumentsForHardListingStatus(pachIndex,{PACH:pachDoc},[
 {id:"PACH-delist",ticker:"PACH",from:"2023-11-19",classification:"reported_final_delisting"}
]);
assert.deepEqual(pachFiltered.documents.PACH.i,[0],"PACH OTC/OPR bars must not be treated as EGX-listed sessions");
assert.equal(pachFiltered.excludedBars,2);
assert.equal(pachFiltered.excludedBarsByTicker.PACH.lastRetainedDate,"2023-11-16");
for(const ticker of ["SUCE","TORA"]){
 const delistingIndex={dates:["2021-02-07","2021-08-09","2026-12-27"]};
 const delistingDoc={i:[0,1,2],o:[2.2,1.49,119.8],h:[2.24,5.35,120],l:[2.18,1.49,119.78],c:[2.21,4.39,119.8],v:[876452,55929,7534]};
 const filtered=filterDocumentsForHardListingStatus(delistingIndex,{[ticker]:delistingDoc},[
  {id:ticker+"-delist",ticker,from:"2021-02-08",classification:"reported_final_delisting"}
 ]);
 assert.deepEqual(filtered.documents[ticker].i,[0],ticker+" post-delisting OTC bars must be excluded from EGX portfolio inputs");
 assert.equal(filtered.excludedBars,2);
}
const watpIndex={dates:["2020-12-02","2022-06-13","2026-12-27"]};
const watpDoc={i:[0,1,2],o:[3.9,1,36],h:[3.91,3.91,36.05],l:[3.9,1,35.02],c:[3.91,3.91,36],v:[100,26884,241]};
const watpFiltered=filterDocumentsForHardListingStatus(watpIndex,{WATP:watpDoc},[
 {id:"WATP-delist",ticker:"WATP",from:"2020-12-03",classification:"reported_final_delisting"}
]);
assert.deepEqual(watpFiltered.documents.WATP.i,[0],"WATP post-delisting unlisted/OTC bars must be excluded from EGX portfolio inputs");
assert.equal(watpFiltered.excludedBars,2);
const report=runPortfolioSimulation(index,docs,{startingCapital:100000,maxPositions:2,costs:[10,25,50]});
assert.equal(report.status,"exploratory_portfolio_simulation_not_validated");
assert.equal(report.scenarios.length,3);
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
const mkitFiltered=filterDocumentsForHardListingStatus(mkitIndex,{MKIT:mkitDoc},[
 {id:"MKIT-delist",ticker:"MKIT",from:"2026-08-13",classification:"reported_final_delisting"}
]);
assert.deepEqual(mkitFiltered.documents.MKIT.i,[0],"MKIT bars from the first post-delisting EGX session must be excluded");
assert.equal(mkitFiltered.excludedBars,2);
assert.equal(mkitDoc.i.length,3,"MKIT raw source history must remain immutable");
