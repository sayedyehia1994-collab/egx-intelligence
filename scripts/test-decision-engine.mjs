import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

globalThis.window = globalThis;
await import(pathToFileURL(resolve("assets/decision-engine.js")).href);
assert.deepEqual(globalThis.EGXDecisionEngine.policy.positionDirections,["long"]);
assert.equal(globalThis.EGXDecisionEngine.policy.shortSellingEnabled,false);
assert.equal(globalThis.EGXDecisionEngine.policy.shortSellingUse,"research_only_market_regime_context");
const rows = [{ticker:"TEST",name:"Test",price:100,turnover:9000000,relvol:1.5,sma20:99,sma50:98,sma200:95,rsi:60,adx:25}];
const signals = {tickers:{TEST:{ik:{s:"up",pos:"above"},st:{d:1},va:1}}};
const levels = {tickers:{TEST:{asof:"2026-12-24",sup:[{p:99}],res:[{p:104}]}}};
const status = {session:"2026-12-24",last_attempt_status:"success",freshness:{ok:true}};
const [result] = globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status);
assert.equal(result.ticker,"TEST");
assert.equal(result.target2,102);
assert.equal(result.target3,103);
assert.equal(typeof result.score,"number");
assert.ok(result.score>=0&&result.score<=100);
assert.equal(result.modelHorizonStatus,"not_calibrated");
assert.equal(result.tradable,false,"unverified instrument identity must block trade eligibility");
assert.ok(Array.isArray(result.reasons));
assert.equal(result.horizonForecasts.find(h=>h.id==="short").range,"1–4 أسابيع","the short horizon is a time horizon, not short selling");
assert.equal(Object.hasOwn(result,"shortSignal"),false);
const shortSellingNoise={tickers:{TEST:{...signals.tickers.TEST,shortSelling:{eligible:true,signal:"short"},positionDirection:"short"}}};
const [noiseResult]=globalThis.EGXDecisionEngine.evaluate(rows,shortSellingNoise,levels,status);
assert.equal(noiseResult.score,result.score,"short-selling metadata must not affect long-only setup scoring");
assert.equal(noiseResult.tradable,result.tradable,"short-selling metadata must not create a trade");
const verifiedMaster = {instruments:[{source_ticker:"TEST",identity_status:"verified",canonical_instrument_id:"EGX:TEST"}]};
const [verifiedResult] = globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster);
assert.equal(verifiedResult.identityVerified,true);
const qualityRegistry={global:{corporateActionBasisVerified:false},tickers:{TEST:{status:"blocked",technicalStatus:"blocked",reasons:["قفزة سعرية حديثة"]}}};
const [qualityBlockedResult]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,{},qualityRegistry);
assert.equal(qualityBlockedResult.dataQualityTechnicalStatus,"blocked");
assert.equal(qualityBlockedResult.dataQualityEligible,false);
assert.ok(qualityBlockedResult.tradeEligibilityReasons.some(x=>x.includes("بوابة جودة البيانات أوقفت السهم")));
assert.equal(qualityBlockedResult.tradable,false);
const [qualityCleanResult]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,{},{
 global:{corporateActionBasisVerified:false},
 tickers:{TEST:{status:"review",technicalStatus:"pass",reasons:[]}}
});
assert.equal(qualityCleanResult.dataQualityTechnicalStatus,"pass");
assert.equal(qualityCleanResult.dataQualityEligible,false,"unverified corporate-action basis must keep the gate closed");
assert.ok(qualityCleanResult.tradeEligibilityReasons.some(x=>x.includes("الإجراءات الرأسمالية")));
assert.equal(verifiedResult.tradable,false,"verified identity alone must not open the trade gate without a validated profitable horizon model");
assert.ok(verifiedResult.tradeEligibilityReasons.includes("لا يوجد نموذج أفق زمني معاير يثبت أفضلية عائد سعري إجمالي موجب"));
assert.equal(verifiedResult.horizonForecasts.length,5);
assert.ok(verifiedResult.horizonForecasts.every(h=>h.status==="not_calibrated"&&h.probabilityPositiveReturnPct===null));


