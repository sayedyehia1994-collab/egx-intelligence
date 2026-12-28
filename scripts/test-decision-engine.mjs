import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

globalThis.window = globalThis;
await import(pathToFileURL(resolve("assets/decision-engine.js")).href);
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
assert.equal(grossApproved.tradable,false,"a technical/forecast pass must still be blocked without source-backed fundamental evidence");
assert.equal(grossApproved.fundamentalGate,false);
assert.ok(grossApproved.tradeEligibilityReasons.some(x=>x.includes("لا يوجد تقييم أساسي موثق")));

const validFundamentals={TEST:{
 status:"validated",qualityStatus:"pass",sourceBacked:true,
 publicationDate:"2026-04-01",periodEnd:"2025-12-31",
 canonicalInstrumentId:"EGX:TEST",reportingBasis:"consolidated",periodKind:"annual",
 auditStatus:"audited",currency:"EGP",metricCount:8,
 statementTypes:["income_statement","balance_sheet","cash_flow"],
 sourceUrls:["https://issuer.example.com/annual-report-2025.pdf"],blockingFlags:[]
}};
const [fullyIntegrated] = globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality,validFundamentals);
assert.equal(fullyIntegrated.fundamentalGate,true);
assert.equal(fullyIntegrated.tradable,true,"all technical, forecast, data and point-in-time fundamental gates should pass");
assert.equal(fullyIntegrated.fundamentalReportingBasis,"consolidated");
assert.equal(fullyIntegrated.fundamentalQualityStatus,"pass");
assert.deepEqual(fullyIntegrated.fundamentalBlockingFlags,[]);
assert.equal(fullyIntegrated.fundamentalMetricCount,8);
const foreignCurrencyFundamentals={TEST:{...validFundamentals.TEST,currency:"USD"}};
const [foreignCurrencyIntegrated]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality,foreignCurrencyFundamentals);
assert.equal(foreignCurrencyIntegrated.fundamentalGate,true,"three-letter uppercase currency codes must not be restricted to EGP issuers");
assert.equal(foreignCurrencyIntegrated.tradable,true);

const staleFundamentals={TEST:{...validFundamentals.TEST,publicationDate:"2026-12-25"}};
const [staleFundamentalBlocked]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality,staleFundamentals);
assert.equal(staleFundamentalBlocked.fundamentalGate,false,"fundamental data published after the decision session must be blocked");
assert.equal(staleFundamentalBlocked.tradable,false);

const invalidDateFundamentals={TEST:{...validFundamentals.TEST,publicationDate:"2026-02-31"}};
const [invalidDateBlocked]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality,invalidDateFundamentals);
assert.equal(invalidDateBlocked.fundamentalGate,false,"impossible calendar dates must be rejected");

const scannerOnlyFundamentals={TEST:{...validFundamentals.TEST,sourceBacked:false}};
const [scannerOnlyBlocked]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality,scannerOnlyFundamentals);
assert.equal(scannerOnlyBlocked.fundamentalGate,false,"scanner-only ratios must not satisfy source-backed fundamental evidence");

const flaggedFundamentals={TEST:{...validFundamentals.TEST,qualityStatus:"review",blockingFlags:["unreconciled_reporting_basis"]}};
const [flaggedBlocked]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality,flaggedFundamentals);
assert.equal(flaggedBlocked.fundamentalGate,false,"blocking accounting/comparability flags must close the fundamental gate");
assert.equal(flaggedBlocked.fundamentalQualityStatus,"review");
assert.deepEqual(flaggedBlocked.fundamentalBlockingFlags,["unreconciled_reporting_basis"]);

const reviewOnly={TEST:{...validFundamentals.TEST,qualityStatus:"review"}};
const [reviewOnlyBlocked]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality,reviewOnly);
assert.equal(reviewOnlyBlocked.fundamentalGate,false,"review-only financial evidence must not pass even when no blocker list was supplied");

const partialStatements={TEST:{...validFundamentals.TEST,statementTypes:["income_statement","balance_sheet"]}};
const [partialStatementsBlocked]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality,partialStatements);
assert.equal(partialStatementsBlocked.fundamentalGate,false,"missing one of the three primary statements must block the fundamental gate");

const identityMismatch={TEST:{...validFundamentals.TEST,canonicalInstrumentId:"EGX:OTHER"}};
const [identityMismatchBlocked]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality,identityMismatch);
assert.equal(identityMismatchBlocked.fundamentalGate,false,"fundamental evidence must match the verified security identity");

const unaudited={TEST:{...validFundamentals.TEST,auditStatus:"management"}};
const [unauditedBlocked]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality,unaudited);
assert.equal(unauditedBlocked.fundamentalGate,false,"management-only accounts cannot satisfy the validated fundamental gate");

const missingSourceUrl={TEST:{...validFundamentals.TEST,sourceUrls:[]}};
const [missingSourceBlocked]=globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,grossForecast,cleanQuality,missingSourceUrl);
assert.equal(missingSourceBlocked.fundamentalGate,false,"source-backed assessment must retain at least one original report URL");

// A net-only legacy field must not silently satisfy the explicitly gross-return gate.
const netOnlyForecast = {TEST:{swing:{status:"validated",netExpectancyPct:0.5,stopFirstProbabilityPct:20,probabilityPositiveReturnPct:60}}};
const [netOnlyBlocked] = globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster,netOnlyForecast,cleanQuality);
assert.equal(netOnlyBlocked.horizonForecasts[0].status,"not_calibrated");
assert.equal(netOnlyBlocked.tradable,false);

console.log("Decision engine contract PASS: technical and forecast evidence cannot pass the trade gate without source-backed, point-in-time, comparable fundamental assessment.");
