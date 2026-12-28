import assert from "node:assert/strict";
import { buildTechnicalFactorStudy, buildTemporalPermutationPreflight, runTemporalBlockPermutation, clusterBootstrap, twoWayBlockBootstrap } from "./technical-factor-lab.mjs";

const dates=[];
for(let year=2019;year<=2026;year++){
  for(let k=0;k<130;k++){
    const day=Math.floor(k*365/130);
    dates.push(new Date(Date.UTC(year,0,1+day)).toISOString().slice(0,10));
  }
}
const docs={};
for(const ticker of ["AAA","BBB"]){
  const doc={i:[],h:[],l:[],c:[],v:[]};
  let ix=0;
  for(let year=2019;year<=2026;year++){
    for(let k=0;k<130;k++){
      const close=100+(year-2019)*3+k*.03+(ticker==="BBB"?5:0);
      doc.i.push(ix++);doc.h.push(close+1);doc.l.push(close-1);doc.c.push(close);doc.v.push(100+(k%10));
    }
  }
  docs[ticker]=doc;
}
const index={asof:dates.at(-1),dates,tickers:["AAA","BBB"]};
const exclusions={events:[
  {ticker:"AAA",from:"2025-01-01",to:"2025-01-31",classification:"confirmed_extreme_market_move_risk_window"},
  {ticker:"AAA",from:"2025-02-01",to:"2025-02-28",classification:"inactive_market_mandatory_delisting_process"},
  {ticker:"AAA",from:"2025-03-01",to:"2025-03-31",classification:"special_trading_mechanism_review"},
  {ticker:"BBB",from:"2024-10-01",to:"2026-12-31",classification:"reported_final_delisting"}
]};
const report=buildTechnicalFactorStudy(index,docs,exclusions,{bootstrapReplicates:50,minBootstrapClusters:2,dateBootstrapReplicates:50,minDateBootstrapTickers:2,minDateBlocks:2});
assert.equal(report.status,"exploratory_multihorizon_factor_study_not_validated");
assert.equal(report.audit.tickersExpected,2);
assert.equal(report.audit.usableTickers,2);
assert.ok(report.audit.observations>0);
assert.equal(report.protocol.productionEligibility,"always false");
assert.equal(report.temporalBlockPermutation.status,"retrospective_diagnostic_only_not_independent_validation");
assert.equal(report.temporalBlockPermutation.tests,0);
assert.equal(report.temporalBlockPermutation.unavailableTests,66);
assert.ok(report.temporalBlockPermutation.results.every(x=>!x.available&&x.empiricalTwoSidedP===undefined));
assert.ok(report.protocol.horizonsTickerTradedBars.includes(250));
assert.ok(report.results.some(r=>r.horizonTickerBars===5&&r.feature==="rsi14"));
const five=report.results.find(r=>r.horizonTickerBars===5&&r.feature==="rsi14");
assert.ok(five.training.overall.n>0);
assert.ok(five.validation.overall.n>0);
assert.ok(five.holdout.overall.n>0);
assert.ok(five.holdoutNonOverlapping.overall.n>0);
assert.ok(report.audit.hardExcludedPaths["5"]>0);
assert.equal(report.exclusions.hardEvents,3);
const finalDelistingOnly=buildTechnicalFactorStudy(index,docs,{events:exclusions.events.filter(e=>e.classification==="reported_final_delisting")},{bootstrapReplicates:50,minBootstrapClusters:2,dateBootstrapReplicates:50,minDateBootstrapTickers:2,minDateBlocks:2});
assert.ok(report.audit.hardExcludedPaths["5"]>finalDelistingOnly.audit.hardExcludedPaths["5"],
 "inactive-market and special-trading feature/path windows must add hard exclusions");
assert.ok(report.audit.hardLookbackExcludedPaths["5"]>0,
  "hard-regime windows must exclude technical observations whose 200-bar feature lookback overlaps the regime");
assert.ok(report.audit.hardLookbackFeatureRowsMasked>0,
  "quarantined lookback feature values must be masked so temporal permutations cannot reuse them");
