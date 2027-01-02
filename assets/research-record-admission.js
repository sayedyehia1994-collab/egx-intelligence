/* Metadata-only admission checks for joining issuer fundamentals to market research.
 * This module never reads financial metrics or OHLCV values.
 */
(function(root){
 "use strict";
 const DATE=/^\d{4}-\d{2}-\d{2}$/;
 const validDate=value=>typeof value==="string"&&DATE.test(value)&&!Number.isNaN(Date.parse(value+"T00:00:00Z"))&&new Date(value+"T00:00:00Z").toISOString().slice(0,10)===value;
 const RIGHTS=["collect","store","process"];
 function periodDays(period){
  if(!validDate(period?.start)||!validDate(period?.end)||period.start>period.end)return null;
  return Math.round((Date.parse(period.end+"T00:00:00Z")-Date.parse(period.start+"T00:00:00Z"))/86400000)+1;
 }
 function compareFinancialPeriods(left,right){
  const mismatches=[];
  if(left?.issuer_id!==right?.issuer_id)mismatches.push("issuer_id_mismatch");
  if(left?.ticker!==right?.ticker)mismatches.push("ticker_mismatch");
  if(left?.canonical_id!==right?.canonical_id)mismatches.push("canonical_id_mismatch");
  if(left?.reporting_basis!==right?.reporting_basis)mismatches.push("reporting_basis_mismatch");
  if(left?.currency!==right?.currency)mismatches.push("currency_mismatch");
  if(left?.period?.kind!==right?.period?.kind)mismatches.push("period_kind_mismatch");
  const leftDays=periodDays(left?.period),rightDays=periodDays(right?.period);
  if(leftDays===null||rightDays===null||Math.abs(leftDays-rightDays)>3)mismatches.push("period_duration_mismatch");
  if(left?.period?.start?.slice(5)!==right?.period?.start?.slice(5))mismatches.push("fiscal_period_alignment_mismatch");
  const samePeriod=left?.period?.start===right?.period?.start&&left?.period?.end===right?.period?.end;
  return {comparable:mismatches.length===0,samePeriod,reasons:mismatches};
 }
 function admitIntegratedResearch(input={}){
  const f=input.financialRecord||{},m=input.marketIdentity||{},q=input.marketDataQuality||{};
  const bars=Array.isArray(input.bars)?input.bars:null,marketRights=input.marketRights||{},financialRights=input.financialRights||{};
  const failures=[];
  if(typeof f.issuer_id!=="string"||!f.issuer_id.trim()||m.issuer_id!==f.issuer_id)failures.push("issuer_identity_mismatch");
  if(typeof f.ticker!=="string"||!f.ticker||m.ticker!==f.ticker)failures.push("ticker_mismatch");
  if(typeof f.canonical_id!=="string"||!f.canonical_id||m.canonicalId!==f.canonical_id)failures.push("canonical_instrument_id_mismatch");
  if(!f.period||!validDate(f.period.start)||!validDate(f.period.end)||f.period.start>f.period.end||!["annual","quarterly","half_year","nine_month"].includes(f.period.kind))failures.push("invalid_financial_period");
  if(!validDate(f.publication_date))failures.push("financial_publication_date_missing_or_invalid");
  if(!validDate(input.technicalSession))failures.push("technical_session_missing_or_invalid");
  if(validDate(f.period?.end)&&validDate(input.technicalSession)&&f.period.end>input.technicalSession)failures.push("financial_period_not_yet_ended_at_technical_session");
  if(validDate(f.publication_date)&&validDate(input.technicalSession)&&f.publication_date>input.technicalSession)failures.push("financial_information_not_yet_published_at_technical_session");
  if(!["audited","reviewed"].includes(f.audit_status))failures.push("financial_statement_not_reviewed_or_audited");
  if(!["consolidated","standalone"].includes(f.reporting_basis))failures.push("invalid_reporting_basis");
  if(typeof f.currency!=="string"||!/^[A-Z]{3}$/.test(f.currency))failures.push("invalid_financial_currency");
  if(!["adjusted","unadjusted"].includes(m.priceBasis))failures.push("market_price_basis_missing");
  if(!["adjusted","unadjusted"].includes(q.priceBasis)||q.priceBasis!==m.priceBasis)failures.push("market_price_basis_mismatch");
  if(!["verified","unverified"].includes(m.corporateActionStatus))failures.push("corporate_action_status_missing");
  if(m.corporateActionStatus!=="verified")failures.push("corporate_action_basis_unverified");
  if(!bars||bars.length<200)failures.push("insufficient_technical_history");
  if(!validDate(input.technicalSession)||!bars?.length||bars.at(-1)?.date!==input.technicalSession)failures.push("technical_session_does_not_match_final_bar");
  if(q.status!=="pass"||q.ticker!==m.ticker||q.canonicalId!==m.canonicalId||q.asOf!==input.technicalSession||q.barCount!==bars?.length)failures.push("market_quality_evidence_mismatch");
  if(!RIGHTS.every(k=>financialRights[k]===true))failures.push("financial_data_rights_not_approved");
  if(!RIGHTS.every(k=>marketRights[k]===true))failures.push("market_data_rights_not_approved");
  return {eligible:failures.length===0,status:failures.length?"withheld":"admitted_for_research_only",reasons:failures,identity:{issuerId:f.issuer_id,ticker:f.ticker,canonicalId:f.canonical_id},financialPeriod:f.period||null,technicalSession:input.technicalSession||null,tradeEligible:false};
 }
 root.EGXResearchRecordAdmission={compareFinancialPeriods,admitIntegratedResearch};
})(typeof window!=="undefined"?window:globalThis);
