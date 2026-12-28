import assert from "node:assert/strict";
import { buildTechnicalFactorStudy, clusterBootstrap, twoWayBlockBootstrap } from "./technical-factor-lab.mjs";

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
  {ticker:"BBB",from:"2024-10-01",to:"2026-12-31",classification:"reported_final_delisting"}
]};
const report=buildTechnicalFactorStudy(index,docs,exclusions,{bootstrapReplicates:50,minBootstrapClusters:2,dateBootstrapReplicates:50,minDateBootstrapTickers:2,minDateBlocks:2});
assert.equal(report.status,"exploratory_multihorizon_factor_study_not_validated");
assert.equal(report.audit.tickersExpected,2);
assert.equal(report.audit.usableTickers,2);
assert.ok(report.audit.observations>0);
assert.equal(report.protocol.productionEligibility,"always false");
assert.ok(report.protocol.horizonsTickerTradedBars.includes(250));
assert.ok(report.results.some(r=>r.horizonTickerBars===5&&r.feature==="rsi14"));
const five=report.results.find(r=>r.horizonTickerBars===5&&r.feature==="rsi14");
assert.ok(five.training.overall.n>0);
assert.ok(five.validation.overall.n>0);
assert.ok(five.holdout.overall.n>0);
assert.ok(five.holdoutNonOverlapping.overall.n>0);
assert.ok(report.audit.hardExcludedPaths["5"]>0);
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
assert.ok(report.limitations.some(x=>x.includes("survivorship bias")));
console.log("Multi-horizon technical factor lab contract PASS.");
