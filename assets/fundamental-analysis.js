/* Explainable fundamental-quality and balance-sheet-risk diagnostics.
 * Consumes only an already-admitted normalized financial metrics record.
 * No filing retrieval, market-price inference, fair value or trade advice.
 */
(function(root){
 "use strict";
 const clamp=(v,min=0,max=100)=>Math.max(min,Math.min(max,v));
 const finite=v=>typeof v==="number"&&Number.isFinite(v);
 const PENALTIES={
  material_fair_value_revaluation_gain:20,
  non_recurring_bargain_purchase_gain:18,
  net_profit_includes_non_controlling_interest:8,
  acquisition_during_period:8,
  consolidation_perimeter_changed:8,
  year_over_year_comparability_limited:8,
  capex_cash_paid_unverified:8,
  weighted_average_share_count_required:4
 };
 function metricMap(record){
  if(!Array.isArray(record?.metrics))throw new TypeError("financial_record_metrics_required");
  return new Map(record.metrics.map(item=>[item.code,item]));
 }
 function metricValue(map,code){
  const item=map.get(code);
  return item&&item.status==="calculated"&&finite(item.value)?item.value:null;
 }
 function higherBetter(value,zero,full){
  if(!finite(value))return null;
  if(value<=zero)return 0;
  if(value>=full)return 100;
  return clamp((value-zero)/(full-zero)*100);
 }
 function liquidityScore(value){
  if(!finite(value)||value<0)return null;
  if(value<0.5)return value/0.5*20;
  if(value<1)return 20+(value-0.5)/0.5*30;
  if(value<2)return 50+(value-1)*40;
  if(value<3)return 90+(value-2)*10;
  return 100;
 }
 function lowerBetter(value,good,bad){
  if(!finite(value))return null;
  if(value<=good)return 100;
  if(value>=bad)return 0;
  return clamp((bad-value)/(bad-good)*100);
 }
 function weightedAvailable(parts){
  const usable=parts.filter(x=>finite(x.score)&&x.weight>0);
  if(!usable.length)return {score:null,available:0,possible:parts.length};
  const weight=usable.reduce((s,x)=>s+x.weight,0);
  return {score:Number((usable.reduce((s,x)=>s+x.score*x.weight,0)/weight).toFixed(2)),available:usable.length,possible:parts.length,coverage:Number((usable.length/parts.length*100).toFixed(1))};
 }
 function analyze(record,options={}){
  if(!record||typeof record!=="object"||Array.isArray(record))throw new TypeError("financial_record_required");
  if(typeof record.ticker!=="string"||!record.ticker.trim()||typeof record.canonical_id!=="string"||!record.canonical_id.trim())throw new TypeError("verified_instrument_identity_required");
  if(record.audit_status!=="audited"&&record.audit_status!=="reviewed")throw new TypeError("reviewed_or_audited_financial_statements_required");
  if(!record.period||typeof record.period.end!=="string"||!/^\x5cd{4}-\x5cd{2}-\x5cd{2}$/.test(record.period.end))throw new TypeError("valid_financial_period_required");
  if(record.currency!=="EGP")throw new TypeError("EGP_reporting_currency_required_for_this_profile");
  const map=metricMap(record),flags=[...new Set([...(record.quality_flags||[]),...record.metrics.flatMap(x=>x.warnings||[])])].sort();
  const gross=metricValue(map,"gross_margin_pct"),operating=metricValue(map,"operating_margin_pct"),net=metricValue(map,"net_margin_pct");
  const roa=metricValue(map,"return_on_assets_pct"),roe=metricValue(map,"return_on_equity_pct");
  const profitability=weightedAvailable([
   {score:higherBetter(gross,0,35),weight:1},
   {score:higherBetter(operating,0,25),weight:1.2},
   {score:higherBetter(net,0,20),weight:1},
   {score:higherBetter(roa,0,15),weight:1.3},
   {score:higherBetter(roe,0,25),weight:1.1}
  ]);
  const liquidity=liquidityScore(metricValue(map,"current_ratio"));
  const leverage=lowerBetter(metricValue(map,"liabilities_to_assets_pct"),20,85);
  const cash= higherBetter(metricValue(map,"operating_cash_to_net_profit"),0,1.25);
  const penalty=flags.reduce((s,flag)=>s+(PENALTIES[flag]||0),0);
  const earningsQuality=clamp(100-penalty);
  const dimensions=[
   {name:"profitability",score:profitability.score,weight:30},
   {name:"liquidity",score:liquidity,weight:15},
   {name:"leverage",score:leverage,weight:15},
   {name:"cash_conversion",score:cash,weight:20},
   {name:"earnings_quality",score:earningsQuality,weight:20}
  ];
  const quality=weightedAvailable(dimensions);
  const risk=weightedAvailable([
   {score:finite(liquidity)?100-liquidity:null,weight:30},
   {score:finite(leverage)?100-leverage:null,weight:35},
   {score:finite(cash)?100-cash:null,weight:35}
  ]);
  const metadataCoverage=[record.issuer,record.canonical_id,record.period?.start,record.period?.end,record.reporting_basis,record.currency,record.audit_status].filter(x=>typeof x==="string"&&x.length>0).length/7;
  const metricCoverage=Number((dimensions.filter(x=>finite(x.score)).length/5).toFixed(3));
  const rights=options.rights||{};
  const rightsApproved=["collect","store","process"].every(key=>rights[key]===true);
  const auditFactor=record.audit_status==="audited"?1:0.75;
  const confidence=rightsApproved?Number((100*metricCoverage*metadataCoverage*auditFactor).toFixed(2)):0;
  return {
   schemaVersion:1,status:"research_only_explainable_fundamental_diagnostics",ticker:record.ticker,canonicalId:record.canonical_id,
   period:{...record.period},reportingBasis:record.reporting_basis,currency:record.currency,auditStatus:record.audit_status,
   scores:{
    quality:{value:quality.available>=3?quality.score:null,status:quality.available>=3?"provisional":"insufficient_financial_coverage",coverage:quality.coverage,dimensions},
    risk:{value:risk.available>=2?risk.score:null,status:risk.available>=2?"provisional":"insufficient_risk_inputs",coverage:risk.coverage,dimensions:[
     {name:"liquidity_risk",value:finite(liquidity)?Number((100-liquidity).toFixed(2)):null},
     {name:"leverage_risk",value:finite(leverage)?Number((100-leverage).toFixed(2)):null},
     {name:"cash_conversion_risk",value:finite(cash)?Number((100-cash).toFixed(2)):null}
    ]},
    opportunity:{value:null,status:"unavailable_fair_value_and_matched_price_required"},
    confidence:{value:confidence,status:rightsApproved?"provisional":"withheld_pending_documented_financial_data_rights",metricCoverage,metadataCoverage:Number(metadataCoverage.toFixed(3)),rightsApproved}
   },
   warnings:flags,
   methodology:{type:"transparent_absolute_heuristics_not_sector_normalized",version:"1.0.0",penaltyPoints:penalty,penaltySchedule:PENALTIES,limitations:[
    "Scores are provisional research diagnostics, not forecasts, audit opinions, or investment recommendations.",
    "Absolute thresholds are not sector-calibrated; cross-sector rankings are disabled.",
    "Reported profitability can be distorted by acquisitions, fair-value gains, non-recurring items and non-controlling interests; warnings are preserved and penalized rather than silently normalized.",
    "Missing metrics are excluded from component denominators and reduce coverage/confidence; missing values are never treated as zero.",
    "Opportunity and valuation remain unavailable until a source-backed valuation model, share-count/corporate-action basis and rights-approved price on a matched date exist.",
    "Financial-data collection, storage and processing rights must be explicitly approved; otherwise confidence is zero."
   ]}
  };
 }
 root.EGXFundamentalAnalysis={analyze};
})(typeof window!=="undefined"?window:globalThis);
