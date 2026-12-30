import assert from "node:assert/strict";
import { buildTickerHoldoutWalkForwardSplits } from "./ticker-holdout-validation.mjs";
const date=day=>new Date(Date.UTC(2027,0,day)).toISOString().slice(0,10);
const samples=[
 {sampleId:"A1",ticker:" aaa ",signalDate:date(1),labelEndDate:date(2)},
 {sampleId:"A2",ticker:"AAA",sector:"Banks",signalDate:date(7),labelEndDate:date(8)},
 {sampleId:"B1",ticker:"BBB",signalDate:date(1),labelEndDate:date(2)},
 {sampleId:"B2",ticker:"BBB",signalDate:date(5),labelEndDate:date(5)},
 {sampleId:"B3",ticker:"BBB",signalDate:date(7),labelEndDate:date(8)},
 {sampleId:"B4",ticker:"BBB",sector:"Banks",signalDate:date(8),labelEndDate:date(10)},
 {sampleId:"C1",ticker:"CCC",signalDate:date(1),labelEndDate:date(2)},
 {sampleId:"C2",ticker:"CCC",signalDate:date(4),labelEndDate:date(7)},
 {sampleId:"C3",ticker:"CCC",signalDate:date(7),labelEndDate:date(9)},
 {sampleId:"D1",ticker:"DDD",signalDate:date(1),labelEndDate:date(2)},
 {sampleId:"D2",ticker:"DDD",signalDate:date(5),labelEndDate:date(6)},
 {sampleId:"D3",ticker:"DDD",signalDate:date(8),labelEndDate:date(9)}
];
const folds=[{foldId:"heldout-A",trainStartDate:date(1),trainEndDate:date(5),testStartDate:date(7),testEndDate:date(9),testTickers:["AAA"]}];
const report=buildTickerHoldoutWalkForwardSplits(samples,{folds,embargoDays:1});
assert.equal(report.status,"ticker_holdout_forward_walk_forward_split_plan_research_only");
assert.equal(report.dataset.uniqueTickers,4);
assert.equal(report.summary.leakageViolations,0);
assert.equal(report.summary.tickerLeakageFolds,0);
const split=report.splits[0];
assert.deepEqual(split.testSampleIds,["A2"]);
assert.ok(!split.trainTickers.includes("AAA"),"held-out ticker must be absent from every training sample");\nassert.ok(!split.trainSampleIds.includes("A1"),"ticker case and whitespace variants must not leak into training");
assert.ok(split.trainSampleIds.includes("B1"));
assert.ok(split.purgedSampleIds.includes("C2"),"labels reaching test start must be purged");
assert.ok(split.embargoedSampleIds.includes("D2"),"labels inside the pre-test embargo must be excluded");
assert.equal(split.eligible,true);
assert.equal(split.dependenceDiagnostics.signalDateClusters.clusterCount,1);
assert.equal(split.dependenceDiagnostics.sectorClusters.clusters[0].value,"Banks");
assert.equal(report.performanceAssessment.status,"not_computed");
assert.throws(()=>buildTickerHoldoutWalkForwardSplits(samples),/folds/);
assert.throws(()=>buildTickerHoldoutWalkForwardSplits(samples,{folds:[{...folds[0],testTickers:[]}]}),/testTickers/);
assert.throws(()=>buildTickerHoldoutWalkForwardSplits(samples,{folds:[{...folds[0],testTickers:["UNKNOWN"]}]}),/unknown test tickers/);
assert.throws(()=>buildTickerHoldoutWalkForwardSplits(samples,{folds:[{...folds[0],trainEndDate:date(7)}]}),/strictly before/);
assert.throws(()=>buildTickerHoldoutWalkForwardSplits(samples,{folds:[{...folds[0],testTickers:["AAA","aaa"]}]}),/unique/);
assert.throws(()=>buildTickerHoldoutWalkForwardSplits([{sampleId:"x",signalDate:date(1),labelEndDate:date(2)}],{folds}),/requires ticker/);
assert.throws(()=>buildTickerHoldoutWalkForwardSplits([...samples,samples[0]],{folds}),/duplicate sampleId/);
assert.throws(()=>buildTickerHoldoutWalkForwardSplits(samples,{folds,embargoDays:366}),/embargoDays/);
const second=buildTickerHoldoutWalkForwardSplits(samples,{folds:[
 {foldId:"first",trainStartDate:date(1),trainEndDate:date(5),testStartDate:date(7),testEndDate:date(7),testTickers:["AAA"]},
 {foldId:"second",trainStartDate:date(1),trainEndDate:date(7),testStartDate:date(8),testEndDate:date(9),testTickers:["BBB"]}
],embargoDays:0});
assert.equal(second.summary.leakageViolations,0);
assert.ok(!second.splits[1].trainTickers.includes("BBB"));
assert.deepEqual(second.splits[0].testLabelOverlapWithLaterFolds,["A2"]);
assert.equal(second.summary.testSamplesWithLaterFoldLabelOverlap,1);
console.log("Ticker holdout walk-forward validation PASS: instrument isolation, chronology, label purging and embargo.");
