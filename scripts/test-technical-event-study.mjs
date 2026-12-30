import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
import { buildPurgedCombinatorialSplits } from "./purged-combinatorial-validation.mjs";
const context={globalThis:{},window:{}};
for(const path of ["../assets/technical-engine.js","../assets/technical-zones.js","../assets/technical-patterns.js","../assets/technical-event-study.js"])vm.runInNewContext(await readFile(new URL(path,import.meta.url),"utf8"),context);
const {EGXTechnicalEngine:engine,EGXTechnicalEventStudy:study}=context.window;
assert.ok(engine&&study);
const closes=[10,8,6,8,12,9,7,9,13,10,8,10,14,9,6,9,10,11,12];
const bars=closes.map((close,i)=>({date:new Date(Date.UTC(2026,3,1+i)).toISOString().slice(0,10),open:close,high:close+.4,low:close-.4,close,volume:1000}));
const base=engine.calculate(bars),rows=base.rows.map(r=>({...r}));
rows[10].rsi=30;rows[14].rsi=50;
const calc={rows};
const result=study.analyze(bars,calc,{horizons:[1,2,5],patternOptions:{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1}});
assert.equal(result.status,"retrospective_event_study_only");
assert.ok(result.events.some(e=>e.eventType==="potential_bullish_rsi_divergence"));
const event=result.events.find(e=>e.eventType==="potential_bullish_rsi_divergence");
assert.equal(event.confirmedDate,bars[15].date);
assert.equal(event.outcomes.find(o=>o.horizon===1).status,"measured");
assert.equal(event.outcomes.find(o=>o.horizon===2).status,"measured");
assert.equal(event.outcomes.find(o=>o.horizon===5).status,"insufficient_forward_bars");
assert.ok(result.summary.every(s=>s.sampleSize>=0));
assert.ok(result.limitations.some(x=>x.includes("retrospective outcomes")));
const breakoutEvent={type:"upside_breakout_candidate",source:"technical_breakout",direction:"up",level:10.5,breakoutDate:bars[10].date,eventDate:bars[10].date,confirmedDate:bars[10].date,zoneTouches:3};
const combined=study.analyze(bars,calc,{horizons:[1,2],additionalEvents:[breakoutEvent],patternOptions:{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1}});
const measuredBreakout=combined.events.find(e=>e.eventType==="upside_breakout_candidate");
assert.ok(measuredBreakout);
assert.equal(measuredBreakout.eventSource,"technical_breakout");
assert.equal(measuredBreakout.confirmedDate,bars[10].date);
assert.equal(measuredBreakout.outcomes.find(o=>o.horizon===1).targetDate,bars[11].date);
const executionBars=bars.map((bar,i)=>({...bar,open:bar.close+0.25}));
const executionStudy=study.analyze(executionBars,calc,{horizons:[1,2],roundTripCostBps:25,additionalEvents:[{type:"execution_timing_probe",source:"test",eventDate:bars[10].date,confirmedDate:bars[10].date}],patternOptions:{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1}});
const executionEvent=executionStudy.events.find(e=>e.eventSource==="test"&&e.eventType==="execution_timing_probe");
const oneBar=executionEvent.outcomes.find(o=>o.horizon===1);
assert.equal(oneBar.entryPrice,executionBars[11].open,"event study must enter at the next bar open, not the event close");
assert.equal(oneBar.targetDate,executionBars[11].date,"one-bar horizon exits on the entry bar close");
assert.equal(oneBar.outcomeAvailableDate,executionBars[11].date);
assert.ok(Math.abs(oneBar.forwardReturnPct-((executionBars[11].close/executionBars[11].open-1)*100))<1e-6);
assert.ok(Math.abs(oneBar.netForwardReturnPct-(oneBar.forwardReturnPct-0.25))<1e-6);
assert.ok(Number.isFinite(oneBar.mfePct)&&Number.isFinite(oneBar.maePct));
assert.equal(oneBar.roundTripCostBps,25);
const overlapStudy=study.analyze(bars,calc,{horizons:[2],additionalEvents:[
 {type:"overlap_probe",source:"test",eventDate:bars[8].date,confirmedDate:bars[8].date},
 {type:"overlap_probe",source:"test",eventDate:bars[9].date,confirmedDate:bars[9].date}
],patternOptions:{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1}});
const overlapSummary=overlapStudy.summary.find(s=>s.eventSource==="test"&&s.eventType==="overlap_probe");
assert.equal(overlapSummary.sampleSize,2);
assert.equal(overlapSummary.overlappingSampleSize,1);
assert.equal(overlapSummary.nonOverlappingSampleSize,1);
assert.ok(Number.isFinite(overlapSummary.nonOverlappingMeanReturnPct));
assert.ok(overlapSummary.nonOverlappingPositiveShareWilson95Lower>=0);
assert.ok(overlapSummary.nonOverlappingPositiveShareWilson95Upper<=1);
assert.ok(overlapSummary.nonOverlappingPositiveShareWilson95Lower<=overlapSummary.nonOverlappingPositiveShareWilson95Upper);

