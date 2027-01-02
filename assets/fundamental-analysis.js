/* Explainable fundamental-quality and balance-sheet-risk diagnostics.
 * Consumes only an already-admitted normalized financial metrics record.
 * No filing retrieval, market-price inference, fair value or trade advice.
 */
(function(root){
 "use strict";
 const clamp=(v,min=0,max=100)=>Math.max(min,Math.min(max,v));
 const finite=v=>typeof v==="number"&&Number.isFinite(v);
 const INFORMATIONAL_FLAGS=new Set([
  // Availability of a pro-forma disclosure is context, not a data-quality warning.
  "pro_forma_disclosure_available"
 ]);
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
 const METRIC_COVERAGE_CODES=[
  "gross_margin_pct","operating_margin_pct","net_margin_pct",
  "return_on_assets_pct","return_on_equity_pct","current_ratio",
  "liabilities_to_assets_pct","operating_cash_to_net_profit"
 ];
 function metricMap(record){
  if(!Array.isArray(record?.metrics)||record.metrics.length===0)throw new TypeError("financial_record_metrics_required");
  const map=new Map();
  for(const item of record.metrics){
   if(!item||typeof item.code!=="string"||!item.code.trim()||!["calculated","unavailable"].includes(item.status))throw new TypeError("financial_metric_contract_invalid");
   if(item.warnings!==undefined&&(!Array.isArray(item.warnings)||item.warnings.some(flag=>typeof flag!=="string"||!flag.trim())))throw new TypeError("financial_metric_warnings_must_be_nonempty_strings");
   if(map.has(item.code))throw new TypeError("duplicate_financial_metric_code:"+item.code);
   if(item.status==="calculated"&&!finite(item.value))throw new TypeError("calculated_financial_metric_requires_finite_value:"+item.code);
   if(item.status==="unavailable"&&item.value!==null)throw new TypeError("unavailable_financial_metric_must_be_null:"+item.code);
   map.set(item.code,item);
  }
  return map;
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
  if(typeof record.issuer_id!=="string"||!record.issuer_id.trim()||typeof record.ticker!=="string"||!record.ticker.trim()||typeof record.canonical_id!=="string"||!record.canonical_id.trim())throw new TypeError("verified_issuer_and_instrument_identity_required");
  if(record.audit_status!=="audited"&&record.audit_status!=="reviewed")throw new TypeError("reviewed_or_audited_financial_statements_required");
  const dateOk=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+"T00:00:00Z"))&&new Date(value+"T00:00:00Z").toISOString().slice(0,10)===value;
  if(!record.period||!dateOk(record.period.start)||!dateOk(record.period.end)||record.period.start>record.period.end||!["annual","quarterly","half_year","nine_month"].includes(record.period.kind))throw new TypeError("valid_financial_period_required");
  if(!dateOk(record.publication_date)||record.publication_date<record.period.end)throw new TypeError("valid_financial_publication_date_required");
  if(!["consolidated","standalone"].includes(record.reporting_basis))throw new TypeError("valid_reporting_basis_required");
  if(!Array.isArray(record.quality_flags)||record.quality_flags.some(flag=>typeof flag!=="string"))throw new TypeError("financial_quality_flags_required");
  if(!Array.isArray(record.source_urls)||record.source_urls.length===0||record.source_urls.some(url=>typeof url!=="string"||!/^https:\/\//.test(url)))throw new TypeError("financial_source_urls_required");
  if(record.currency!=="EGP")throw new TypeError("EGP_reporting_currency_required_for_this_profile");
  const rights=options.rights||{};
  const rightsApproved=["collect","store","process"].every(key=>rights[key]===true);
  if(!rightsApproved)return {
   schemaVersion:1,status:"withheld_pending_documented_financial_data_rights",ticker:record.ticker,canonicalId:record.canonical_id,
   period:{...record.period},reportingBasis:record.reporting_basis,currency:record.currency,auditStatus:record.audit_status,
   scores:{quality:{value:null,status:"withheld_pending_rights"},risk:{value:null,status:"withheld_pending_rights"},opportunity:{value:null,status:"withheld_pending_rights"},confidence:{value:0,status:"withheld_pending_documented_financial_data_rights",rightsApproved:false}},
   warnings:[],limitations:["No financial metrics were evaluated because collect, store and process permissions were not all approved."]
  };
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
  const informationalFlags=flags.filter(flag=>INFORMATIONAL_FLAGS.has(flag));
  const unclassifiedWarningFlags=flags.filter(flag=>!Object.hasOwn(PENALTIES,flag)&&!INFORMATIONAL_FLAGS.has(flag));
  const profitabilityScore=profitability.available>=3?profitability.score:null;
  const dimensions=[
   {name:"profitability",score:profitabilityScore,weight:30},
   {name:"liquidity",score:liquidity,weight:15},
   {name:"leverage",score:leverage,weight:15},
   {name:"cash_conversion",score:cash,weight:20}
  ];
  const quality=weightedAvailable(dimensions);
  // Recognized warnings reduce the composite score directly. Missing or
  // unclassified warning metadata never creates a positive quality dimension.
  const appliedWarningPenaltyPoints=unclassifiedWarningFlags.length===0&&flags.length>0?penalty:0;
  const qualityScore=quality.available>=3&&unclassifiedWarningFlags.length===0
   ?clamp(quality.score-appliedWarningPenaltyPoints):null;
  const risk=weightedAvailable([
   {score:finite(liquidity)?100-liquidity:null,weight:30},
   {score:finite(leverage)?100-leverage:null,weight:35},
   {score:finite(cash)?100-cash:null,weight:35}
  ]);
  const metadataCoverage=[record.issuer_id,record.ticker,record.canonical_id,record.issuer,record.period?.start,record.period?.end,record.publication_date,record.reporting_basis,record.currency,record.audit_status].filter(x=>typeof x==="string"&&x.length>0).length/10;
  const metricCoverageCount=METRIC_COVERAGE_CODES.filter(code=>metricValue(map,code)!==null).length;
  const metricCoverage=Number((metricCoverageCount/METRIC_COVERAGE_CODES.length).toFixed(3));
  const auditFactor=record.audit_status==="audited"?1:0.75;
  const confidence=rightsApproved&&unclassifiedWarningFlags.length===0
   ?Number((100*metricCoverage*metadataCoverage*auditFactor).toFixed(2)):0;
  return {
   schemaVersion:1,status:"research_only_explainable_fundamental_diagnostics",ticker:record.ticker,canonicalId:record.canonical_id,
   period:{...record.period},reportingBasis:record.reporting_basis,currency:record.currency,auditStatus:record.audit_status,
   scores:{
    quality:{value:qualityScore,status:qualityScore!==null?"provisional":unclassifiedWarningFlags.length>0?"withheld_unclassified_warning_flags":"insufficient_financial_coverage",coverage:quality.coverage,dimensions,profitabilityMetricCoverage:profitability.coverage,warningPenaltyPoints:appliedWarningPenaltyPoints},
    risk:{value:risk.available>=2?risk.score:null,status:risk.available>=2?"provisional":"insufficient_risk_inputs",coverage:risk.coverage,dimensions:[
     {name:"liquidity_risk",value:finite(liquidity)?Number((100-liquidity).toFixed(2)):null},
     {name:"leverage_risk",value:finite(leverage)?Number((100-leverage).toFixed(2)):null},
     {name:"cash_conversion_risk",value:finite(cash)?Number((100-cash).toFixed(2)):null}
    ]},
    opportunity:{value:null,status:"unavailable_fair_value_and_matched_price_required"},
    confidence:{value:confidence,status:!rightsApproved?"withheld_pending_documented_financial_data_rights":unclassifiedWarningFlags.length>0?"withheld_unclassified_warning_flags":"provisional",metricCoverage,metricCoverageCount,metricCoverageRequired:METRIC_COVERAGE_CODES.length,metadataCoverage:Number(metadataCoverage.toFixed(3)),rightsApproved}
   },
   warnings:flags,
   methodology:{type:"transparent_absolute_heuristics_not_sector_normalized",version:"1.0.0",observedWarningPenaltyPoints:penalty,appliedWarningPenaltyPoints,informationalFlags,unclassifiedWarningFlags,penaltySchedule:PENALTIES,limitations:[
    "Scores are provisional research diagnostics, not forecasts, audit opinions, or investment recommendations.",
    "Absolute thresholds are not sector-calibrated; cross-sector rankings are disabled.",
    "Reported profitability can be distorted by acquisitions, fair-value gains, non-recurring items and non-controlling interests; recognized warnings are shown separately and are not silently normalized.",
    "An empty warning list does not add a positive earnings-quality score; recognized warning penalties reduce the composite score directly, while unclassified warning flags withhold that score.",
    "Confidence metric coverage is calculated from the eight underlying financial metrics, not from the number of populated score dimensions.",
    "Missing metrics are excluded from component denominators and reduce coverage/confidence; missing values are never treated as zero.",
    "Opportunity and valuation remain unavailable until a source-backed valuation model, share-count/corporate-action basis and rights-approved price on a matched date exist.",
    "Financial-data collection, storage and processing rights must be explicitly approved; otherwise confidence is zero."
   ]}
  };
 }
 root.EGXFundamentalAnalysis={analyze};
})(typeof window!=="undefined"?window:globalThis);
