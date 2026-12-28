import assert from "node:assert/strict";
import { buildObservations, runFactorStudy } from "./factor-discovery-lab.mjs";
const bars=[];for(let i=0;i<280;i++){const c=100+i*.2+Math.sin(i/5);bars.push({date:new Date(Date.UTC(2019,0,1+i)).toISOString().slice(0,10),open:c-.1,high:c+1,low:c-1,close:c,volume:1000+i});}
const dates=bars.map(x=>x.date),index={dates,asof:dates.at(-1),tickers:["T"]};
const doc={i:bars.map((_,i)=>i),o:bars.map(x=>x.open),h:bars.map(x=>x.high),l:bars.map(x=>x.low),c:bars.map(x=>x.close),v:bars.map(x=>x.volume)};
const built=buildObservations(index,{T:doc});
const hardRegimeExclusions={events:[{id:"T-inactive-regime",ticker:"T",from:bars[230].date,to:bars[230].date,classification:"inactive_market_mandatory_delisting_process"}]};
const hardRegimeBuilt=buildObservations(index,{T:doc},{exclusions:hardRegimeExclusions});
assert.equal(hardRegimeBuilt.audit.hardRegimeEventsLoaded,1);
assert.ok(hardRegimeBuilt.audit.hardRegimeExcludedObservations>0);
assert.ok(hardRegimeBuilt.rows.every(row=>!(row.date<=bars[230].date&&row.exitDate>=bars[230].date)),
 "forward observations overlapping an inactive-market regime must be excluded");

assert.ok(built.rows.length>0);
assert.equal(built.rows[0].entryDate,bars[201].date);
assert.equal(built.rows[0].exitDate,bars[206].date);
assert.equal(built.rows[0].lookbackQuality.core20BarWindow.calendarSpanDays,20);
assert.equal(built.rows[0].lookbackQuality.core20BarWindow.maxInterbarGapDays,1);
assert.equal(built.audit.featureLookbackQuality.core20BarWindow.observationsWithInterbarGapOver5Days,0);
assert.equal(built.audit.featureLookbackQuality.policy,"hard_regime_200_bar_feature_lookback_and_signal_to_exit_paths_excluded");
const hardRegimeEvents={events:[
 {ticker:"T",classification:"reported_final_delisting",from:bars[230].date,to:bars[235].date},
 {ticker:"T",classification:"special_trading_mechanism_review",from:bars[232].date,to:bars[233].date},
 {ticker:"OTHER",classification:"inactive_market_mandatory_delisting_process",from:bars[230].date,to:bars[235].date}
]};
const quarantined=buildObservations(index,{T:doc},{exclusions:hardRegimeEvents});
assert.equal(quarantined.audit.hardRegimeEventsLoaded,3);
assert.equal(quarantined.audit.hardRegimeExcludedObservations,50,
 "overlapping hard-regime windows must exclude each signal-to-exit path once");
assert.equal(quarantined.audit.observations,built.rows.length-50);
assert.ok(quarantined.rows.every(row=>
 !(bars[Math.max(0,row.signalIndex-199)].date<=bars[235].date&&row.exitDate>=bars[230].date)
));
const quarantinedReport=runFactorStudy(index,{T:doc},{exclusions:hardRegimeEvents});
assert.equal(quarantinedReport.dataset.audit.hardRegimeExcludedObservations,50);
assert.equal(quarantinedReport.dataset.audit.observations,quarantined.rows.length);
assert.deepEqual(quarantinedReport.protocol.hardRegimeExclusionClassifications,[
 "inactive_market_mandatory_delisting_process","reported_final_delisting","special_trading_mechanism_review"
]);
assert.ok(quarantinedReport.protocol.hardRegimeExclusionPath.includes("200-bar feature-lookback"));
assert.ok(quarantinedReport.protocol.hardRegimeExclusionPath.includes("exit interval"));

const sparseBars=Array.from({length:280},(_,i)=>{const c=100+i*.2;return {date:new Date(Date.UTC(2019,0,1+i*10)).toISOString().slice(0,10),open:c,high:c+1,low:c-1,close:c,volume:1000+i};});
const sparseIndex={dates:sparseBars.map(x=>x.date),asof:sparseBars.at(-1).date,tickers:["SPARSE"]};
const sparseDoc={i:sparseBars.map((_,i)=>i),o:sparseBars.map(x=>x.open),h:sparseBars.map(x=>x.high),l:sparseBars.map(x=>x.low),c:sparseBars.map(x=>x.close),v:sparseBars.map(x=>x.volume)};
const sparse=buildObservations(sparseIndex,{SPARSE:sparseDoc});
assert.equal(sparse.rows[0].lookbackQuality.core20BarWindow.maxInterbarGapDays,10);
assert.equal(sparse.rows[0].lookbackQuality.core20BarWindow.calendarSpanDays,200);
assert.equal(sparse.rows[0].lookbackQuality.sma200BarWindow.windowBars,200);
assert.equal(sparse.rows[0].lookbackQuality.sma200BarWindow.calendarSpanDays,1990);
assert.ok(sparse.audit.featureLookbackQuality.core20BarWindow.observationsWithInterbarGapOver5Days>0);
const empty=buildObservations({dates:[],asof:null,tickers:["MISSING"]},{});
assert.equal(empty.audit.featureLookbackQuality.observations,0);
assert.equal(empty.audit.featureLookbackQuality.core20BarWindow.calendarSpanDays.p50,null);
const report=runFactorStudy(index,{T:doc},{exclusions:hardRegimeExclusions});
assert.equal(report.status,"exploratory_factor_discovery_not_validated");
assert.equal(report.factors.length,12);
assert.ok(Number.isInteger(report.baseline.holdoutNonOverlapping.n));
assert.ok(report.factors.every(x=>Number.isInteger(x.holdoutNonOverlapping.overall.n)));
assert.equal(report.ranking.length,12);
assert.equal(report.protocol.developmentYears,"2019-2022");
assert.equal(report.protocol.validationYear,2023);
assert.equal(report.protocol.previouslyViewedDiagnosticYears,"2024-2026");
assert.equal(report.protocol.untouchedHoldoutAvailable,false);
assert.ok(report.protocol.binning.includes("previously viewed retrospective diagnostics"));
assert.equal(report.dataset.audit.observations,hardRegimeBuilt.rows.length);
assert.equal(report.dataset.audit.hardRegimeEventsLoaded,1);
assert.ok(report.dataset.audit.hardRegimeExcludedObservations>0);
console.log("Factor discovery lab PASS: forward-only labels, frozen train cutoffs, and separated chronological samples.");