const sameBarStudy=study.analyze(bars,calc,{horizons:[2],additionalEvents:[
 {type:"same_bar_probe",source:"test",eventDate:bars[8].date,confirmedDate:bars[8].date,level:10.1},
 {type:"same_bar_probe",source:"test",eventDate:bars[8].date,confirmedDate:bars[8].date,level:10.2}
],patternOptions:{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1}});
const sameBarSummary=sameBarStudy.summary.find(s=>s.eventSource==="test"&&s.eventType==="same_bar_probe");
assert.equal(sameBarSummary.sampleSize,2);
assert.equal(sameBarSummary.nonOverlappingSampleSize,1,"same-bar duplicate event observations must not both count as independent windows");
assert.equal(sameBarSummary.overlappingSampleSize,1);

const crossTypeOverlapStudy=study.analyze(bars,calc,{horizons:[2],additionalEvents:[
 {type:"cross_type_alpha",source:"cross_type_test",eventDate:bars[8].date,confirmedDate:bars[8].date},
 {type:"cross_type_beta",source:"cross_type_test",eventDate:bars[9].date,confirmedDate:bars[9].date},
 {type:"cross_type_gamma",source:"cross_type_test",eventDate:bars[14].date,confirmedDate:bars[14].date}
],patternOptions:{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1}});
const crossTypeSummary=crossTypeOverlapStudy.crossEventTypeOverlapSummary.find(s=>s.horizon===2);
assert.ok(crossTypeSummary,"all-event-type overlap diagnostics must be emitted for each horizon");
assert.equal(crossTypeSummary.sampleSize,crossTypeOverlapStudy.events.filter(e=>e.outcomes.find(o=>o.horizon===2)?.status==="measured").length);
assert.ok(crossTypeSummary.crossEventTypeOverlapPairCount>=1,"overlapping observations from different event types must be counted as dependent pairs");
assert.ok(crossTypeSummary.eventsInCrossEventTypeOverlap>=2,"both observations in a cross-type overlap must be identified");
assert.ok(crossTypeSummary.nonOverlappingSampleSize<crossTypeSummary.sampleSize,"the combined non-overlap diagnostic must cover all event types, not each type in isolation");
assert.equal(crossTypeSummary.overlappingSampleSize,crossTypeSummary.sampleSize-crossTypeSummary.nonOverlappingSampleSize);
assert.ok(crossTypeOverlapStudy.limitations.some(x=>x.includes("clustered statistical inference")));

assert.throws(()=>study.analyze(bars,calc,{roundTripCostBps:-1}),/roundTripCostBps/);
assert.throws(()=>study.analyze(bars,calc,{roundTripCostBps:10000}),/roundTripCostBps/);

assert.ok(combined.summary.some(s=>s.eventSource==="technical_breakout"&&s.eventType==="upside_breakout_candidate"));
const engineEventRows=rows.map(row=>({...row}));
engineEventRows[10].upwardBreakout={date:bars[10].date,level:10.5,breakoutDate:bars[10].date,relativeVolume:2.4};
engineEventRows[11].upwardRetest={date:bars[11].date,level:10.5,breakoutDate:bars[10].date,barsSinceBreakout:1};
engineEventRows[12].failedUpwardBreakout={date:bars[12].date,level:10.5,breakoutDate:bars[10].date,barsSinceBreakout:2};
engineEventRows[13].upwardContinuation={date:bars[13].date,level:10.5,breakoutDate:bars[10].date,barsSinceBreakout:3};
const automatic=study.analyze(bars,{rows:engineEventRows},{horizons:[1],patternOptions:{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1}});
for(const [type,index] of [["upwardBreakout",10],["upwardRetest",11],["failedUpwardBreakout",12],["upwardContinuation",13]]){
 const found=automatic.events.find(e=>e.eventSource==="technical_breakout"&&e.eventType===type);
 assert.ok(found,"confirmed breakout lifecycle rows must flow into retrospective event study");
 assert.equal(found.confirmedDate,bars[index].date,"event is available on its observation date, not the earlier pivot date");
 if(type==="upwardBreakout")assert.equal(found.eventDetails.relativeVolume,2.4,"event study must retain contemporaneous relative-volume context");
}

