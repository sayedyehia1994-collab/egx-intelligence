/* Fundamental + technical synthesis. Descriptive research only. */
(function(root){
 "use strict";
 const finite=v=>typeof v==="number"&&Number.isFinite(v);
 function analyze(input={}){
  const fundamentalEngine=root.EGXFundamentalAnalysis,technicalEngine=root.EGXTechnicalAnalysis;
  if(!fundamentalEngine||!technicalEngine)throw new Error("Fundamental and technical engines must be loaded first");
  const fundamental=fundamentalEngine.analyze(input.financialRecord,{rights:input.financialRights||{}});
  const marketRights=input.marketRights||{};
  const admissionGate=root.EGXResearchRecordAdmission;
  const admission=admissionGate?admissionGate.admitIntegratedResearch({financialRecord:input.financialRecord,marketIdentity:input.marketIdentity,marketDataQuality:input.marketDataQuality,bars:input.bars,technicalSession:Array.isArray(input.bars)&&input.bars.length?input.bars.at(-1).date:null,financialRights:input.financialRights||{},marketRights}):{eligible:false,reasons:["research_record_admission_gate_unavailable"]};
  const marketRightsApproved=["collect","store","process"].every(key=>marketRights[key]===true);
  const marketQualityPass=input.marketDataQuality?.status==="pass";
  const marketIdentity=input.marketIdentity||{};
  const bars=Array.isArray(input.bars)?input.bars:null;
  const minimumTechnicalBars=200; // required for a fully warmed SMA200 context
  const marketIdentityMatches=marketIdentity.ticker===fundamental.ticker&&marketIdentity.canonicalId===fundamental.canonicalId;
  // A generic "pass" flag is insufficient: quality evidence must identify the
  // exact instrument, final session and bar count being admitted to the engine.
  const marketHistorySufficient=!!bars&&bars.length>=minimumTechnicalBars;
  const marketQualityEvidenceMatches=marketQualityPass&&marketHistorySufficient&&
   input.marketDataQuality?.ticker===marketIdentity.ticker&&
   input.marketDataQuality?.canonicalId===marketIdentity.canonicalId&&
   input.marketDataQuality?.asOf===bars.at(-1)?.date&&
   input.marketDataQuality?.barCount===bars.length;
  const technical=admission.eligible&&marketRightsApproved&&marketQualityEvidenceMatches&&marketIdentityMatches
   ?technicalEngine.analyze(bars,input.technicalOptions||{})
   :{
    status:!marketRightsApproved?"withheld_pending_market_data_rights":
     !marketQualityPass?"withheld_pending_market_data_quality":
     !marketIdentityMatches?"withheld_pending_market_instrument_identity_match":
     !marketHistorySufficient?"withheld_insufficient_technical_history":
     !marketQualityEvidenceMatches?"withheld_pending_market_data_quality_evidence":
     !admission.eligible?"withheld_research_record_admission":
     "withheld_pending_market_data_quality_evidence",
    reason:"technical_history_not_admitted_for_processing"
   };
  const technicalUsable=technical.status==="descriptive_technical_snapshot_only";
  const technicalDecision=technicalUsable&&root.EGXTechnicalDecision?root.EGXTechnicalDecision.evaluate(technical):{status:"withheld_technical_decision_engine_unavailable",bias:"unavailable",score:null,confidence:0,evidence:[],warnings:["Technical decision synthesis is unavailable."]};
  const context=technicalUsable?technical.components.context?.context:null;
  const volatility=technicalUsable?technical.components.trendVolatility?.rows?.at(-1)?.atrPercent:null;
  const technicalObservations=technicalUsable?[
   ...(technical.observations||[]),
   ...(context?.observations||[])
  ]:[];
  const marketConfidence=admission.eligible&&marketRightsApproved&&marketQualityEvidenceMatches&&marketIdentityMatches&&technicalUsable?100:0;
  const fundamentalQuality=fundamental.scores.quality.value;
  const fundamentalRisk=fundamental.scores.risk.value;
  const volatilityRisk=finite(volatility)?Math.max(0,Math.min(100,(volatility-1)*12)):null;
  const technicalRiskParts=[finite(volatilityRisk)?volatilityRisk:null,technicalObservations.includes("trend_directional_pressure_conflict")?65:null,technicalObservations.includes("moving_average_and_swing_structure_conflict")?55:null].filter(finite);
  const technicalRisk=technicalRiskParts.length?technicalRiskParts.reduce((a,b)=>a+b,0)/technicalRiskParts.length:null;
  const riskParts=[fundamentalRisk,technicalRisk].filter(finite);
  const riskScore=riskParts.length?Number((riskParts.reduce((a,b)=>a+b,0)/riskParts.length).toFixed(2)):null;
  const confidenceScore=marketConfidence===0?0:Math.min(fundamental.scores.confidence.value,marketConfidence,finite(technicalDecision.confidence)?technicalDecision.confidence:0);
  const qualityScore=fundamentalQuality;
  let researchDecision={status:"insufficient_evidence",stance:"withheld",reasons:[],tradeEligible:false};
  if(!technicalUsable||!finite(qualityScore)||!finite(riskScore)||confidenceScore<50){
   researchDecision={status:"insufficient_evidence",stance:"withheld",reasons:[
    !finite(qualityScore)?"fundamental_quality_unavailable":null,
    !technicalUsable?"technical_evidence_unavailable":null,
    !finite(riskScore)?"risk_assessment_unavailable":null,
    confidenceScore<50?"integrated_confidence_below_minimum":null
   ].filter(Boolean),tradeEligible:false};
  }else{
   let stance="mixed_evidence";
   if(qualityScore>=70&&technicalDecision.bias==="bullish_tilt"&&riskScore<=45&&confidenceScore>=70)stance="positive_research_watch";
   else if(qualityScore<45||riskScore>=65||technicalDecision.bias==="bearish_tilt")stance="elevated_caution";
   researchDecision={status:"research_stance_only",stance,reasons:[
    "fundamental_quality_"+(qualityScore>=70?"strong":qualityScore<45?"weak":"intermediate"),
    "technical_bias_"+technicalDecision.bias,
    "risk_level_"+(riskScore>=65?"elevated":riskScore<=45?"contained":"intermediate"),
    "integrated_confidence_"+(confidenceScore>=70?"adequate":"limited")
   ],tradeEligible:false};
  }
  const technicalEvidence={
   status:technicalUsable?"descriptive_only":"unavailable",
   instrumentIdentityMatched:marketIdentityMatches,
   asOf:technicalUsable?technical.asOf:null,
   trendAlignment:context?.trendAlignment??"unavailable",
   marketStructure:technicalUsable?technical.components.patterns?.marketStructure??"unavailable":"unavailable",
   momentum:context?.momentum??"unavailable",
   directionalPressure:context?.directionalPressure??"unavailable",
   participation:context?.participation??"unavailable",
   atrPct:finite(volatility)?volatility:null,
   observations:technicalObservations
  };
  return {
   schemaVersion:1,status:"integrated_research_only_no_trade_decision",
   ticker:fundamental.ticker,canonicalId:fundamental.canonicalId,
   asOf:{financialPeriodEnd:fundamental.period.end,technicalSession:technicalUsable?technical.asOf:null},
   scores:{
    quality:{value:qualityScore,status:fundamental.scores.quality.status,source:"fundamental"},
    opportunity:{value:null,status:"withheld_pending_validated_fair_value_and_matched_rights_approved_market_price"},
    risk:{value:riskScore,status:riskScore===null?"insufficient_inputs":"provisional",components:{fundamental:fundamentalRisk,technical:technicalRisk}},
    confidence:{value:confidenceScore,status:confidenceScore===0?"withheld_pending_market_data_rights_and_quality":"provisional",fundamental:fundamental.scores.confidence.value,market:marketConfidence}
   },
   fundamental,technical:technicalUsable?technical:{status:technical.status,reason:technical.reason},
   technicalDecision,
   researchDecision,
   technicalEvidence,
   admission:{eligible:admission.eligible,status:admission.status||"withheld",reasons:admission.reasons||[]},
   decisionGate:{tradeEligible:false,reason:"Research scores are not trade authorization; valuation, rights, same-session quality, point-in-time universe and independent validation are not all approved."},
   limitations:[
    "Quality and risk are provisional research diagnostics, not a BUY/SELL recommendation.",
    "Opportunity remains null until independently supported fair value and a matched-date, rights-approved market price are available.",
    "Market-data rights, quality failure, ticker/canonical-identity mismatch, or fewer than 200 valid technical bars forces integrated confidence to zero.",
    "Integrated technical history requires at least 200 valid bars so the SMA200 context is fully warmed up.",
    "Technical bars are accepted only when their supplied ticker and canonical instrument ID exactly match the financial record.",
    "Technical patterns and indicators are correlated descriptive evidence, not independent probability votes.",
    "No short selling, leverage, automated orders, stop/target or position sizing is produced."
   ]
  };
 }
 root.EGXIntegratedAnalysis={analyze};
})(typeof window!=="undefined"?window:globalThis);
