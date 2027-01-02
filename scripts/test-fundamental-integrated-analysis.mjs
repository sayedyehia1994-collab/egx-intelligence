import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const context={globalThis:{},window:{}};
for(const file of ["technical-engine.js","technical-advanced.js","technical-context.js","technical-zones.js","technical-patterns.js","technical-breakouts.js","technical-candles.js","technical-event-study.js","technical-trend-volatility.js","technical-chart-patterns.js","technical-analysis.js","technical-decision.js","fundamental-analysis.js","research-record-admission.js","integrated-analysis.js"]){
 vm.runInNewContext(await readFile(new URL("../assets/"+file,import.meta.url),"utf8"),context);
}
const metrics=[
 ["gross_margin_pct",30],["operating_margin_pct",18],["net_margin_pct",12],
 ["return_on_assets_pct",8],["return_on_equity_pct",15],["current_ratio",1.8],
 ["liabilities_to_assets_pct",42],["operating_cash_to_net_profit",0.9]
].map(([code,value])=>({code,value,status:"calculated",warnings:[]}));
const record={issuer_id:"ISSUER-TEST",ticker:"TEST",canonical_id:"EGS000000001",issuer:"Synthetic Test Issuer",period:{start:"2025-01-01",end:"2025-12-31",kind:"annual"},publication_date:"2026-03-15",reporting_basis:"consolidated",currency:"EGP",audit_status:"audited",source_urls:["https://issuer.example/annual-report.pdf"],quality_flags:[],metrics};
const rights={collect:true,store:true,process:true};
const f=context.window.EGXFundamentalAnalysis.analyze(record,{rights});
assert.equal(f.status,"research_only_explainable_fundamental_diagnostics");
assert.ok(f.scores.quality.value>=0&&f.scores.quality.value<=100);
assert.ok(f.scores.risk.value>=0&&f.scores.risk.value<=100);
assert.equal(f.scores.confidence.value,100);
assert.equal(f.scores.opportunity.value,null);
assert.equal(f.scores.quality.dimensions.length,4,
  "the composite must not invent an earnings-quality dimension from an empty warning list");
assert.equal(f.scores.quality.warningPenaltyPoints,0);
const partialMetrics=metrics.filter(item=>!["gross_margin_pct","net_margin_pct"].includes(item.code));
const partialFundamental=context.window.EGXFundamentalAnalysis.analyze({...record,metrics:partialMetrics},{rights});
assert.equal(partialFundamental.scores.confidence.metricCoverage,0.75,
  "confidence must reflect missing underlying financial metrics, not only populated score dimensions");
assert.equal(partialFundamental.scores.confidence.value,75);
assert.equal(partialFundamental.scores.quality.profitabilityMetricCoverage,60);
const financialWithheld=context.window.EGXFundamentalAnalysis.analyze(record,{rights:{}});
assert.equal(financialWithheld.scores.confidence.value,0);
assert.equal(financialWithheld.status,"withheld_pending_documented_financial_data_rights");
assert.equal(financialWithheld.scores.quality.value,null,"no financial metrics may be processed without explicit rights");
assert.throws(()=>context.window.EGXFundamentalAnalysis.analyze({...record,audit_status:"unknown"},{rights}),/reviewed_or_audited/);

assert.throws(()=>{const missing={...record};delete missing.issuer_id;return context.window.EGXFundamentalAnalysis.analyze(missing,{rights});},/verified_issuer_and_instrument_identity/);
assert.throws(()=>context.window.EGXFundamentalAnalysis.analyze({...record,publication_date:"invalid"},{rights}),/valid_financial_publication_date/);
assert.throws(()=>context.window.EGXFundamentalAnalysis.analyze({...record,publication_date:"2025-12-01"},{rights}),/valid_financial_publication_date/);

assert.throws(()=>context.window.EGXFundamentalAnalysis.analyze({...record,currency:"USD"},{rights}),/EGP_reporting_currency/);
assert.throws(()=>context.window.EGXFundamentalAnalysis.analyze({...record,metrics:[...metrics,metrics[0]]},{rights}),/duplicate_financial_metric_code/);