assert.equal(report.exclusions.hardEvents,3);
const finalDelistingOnly=buildTechnicalFactorStudy(index,docs,{events:exclusions.events.filter(e=>e.classification==="reported_final_delisting")},{bootstrapReplicates:50,minBootstrapClusters:2,dateBootstrapReplicates:50,minDateBootstrapTickers:2,minDateBlocks:2});
assert.ok(report.audit.hardExcludedPaths["5"]>finalDelistingOnly.audit.hardExcludedPaths["5"],
  "inactive-market and special-trading regime windows must add hard-excluded paths");
assert.ok(report.audit.eventQuarantinedPaths["5"]>0);
assert.ok(five.holdoutEventQuarantined.overall.n<=five.holdout.overall.n);
const rv=report.results.find(r=>r.horizonTickerBars===5&&r.feature==="relativeVolume30");
assert.equal(rv.holdoutTickerClusterBootstrap.available,true);
assert.ok(rv.holdoutTickerClusterBootstrap.clusters>=2);
assert.equal(rv.holdoutTickerClusterBootstrap.replicates,50);
assert.ok(rv.holdoutTickerClusterBootstrap.ci95LowerPct<=rv.holdoutTickerClusterBootstrap.ci95UpperPct);
assert.equal(rv.holdoutTwoWayBlockBootstrap.available,true);
assert.ok(rv.holdoutTwoWayBlockBootstrap.tickerClusters>=2);
assert.ok(rv.holdoutTwoWayBlockBootstrap.dateBlocks>=2);
assert.equal(rv.holdoutTwoWayBlockBootstrap.replicates,50);
assert.equal(rv.holdoutEventQuarantinedTwoWayBlockBootstrap.available,true);
assert.ok(rv.holdoutEventQuarantinedTwoWayBlockBootstrap.tickerClusters>=2);
assert.ok(rv.holdoutEventQuarantinedTwoWayBlockBootstrap.dateBlocks>=2);
assert.equal(rv.holdoutEventQuarantinedTwoWayBlockBootstrap.replicates,50);
assert.ok(Number.isFinite(rv.holdoutEventQuarantinedTwoWayBlockBootstrap.pValue));
assert.ok(Number.isFinite(rv.holdoutEventQuarantinedTwoWayBlockBootstrap.qValue));
assert.ok(report.eventQuarantinedTwoWayBlockBootstrap.tests>0);
assert.equal(report.eventQuarantinedTwoWayBlockBootstrap.results.length,66);
assert.ok(report.eventQuarantinedTwoWayBlockBootstrap.unavailableTests>=0);
assert.ok(Number.isFinite(rv.holdoutTwoWayBlockBootstrap.pValue)&&rv.holdoutTwoWayBlockBootstrap.pValue>=0&&rv.holdoutTwoWayBlockBootstrap.pValue<=1);
assert.ok(Number.isFinite(rv.holdoutTwoWayBlockBootstrap.qValue)&&rv.holdoutTwoWayBlockBootstrap.qValue>=0&&rv.holdoutTwoWayBlockBootstrap.qValue<=1);
assert.ok(report.multipleTesting.tests>0);
assert.deepEqual(rv.holdoutBlockLengthSensitivity.map(x=>x.blockLengthSessions),[10,40]);
assert.ok(rv.holdoutBlockLengthSensitivity.every(x=>x.available));
assert.ok(report.results.every(r=>r.holdoutBlockLengthSensitivity.length===2));
assert.deepEqual(report.protocol.twoWayBlockBootstrap.sensitivityBlockLengths,[10,40]);
assert.equal(report.protocol.twoWayBlockBootstrap.sensitivityFeatures,"all_features");
assert.deepEqual(report.protocol.twoWayBlockBootstrap.sensitivityHorizons,[1,5,20,60,120,250]);