// A positive gross price-return expectancy is the required forecast gate.
const cleanQuality = {global:{corporateActionBasisVerified:true},tickers:{TEST:{status:"pass",technicalStatus:"pass",reasons:[]}}};
const grossForecast = {TEST:{swing:{status:"validated",grossExpectancyPct:0.5,stopFirstProbabilityPct:20,probabilityPositiveReturnPct:60}}};
const [grossApproved] = globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality);
assert.equal(grossApproved.horizonForecasts[0].status,"validated");
assert.equal(grossApproved.horizonForecasts[0].grossExpectancyPct,0.5);
assert.equal(grossApproved.tradable,true,"positive validated gross expectancy plus all other gates should pass");

const qualifiedNearThresholdRows = [
 {ticker:"TEST",name:"Test",price:100,turnover:9000000,relvol:1.5,sma20:99,sma50:98,sma200:99.5,rsi:60,adx:25},
 {ticker:"HIGH1",price:100,turnover:10000000,relvol:1,sma20:100,sma50:100,sma200:100,rsi:45,adx:10},
 {ticker:"HIGH2",price:100,turnover:11000000,relvol:1,sma20:100,sma50:100,sma200:100,rsi:45,adx:10}
];
const qualifiedNearThresholdSignals = {tickers:{
 TEST:{ik:{s:"up",pos:"above"}},
 HIGH1:{},HIGH2:{}
}};
const qualifiedNearThresholdLevels = {tickers:{TEST:{asof:"2026-12-24"}}};
const [qualifiedBaseline] = globalThis.EGXDecisionEngine.evaluate(
 qualifiedNearThresholdRows,qualifiedNearThresholdSignals,qualifiedNearThresholdLevels,status,
 verifiedMaster,grossForecast,cleanQuality
);
assert.equal(qualifiedBaseline.score,66,"the clean setup must sit below the 70-point trade threshold");
assert.equal(qualifiedBaseline.evidence,100);
assert.equal(qualifiedBaseline.risks.length,0);
assert.equal(qualifiedBaseline.dataQualityEligible,true);
assert.equal(qualifiedBaseline.identityVerified,true);
assert.equal(qualifiedBaseline.horizonForecasts[0].status,"validated");
assert.equal(qualifiedBaseline.tradable,false,"a qualified 66-point setup must remain blocked below threshold");
const injectedShortSellingSignals = {tickers:{
 ...qualifiedNearThresholdSignals.tickers,
 TEST:{...qualifiedNearThresholdSignals.tickers.TEST,shortSelling:{eligible:true,signal:"short"},positionDirection:"short"}
}};
const [qualifiedWithShortNoise] = globalThis.EGXDecisionEngine.evaluate(
 qualifiedNearThresholdRows,injectedShortSellingSignals,qualifiedNearThresholdLevels,status,
 verifiedMaster,grossForecast,cleanQuality
);
assert.equal(qualifiedWithShortNoise.score,qualifiedBaseline.score,
 "short-selling metadata must not add points to an otherwise qualified setup");
assert.equal(qualifiedWithShortNoise.tradable,qualifiedBaseline.tradable,
 "short-selling metadata must not turn a blocked setup into an eligible trade");
assert.equal(Object.hasOwn(qualifiedWithShortNoise,"shortSignal"),false);

// A net-only legacy field must not silently satisfy the explicitly gross-return gate.
const netOnlyForecast = {TEST:{swing:{status:"validated",netExpectancyPct:0.5,stopFirstProbabilityPct:20,probabilityPositiveReturnPct:60}}};
const [netOnlyBlocked] = globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,netOnlyForecast,cleanQuality);
assert.equal(netOnlyBlocked.horizonForecasts[0].status,"not_calibrated");
assert.equal(netOnlyBlocked.tradable,false);

console.log("Decision engine contract PASS: explainable score, multi-horizon forecast separation, and profit-first conservative trade gate.");