assert.throws(()=>study.analyze(bars,calc,{additionalEvents:[{type:"bad",eventDate:"2027-01-01",confirmedDate:"2027-01-01"}]}),/within the supplied bars/);
assert.throws(()=>study.analyze(bars,calc,{additionalEvents:[{type:"bad",eventDate:"2027-01-01",confirmedDate:bars[10].date}]}),/within the supplied bars/);
assert.throws(()=>study.analyze(bars,calc,{additionalEvents:{type:"bad"}}),/array/);
assert.throws(()=>study.analyze(bars,calc,{horizons:[1,1]}),/unique/);
assert.throws(()=>study.analyze(bars,calc,{horizons:[0]}),/positive/);
assert.equal(study.analyze(bars,{rows:rows.slice(1)}).reason,"pattern_analysis_blocked");
const malformed=[...bars.slice(0,-1),{...bars.at(-1),high:1}];
assert.equal(study.analyze(malformed,calc).status,"blocked");
const short=study.analyze(bars.slice(0,16),{rows:rows.slice(0,16)},{horizons:[1,2],patternOptions:{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1}});
assert.ok(short.events.every(e=>e.outcomes.every(o=>o.horizon!==2||o.status==="insufficient_forward_bars")));
const tupleEvents=study.analyze(bars,calc,{horizons:[1],additionalEvents:[
 {source:"manual|feed",type:"cross|type",eventDate:bars[10].date,confirmedDate:bars[15].date,level:10.5},
 {source:"manual|feed",type:"cross|type",eventDate:bars[11].date,confirmedDate:bars[15].date,level:10.7}
 ]});
assert.equal(tupleEvents.events.filter(e=>e.eventSource==="manual|feed"&&e.eventType==="cross|type").length,2);
assert.equal(tupleEvents.summary.find(e=>e.eventSource==="manual|feed"&&e.eventType==="cross|type").sampleSize,2);
const shortExpected=short.events.find(e=>e.eventType==="potential_bullish_rsi_divergence");
assert.ok(shortExpected,"confirmed events with no forward horizon must remain in the event list");
assert.equal(shortExpected.outcomes.length,2);
const regimeBars=Array.from({length:110},(_,i)=>{
 const close=30+Math.sin(i/4)*1.5+i*.025,range=i<45?.18:i<80?.65:.3;
 return {date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),open:close-.04,high:close+range,low:close-range,close,volume:1000};
});
regimeBars[70].volume=3000;
regimeBars[80].volume=500;
const regimeCalc=engine.calculate(regimeBars);
const regimeEvents=[70,75,80].map((index)=>({type:"regime_probe",source:"stratification_test",eventDate:regimeBars[index].date,confirmedDate:regimeBars[index].date}));
const regimeResult=study.analyze(regimeBars,regimeCalc,{ticker:"EGXTEST",horizons:[1],additionalEvents:regimeEvents,atrRegimeLookback:40,atrRegimeMinimumHistory:20,relativeVolumeSubdued:.75,relativeVolumeElevated:1.5,patternOptions:{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1}});
const regimeRows=regimeResult.events.filter(e=>e.eventSource==="stratification_test");
assert.equal(regimeRows.length,3);
assert.ok(regimeRows.every(e=>Number.isFinite(e.eventDetails.atrPct)),"ATR% must be captured at each event");
assert.ok(regimeRows.every(e=>Number.isFinite(e.eventDetails.atrPercentile)),"ATR regime percentile requires sufficient prior same-symbol history");
assert.equal(regimeRows[0].eventDetails.relativeVolumeBucket,"elevated");
assert.equal(regimeRows[2].eventDetails.relativeVolumeBucket,"subdued");
assert.ok(regimeResult.stratifiedSummary.some(s=>s.dimension==="relativeVolumeBucket"&&s.bucket==="elevated"));
assert.ok(regimeResult.stratifiedSummary.some(s=>s.dimension==="atrRegime"));
const regimeValidationSamples=regimeResult.validationSamples.filter(s=>s.eventSource==="stratification_test"&&s.eventType==="regime_probe");
assert.equal(regimeValidationSamples.length,3,"measured event outcomes must expose label intervals for the existing purged split utility");
assert.ok(regimeValidationSamples.every(s=>s.signalDate<=s.labelEndDate));
assert.equal(new Set(regimeValidationSamples.map(s=>s.sampleId)).size,3);
assert.ok(regimeValidationSamples.every(s=>s.ticker==="EGXTEST"));
assert.ok(regimeValidationSamples.every(s=>s.sampleId.includes("EGXTEST")),"sample IDs must remain unique when event rows from different tickers are pooled");
const eventSplitPlan=buildPurgedCombinatorialSplits(regimeValidationSamples,{nGroups:3,nTestGroups:1,embargoDays:0});
assert.equal(eventSplitPlan.status,"purged_combinatorial_split_plan_research_only");
assert.equal(eventSplitPlan.dataset.sampleCount,3);
assert.equal(eventSplitPlan.summary.leakageViolations,0,"event labels must integrate with the existing purged/embargoed validation utility without interval leakage");