// Single-tail tickers must remain in the bootstrap population; aggregate replicates
// without both tails are discarded rather than silently changing the target cohort.
const tailIndices=[0,1,2,3],tailFeatures=[0,0,10,10],tailReturns=[1,2,4,5],tailTickers=[0,1,2,3],tailSessions=[0,1,0,1],tailCuts=[2,4,6,8];
const tailCluster=clusterBootstrap(tailIndices,tailFeatures,tailReturns,tailCuts,tailTickers,{replicates:500,minClusters:4,seed:77});
assert.equal(tailCluster.available,true);
assert.equal(tailCluster.clusters,4);
assert.equal(tailCluster.lowTailClusters,2);
assert.equal(tailCluster.highTailClusters,2);
const tailTwoWay=twoWayBlockBootstrap(tailIndices,tailFeatures,tailReturns,tailCuts,tailTickers,tailSessions,{blockLength:1,replicates:500,minTickers:4,minBlocks:2,holdoutStartIndex:0,seed:77});
assert.equal(tailTwoWay.available,true);
assert.equal(tailTwoWay.tickerClusters,4);
assert.equal(tailTwoWay.lowTailTickerClusters,2);
assert.equal(tailTwoWay.highTailTickerClusters,2);
const fiveRsi=report.results.find(r=>r.horizonTickerBars===5&&r.feature==="rsi14");
assert.deepEqual(fiveRsi.holdoutBlockLengthSensitivity.map(x=>x.blockLengthSessions),[10,40]);
assert.ok(report.rankingByHorizon["5"].length>0);
assert.equal(report.crossHorizonStability.length,report.protocol.features.length);
const rsiStability=report.crossHorizonStability.find(item=>item.feature==="rsi14");
assert.equal(rsiStability.horizonsAvailable,report.protocol.horizonsTickerTradedBars.length);
assert.equal(rsiStability.validationHorizonsAvailable,rsiStability.byHorizon.filter(item=>Number.isFinite(item.validationSpreadPct)).length);
assert.equal(rsiStability.holdoutHorizonsAvailable,rsiStability.byHorizon.filter(item=>Number.isFinite(item.holdoutSpreadPct)).length);
assert.equal(rsiStability.eventQuarantinedHorizonsAvailable,rsiStability.byHorizon.filter(item=>Number.isFinite(item.eventQuarantinedSpreadPct)).length);
assert.ok(rsiStability.positiveValidationHorizons<=rsiStability.validationHorizonsAvailable);
assert.ok(rsiStability.positiveHoldoutHorizons<=rsiStability.holdoutHorizonsAvailable);
assert.ok(rsiStability.positiveEventQuarantinedHorizons<=rsiStability.eventQuarantinedHorizonsAvailable);
assert.deepEqual(rsiStability.byHorizon.map(item=>item.horizonTickerBars),report.protocol.horizonsTickerTradedBars);
assert.ok(rsiStability.primaryFdrPassHorizons<=rsiStability.horizonsAvailable);
assert.ok(rsiStability.eventQuarantinedFdrPassHorizons<=rsiStability.horizonsAvailable);
assert.ok(rsiStability.byHorizon.every(item=>item.primaryTwoWayQValue===null||Number.isFinite(item.primaryTwoWayQValue)));
assert.ok(report.limitations.some(x=>x.includes("survivorship bias")));
// Exact-session common-support preflight: one missing source feature value
// removes that ticker/offset from every target block, not just the missing date.
const supportDates=[];
for(let year=2024;year<=2026;year++){
  for(let k=0;k<200;k++)supportDates.push(`${year}-${String(Math.floor(k/28)+1).padStart(2,"0")}-${String((k%28)+1).padStart(2,"0")}`);
}
const supportColumns={year:[],tickerId:[],sessionIndex:[],features:{probe:[]},returns:{1:[]},exitYears:{1:[]},hardPath:{1:[]}};
for(let ticker=0;ticker<20;ticker++){
  for(let session=0;session<supportDates.length;session++){
    const year=Number(supportDates[session].slice(0,4));
    supportColumns.year.push(year);
    supportColumns.tickerId.push(ticker);
    supportColumns.sessionIndex.push(session);
    supportColumns.features.probe.push(ticker===0&&year===2024&&session===3?NaN:ticker+session/1000);
    supportColumns.returns[1].push(1);
    supportColumns.exitYears[1].push(year);
    supportColumns.hardPath[1].push(0);
  }
}
const supportIndex={dates:supportDates};
const support=buildTemporalPermutationPreflight(supportIndex,supportColumns,{horizons:[1],years:[2024,2025,2026]});
assert.equal(support.status,"preflight_only_no_permutations_run");
assert.equal(support.results.length,3);
const support2024=support.results.find(x=>x.year===2024);
assert.equal(support2024.completeBlocks,10);
assert.equal(support2024.rawEligibleObservations,4000);
assert.equal(support2024.commonSupportObservations,3990);
assert.equal(support2024.retentionPct,99.75);
assert.equal(support2024.supportedTickers,20);
assert.equal(support2024.available,true);
const tooFewBlocks=buildTemporalPermutationPreflight(supportIndex,supportColumns,{horizons:[1],years:[2024],minimumBlocks:11});
assert.equal(tooFewBlocks.results[0].available,false);
assert.ok(tooFewBlocks.results[0].unavailableReasons.includes("insufficient_complete_blocks"));
// Shared-block permutation placebo: aligned feature/return blocks should be
// unusual under displacement; an orthogonal feature/return pattern should not.
const permutationDates=Array.from({length:160},(_,i)=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10));
const permutationColumns={year:[],tickerId:[],sessionIndex:[],features:{aligned:[],orthogonal:[]},returns:{1:[]},exitYears:{1:[]},hardPath:{1:[]}};
const alignedBlockValues=[0,0,0,0,10,10,10,10];
const orthogonalBlockValues=[10,10,0,0,10,10,0,0];
for(let ticker=0;ticker<20;ticker++){
  for(let session=0;session<permutationDates.length;session++){
    const block=Math.floor(session/20);
    const year=2024;
    permutationColumns.year.push(year);
    permutationColumns.tickerId.push(ticker);
    permutationColumns.sessionIndex.push(session);
    permutationColumns.features.aligned.push(alignedBlockValues[block]);
    permutationColumns.features.orthogonal.push(orthogonalBlockValues[block]);
    const returnSign=block<4?-1:1;
    permutationColumns.returns[1].push(returnSign);
    permutationColumns.exitYears[1].push(year);
    permutationColumns.hardPath[1].push(0);
  }
}
const permutationIndex={dates:permutationDates,tickers:Array.from({length:20},(_,i)=>"T"+String(i).padStart(2,"0"))};
const permutationPreflight=buildTemporalPermutationPreflight(permutationIndex,permutationColumns,{
  horizons:[1],years:[2024],minimumBlocks:8,minimumTickers:20,minimumRetentionPct:80,includeSupportRows:true
});
const alignedResult=runTemporalBlockPermutation(permutationIndex,permutationColumns,"aligned",1,[2,4,6,8],{
  years:[2024],preflightResults:permutationPreflight.results.filter(x=>x.feature==="aligned"),replicates:5000,seed:12345
});
assert.equal(alignedResult.available,true);
assert.equal(alignedResult.replicates,5000);
assert.equal(alignedResult.uniquePermutationsByYear[2024],5000);
assert.equal(alignedResult.observedSpreadPct,2);
assert.ok(alignedResult.empiricalTwoSidedP<0.05);
assert.ok(alignedResult.equalTailTwoSidedP<0.05);
assert.ok(Number.isFinite(alignedResult.equalTailQValue)===false);
const alignedRepeat=runTemporalBlockPermutation(permutationIndex,permutationColumns,"aligned",1,[2,4,6,8],{
  years:[2024],preflightResults:permutationPreflight.results.filter(x=>x.feature==="aligned"),replicates:5000,seed:12345
});
assert.equal(alignedRepeat.permutationPlanDigest,alignedResult.permutationPlanDigest);
assert.equal(alignedRepeat.empiricalTwoSidedP,alignedResult.empiricalTwoSidedP);
assert.equal(alignedRepeat.equalTailTwoSidedP,alignedResult.equalTailTwoSidedP);
const orthogonalResult=runTemporalBlockPermutation(permutationIndex,permutationColumns,"orthogonal",1,[2,4,6,8],{
  years:[2024],preflightResults:permutationPreflight.results.filter(x=>x.feature==="orthogonal"),replicates:5000,seed:12345
});
assert.equal(orthogonalResult.available,true);
assert.equal(orthogonalResult.observedSpreadPct,0);
assert.equal(orthogonalResult.empiricalTwoSidedP,1);
assert.equal(orthogonalResult.equalTailTwoSidedP,1);
assert.equal(orthogonalResult.permutationPlanDigest,alignedResult.permutationPlanDigest);
console.log("Multi-horizon technical factor lab contract PASS.");