assert.throws(()=>context.window.EGXFundamentalAnalysis.analyze({...record,metrics:metrics.map((item,i)=>i===0?{...item,warnings:"malformed"}:item)},{rights}),/financial_metric_warnings_must_be_nonempty_strings/);
assert.throws(()=>context.window.EGXFundamentalAnalysis.analyze({...record,metrics:metrics.map((item,i)=>i===0?{...item,warnings:["",42]}:item)},{rights}),/financial_metric_warnings_must_be_nonempty_strings/);

assert.throws(()=>context.window.EGXFundamentalAnalysis.analyze({...record,source_urls:[]},{rights}),/financial_source_urls_required/);
assert.throws(()=>context.window.EGXFundamentalAnalysis.analyze({...record,period:{...record.period,end:"2025-02-30"}},{rights}),/valid_financial_period/);
const warned=context.window.EGXFundamentalAnalysis.analyze({...record,quality_flags:["material_fair_value_revaluation_gain","capex_cash_paid_unverified"]},{rights});
assert.ok(warned.scores.quality.value<f.scores.quality.value);
assert.equal(warned.scores.quality.warningPenaltyPoints,28);
assert.equal(warned.methodology.appliedWarningPenaltyPoints,28);
assert.ok(warned.warnings.includes("material_fair_value_revaluation_gain"));
const unclassifiedWarning=context.window.EGXFundamentalAnalysis.analyze({...record,quality_flags:["future_unclassified_warning"]},{rights});
assert.equal(unclassifiedWarning.scores.quality.value,null,
  "unclassified warning codes must withhold the composite quality score");
assert.equal(unclassifiedWarning.scores.quality.status,"withheld_unclassified_warning_flags");
assert.equal(unclassifiedWarning.scores.confidence.value,0);
assert.equal(unclassifiedWarning.scores.confidence.status,"withheld_unclassified_warning_flags");
assert.equal(unclassifiedWarning.methodology.unclassifiedWarningFlags.length,1);
assert.equal(unclassifiedWarning.methodology.unclassifiedWarningFlags[0],"future_unclassified_warning");
const informationalOnly=context.window.EGXFundamentalAnalysis.analyze({...record,quality_flags:["pro_forma_disclosure_available"]},{rights});
assert.equal(informationalOnly.scores.quality.value,f.scores.quality.value,
  "known informational flags must not withhold otherwise valid quality diagnostics");
assert.equal(informationalOnly.scores.confidence.value,100,
  "known informational flags must not zero confidence");
assert.deepEqual(Array.from(informationalOnly.methodology.informationalFlags),["pro_forma_disclosure_available"]);
assert.equal(informationalOnly.methodology.unclassifiedWarningFlags.length,0);
assert.equal(informationalOnly.scores.quality.warningPenaltyPoints,0);
const bars=Array.from({length:230},(_,i)=>{
 const close=20+i*0.08+Math.sin(i/4)*0.45;
 return {date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),open:close-0.1,high:close+0.5,low:close-0.5,close,volume:1000+i*3};
});
const integrated=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:rights,
 bars,marketIdentity:{issuer_id:"ISSUER-TEST",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",corporateActionStatus:"verified"},
 marketRights:{collect:true,store:true,process:true},
 marketDataQuality:{status:"pass",ticker:"TEST",canonicalId:"EGS000000001",asOf:bars.at(-1).date,barCount:bars.length,priceBasis:"unadjusted"}
});
assert.equal(integrated.status,"integrated_research_only_no_trade_decision");
assert.equal(integrated.scores.quality.value,f.scores.quality.value);
assert.ok(integrated.scores.confidence.value>0&&integrated.scores.confidence.value<=100);
assert.ok(integrated.scores.confidence.value<=integrated.technicalDecision.confidence,
 "integrated confidence must never exceed the technical evidence confidence");
assert.equal(integrated.scores.opportunity.value,null);
assert.equal(integrated.decisionGate.tradeEligible,false);
assert.ok(["positive_research_watch","mixed_evidence","elevated_caution","withheld"].includes(integrated.researchDecision.stance));
assert.equal(integrated.researchDecision.tradeEligible,false);
assert.equal(integrated.technical.status,"descriptive_technical_snapshot_only");
assert.equal(integrated.admission.eligible,true,"integrated synthesis must pass the shared record-admission gate");
assert.equal(integrated.technicalEvidence.instrumentIdentityMatched,true);
const mismatchedIdentity=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:rights,bars,
 marketIdentity:{ticker:"OTHER",canonicalId:"EGS999999999"},
 marketRights:{collect:true,store:true,process:true},
 marketDataQuality:{status:"pass",ticker:"OTHER",canonicalId:"EGS999999999",asOf:bars.at(-1).date,barCount:bars.length}
});
assert.equal(mismatchedIdentity.technical.status,"withheld_pending_market_instrument_identity_match");
assert.equal(mismatchedIdentity.scores.confidence.value,0,
  "technical bars for another instrument must never be combined with this issuer's fundamentals");
