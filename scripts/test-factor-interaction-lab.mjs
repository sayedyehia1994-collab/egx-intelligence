import assert from "node:assert/strict";
import { runFactorInteractionStudy } from "./factor-interaction-lab.mjs";
const bars=[];
for(let i=0;i<2200;i++){
 const date=new Date(Date.UTC(2019,0,1+i+Math.floor(i/100)*10)).toISOString().slice(0,10);
 const c=100+i*.025+Math.sin(i/7)*2+Math.sin(i/31);
 const volume=1000+((i*37)%700)+(i%9)*100;
 bars.push({date,open:c-.1,high:c+1,low:c-1,close:c,volume});
}
const dates=bars.map(x=>x.date);
const index={dates,asof:dates.at(-1),tickers:["T"]};
const doc={i:bars.map((_,i)=>i),o:bars.map(x=>x.open),h:bars.map(x=>x.high),l:bars.map(x=>x.low),c:bars.map(x=>x.close),v:bars.map(x=>x.volume)};
const report=runFactorInteractionStudy(index,{T:doc},{minCellN:1});
assert.equal(report.status,"exploratory_factor_interaction_diagnostics_not_validated");
assert.equal(report.pairs.length,5);
assert.equal(report.protocol.developmentYears,"2019-2022");
assert.equal(report.protocol.validationYear,2023);
assert.equal(report.protocol.previouslyViewedDiagnosticYears,"2024-2026");
assert.ok(report.pairs.every(p=>p.trainingCutoffs&&p.validation.cells.length===25&&p.previouslyViewedHoldoutDiagnostic.cells.length===25));
assert.ok(report.validationResearchRanking.every((x,i)=>x.rank===i+1));
assert.ok(report.limitations.some(x=>x.includes("not an untouched holdout")));
assert.equal(report.freshnessSensitivity.length,3);
const strict=report.freshnessSensitivity.find(x=>x.gate.id==="strict_35d_7d_gap");
const relaxed=report.freshnessSensitivity.find(x=>x.gate.id==="relaxed_60d_20d_gap");
assert.equal(strict.pairs.length,5);
assert.ok(strict.sampleCounts.training.fresh<relaxed.sampleCounts.training.fresh);
assert.ok(strict.sampleCounts.validation.fresh<relaxed.sampleCounts.validation.fresh);
assert.ok(strict.pairs.every(pair=>pair.trainingCutoffs&&pair.validation.cells.length===25&&pair.previouslyViewedHoldoutDiagnostic.cells.length===25));
assert.ok(report.limitations.some(x=>x.includes("freshness-gate results are sensitivity diagnostics")));

assert.equal(report.freshnessRankStability.gates.length,3);
assert.equal(report.freshnessRankStability.baselineWinner?.factors.length,2);
for(const gate of report.freshnessRankStability.gates){
 assert.equal(gate.eligiblePairCount,gate.rankedPairs.length);
 assert.ok(gate.rankAgreement.comparedPairCount>=0&&gate.rankAgreement.comparedPairCount<=gate.eligiblePairCount);
 if(gate.rankAgreement.comparedPairCount>=2){
  assert.ok(gate.rankAgreement.spearmanRho>=-1&&gate.rankAgreement.spearmanRho<=1);
  assert.ok(gate.rankAgreement.kendallTau>=-1&&gate.rankAgreement.kendallTau<=1);
 }else{
  assert.equal(gate.rankAgreement.spearmanRho,null);
  assert.equal(gate.rankAgreement.kendallTau,null);
 }
 assert.ok(gate.rankedPairs.every((pair,i)=>pair.rank===i+1));
 const baselineRank=gate.baselineWinnerFactors
  ?gate.rankedPairs.find(pair=>pair.factors.join("|")===gate.baselineWinnerFactors.join("|"))?.rank??null:null;
 assert.equal(gate.baselineWinnerFreshRank,baselineRank);
 assert.equal(gate.winnerChanged,
  gate.baselineWinnerFactors&&gate.freshWinnerFactors
   ?gate.baselineWinnerFactors.join("|")!==gate.freshWinnerFactors.join("|"):null);
}
assert.ok(report.limitations.some(x=>x.includes("Spearman/Kendall rank agreement")));

console.log("Factor interaction lab PASS: frozen cutoffs, validation-only ranking, non-independent diagnostic period and calendar-freshness sensitivities.");