const prefixIndex=70;
const prefixBars=regimeBars.slice(0,prefixIndex+2),prefixCalc=engine.calculate(prefixBars);
const prefixResult=study.analyze(prefixBars,prefixCalc,{horizons:[1],additionalEvents:[regimeEvents[0]],atrRegimeLookback:40,atrRegimeMinimumHistory:20,patternOptions:{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1}});
const fullFirst=regimeRows[0].eventDetails,prefixFirst=prefixResult.events.find(e=>e.eventSource==="stratification_test").eventDetails;
assert.equal(fullFirst.atrPercentile,prefixFirst.atrPercentile,"ATR regime classification must not use future bars");
assert.equal(fullFirst.atrRegime,prefixFirst.atrRegime);
assert.throws(()=>study.analyze(regimeBars,regimeCalc,{relativeVolumeSubdued:1.5,relativeVolumeElevated:1}),/relative-volume thresholds/);
assert.throws(()=>study.analyze(regimeBars,regimeCalc,{ticker:""}),/ticker/);
assert.throws(()=>study.analyze(regimeBars,regimeCalc,{atrRegimeLookback:10,atrRegimeMinimumHistory:20}),/ATR regime history/);

assert.ok(shortExpected.outcomes.every(o=>o.status==="insufficient_forward_bars"));
const noOutcomeSummary=short.summary.find(s=>s.eventType==="potential_bullish_rsi_divergence");
assert.equal(noOutcomeSummary.nonOverlappingPositiveShareWilson95Lower,null);
assert.equal(noOutcomeSummary.nonOverlappingPositiveShareWilson95Upper,null);

const multiCloses=[10,8,6,8,12,9,5,9,13,10,4,10,14,9,3,9];
const multiBars=multiCloses.map((close,i)=>({date:new Date(Date.UTC(2026,5,1+i)).toISOString().slice(0,10),open:close,high:close+.4,low:close-.4,close,volume:1000}));
const multiBase=engine.calculate(multiBars);
const multiRows=multiBase.rows.map(r=>({...r}));
const multiLows=context.window.EGXTechnicalZones.analyze(multiBars,{leftBars:1,rightBars:1}).pivots.filter(p=>p.kind==="low");
assert.ok(multiLows.length>=4);
multiLows.forEach((p,i)=>{multiRows[p.index].rsi=20+i*10;});
const multiStudy=study.analyze(multiBars,{rows:multiRows},{horizons:[1],patternOptions:{leftBars:1,rightBars:1,minPivotSeparation:2,minPriceChangePct:.1,minRsiChange:1}});
const retainedDivergences=multiStudy.events.filter(e=>e.eventType==="potential_bullish_rsi_divergence");
assert.ok(retainedDivergences.length>=3,"Event study must retain every confirmed consecutive divergence pair, not only the latest pair");
assert.equal(new Set(retainedDivergences.map(e=>e.confirmedDate)).size,retainedDivergences.length,"Each confirmed divergence must retain its own confirmation date");
console.log("Technical event-study tests passed.");