assert.equal(mismatchedIdentity.technicalEvidence.instrumentIdentityMatched,false);

const issuerMismatchOnly=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:rights,bars,
 marketIdentity:{issuer_id:"ISSUER-OTHER",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",corporateActionStatus:"verified"},
 marketRights:{collect:true,store:true,process:true},
 marketDataQuality:{status:"pass",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",asOf:bars.at(-1).date,barCount:bars.length}
});
assert.equal(issuerMismatchOnly.technical.status,"withheld_research_record_admission",
 "matching ticker and canonical ID must not bypass an issuer identity mismatch");
assert.equal(issuerMismatchOnly.scores.confidence.value,0);
assert.ok(issuerMismatchOnly.admission.reasons.includes("issuer_identity_mismatch"));
const priceBasisMismatch=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:rights,bars,
 marketIdentity:{issuer_id:"ISSUER-TEST",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"adjusted",corporateActionStatus:"verified"},
 marketRights:{collect:true,store:true,process:true},
 marketDataQuality:{status:"pass",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",asOf:bars.at(-1).date,barCount:bars.length}
});
assert.equal(priceBasisMismatch.scores.confidence.value,0);
assert.ok(priceBasisMismatch.admission.reasons.includes("market_price_basis_mismatch"));

const withheld=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:rights,bars,
 marketRights:{collect:false,store:false,process:false},
 marketDataQuality:{status:"pass"}
});
assert.equal(withheld.scores.confidence.value,0);
assert.equal(withheld.scores.opportunity.value,null);
assert.equal(withheld.technical.status,"withheld_pending_market_data_rights");
assert.equal(withheld.decisionGate.tradeEligible,false);
const noBars=context.window.EGXIntegratedAnalysis.analyze({financialRecord:record,financialRights:rights});
assert.equal(noBars.technical.status,"withheld_pending_market_data_rights");
assert.equal(noBars.scores.confidence.value,0);

const qualityBlocked=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:rights,bars,
 marketIdentity:{ticker:"TEST",canonicalId:"EGS000000001"},
 marketRights:{collect:true,store:true,process:true},
 marketDataQuality:{status:"review"}
});
assert.equal(qualityBlocked.technical.status,"withheld_pending_market_data_quality");
assert.equal(qualityBlocked.scores.confidence.value,0,
 "market quality that is not pass must force integrated confidence to zero");
const admittedButMissingBars=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:rights,
 marketIdentity:{ticker:"TEST",canonicalId:"EGS000000001"},
 marketRights:{collect:true,store:true,process:true},
 marketDataQuality:{status:"pass",ticker:"TEST",canonicalId:"EGS000000001",asOf:bars.at(-1).date,barCount:bars.length}
});
assert.equal(admittedButMissingBars.technical.status,"withheld_insufficient_technical_history");
assert.equal(admittedButMissingBars.scores.confidence.value,0,
 "missing technical bars must not satisfy the exact market-quality evidence contract");

const staleQualityEvidence=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:rights,bars,
 marketIdentity:{issuer_id:"ISSUER-TEST",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",corporateActionStatus:"verified"},
 marketRights:{collect:true,store:true,process:true},
 marketDataQuality:{status:"pass",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",asOf:"2026-01-01",barCount:bars.length}
});
assert.equal(staleQualityEvidence.technical.status,"withheld_pending_market_data_quality_evidence");
assert.equal(staleQualityEvidence.scores.confidence.value,0,
 "a generic or stale quality pass must not authorize a different bar window");
const wrongCountQualityEvidence=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:rights,bars,
 marketIdentity:{issuer_id:"ISSUER-TEST",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",corporateActionStatus:"verified"},
 marketRights:{collect:true,store:true,process:true},
 marketDataQuality:{status:"pass",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",asOf:bars.at(-1).date,barCount:bars.length-1}
});
assert.equal(wrongCountQualityEvidence.technical.status,"withheld_pending_market_data_quality_evidence");
assert.equal(wrongCountQualityEvidence.scores.confidence.value,0);

const shortHistory=bars.slice(-199);
const shortHistoryWithPass=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:rights,bars:shortHistory,
 marketIdentity:{issuer_id:"ISSUER-TEST",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",corporateActionStatus:"verified"},
 marketRights:{collect:true,store:true,process:true},
 marketDataQuality:{status:"pass",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",asOf:shortHistory.at(-1).date,barCount:shortHistory.length}
});
assert.equal(shortHistoryWithPass.technical.status,"withheld_insufficient_technical_history");
assert.equal(shortHistoryWithPass.scores.confidence.value,0,
 "a passing quality flag must not make a short history equivalent to a warmed-up SMA200 sample");

const financialRightsPending=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:{},bars,
 marketIdentity:{issuer_id:"ISSUER-TEST",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",corporateActionStatus:"verified"},
 marketRights:{collect:true,store:true,process:true},
 marketDataQuality:{status:"pass",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",asOf:bars.at(-1).date,barCount:bars.length}
});
assert.equal(financialRightsPending.fundamental.scores.quality.value,null,
 "financial metrics must remain withheld when financial processing rights are absent");
assert.equal(financialRightsPending.technical.status,"withheld_research_record_admission");
assert.equal(financialRightsPending.scores.confidence.value,0,
 "market permission cannot compensate for missing financial permission in an integrated decision");
assert.equal(financialRightsPending.decisionGate.tradeEligible,false);
assert.equal(financialRightsPending.researchDecision.stance,"withheld");

const marketRightsPending=context.window.EGXIntegratedAnalysis.analyze({
 financialRecord:record,financialRights:rights,bars,
 marketIdentity:{issuer_id:"ISSUER-TEST",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",corporateActionStatus:"verified"},
 marketRights:{},
 marketDataQuality:{status:"pass",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",asOf:bars.at(-1).date,barCount:bars.length}
});
assert.equal(marketRightsPending.fundamental.scores.quality.value,f.scores.quality.value,
 "valid financial diagnostics remain separately available when only market rights are pending");
assert.equal(marketRightsPending.technical.status,"withheld_pending_market_data_rights");
assert.equal(marketRightsPending.scores.confidence.value,0);
assert.equal(marketRightsPending.decisionGate.tradeEligible,false);


const bullishTechnicalDecision=context.window.EGXTechnicalDecision.evaluate({
 status:"descriptive_technical_snapshot_only",asOf:"2026-12-31",observations:[],
 components:{
  context:{context:{trendAlignment:"bullish_stack",momentum:"positive",trendStrength:"strong",participation:"elevated",observations:[]}},
  patterns:{marketStructure:"higher_highs_higher_lows"}
 }
});
assert.equal(bullishTechnicalDecision.bias,"bullish_tilt");
assert.equal(bullishTechnicalDecision.score,100);
assert.equal(bullishTechnicalDecision.tradeEligible,false);
assert.ok(bullishTechnicalDecision.confidence>0&&bullishTechnicalDecision.confidence<=100);
const conflictedTechnicalDecision=context.window.EGXTechnicalDecision.evaluate({
 status:"descriptive_technical_snapshot_only",asOf:"2026-12-31",observations:[],
 components:{
  context:{context:{trendAlignment:"bullish_stack",momentum:"negative",trendStrength:"strong",participation:"typical",observations:[]}},
  patterns:{marketStructure:"lower_highs_lower_lows"}
 }
});
assert.equal(conflictedTechnicalDecision.bias,"neutral",
 "conflicting independent evidence groups must not be converted into a directional call");
assert.ok(conflictedTechnicalDecision.confidence<bullishTechnicalDecision.confidence);
const noTechnicalEvidence=context.window.EGXTechnicalDecision.evaluate({
 status:"descriptive_technical_snapshot_only",components:{context:{context:{}},patterns:{}}
});
assert.equal(noTechnicalEvidence.status,"insufficient_independent_evidence");
assert.equal(noTechnicalEvidence.confidence,0);

console.log("Fundamental and integrated research engine synthetic tests passed.");
