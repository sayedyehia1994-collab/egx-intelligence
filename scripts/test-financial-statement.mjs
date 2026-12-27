import assert from "node:assert/strict";
import { validateStatement } from "./validate-financial-statement.mjs";

const good={
 schema_version:1,
 source:{id:"egx_official_report",url:"https://example.org/report.pdf",retrieved_at:"2026-12-26T18:00:00Z"},
 issuer:{name:"Example Issuer"},
 instrument:{source_ticker:"TEST.CA",canonical_id:"EGX:VERIFIED:TEST"},
 statement_type:"income_statement",
 period:{start:"2026-01-01",end:"2026-09-30",kind:"nine_month"},
 reporting_basis:"consolidated",
 currency:"EGP",unit_scale:1000,
 publication:{published_at:"2026-11-12",audit_status:"reviewed"},
 line_items:[
  {code:"revenue",label:"Revenue",value:1250.5,value_state:"value",source_page:4},
  {code:"cost_of_revenue",label:"Cost of revenue",value:800,value_state:"value",source_page:4},
  {code:"other_income",label:"Other income",value:null,value_state:"missing",source_page:4}
 ]
};
assert.equal(validateStatement(good).valid,true);
const missing=structuredClone(good); delete missing.instrument.canonical_id;
assert.ok(validateStatement(missing).errors.includes("missing_verified_canonical_id"));
const dup=structuredClone(good); dup.line_items.push({...dup.line_items[0]});
assert.ok(validateStatement(dup).errors.includes("duplicate_line_item_revenue"));
const fakeZero=structuredClone(good); fakeZero.line_items[2]={code:"other_income",label:"Other income",value:0,value_state:"missing"};
assert.ok(validateStatement(fakeZero).errors.includes("line_item_2_nonvalue_state_must_be_null"));
const badPeriod=structuredClone(good); badPeriod.period.end="2025-12-31";
assert.ok(validateStatement(badPeriod).errors.includes("invalid_period_range"));
const badUrl=structuredClone(good); badUrl.source.url="file:///tmp/report.pdf";
assert.ok(validateStatement(badUrl).errors.includes("invalid_source_url"));
const badAudit=structuredClone(good); badAudit.publication.audit_status="certified";
assert.ok(validateStatement(badAudit).errors.includes("invalid_publication_metadata"));
const quality=structuredClone(good);quality.quality_flags=["material_fair_value_revaluation_gain"];assert.equal(validateStatement(quality).valid,true);const unknownQuality=structuredClone(good);unknownQuality.quality_flags=["unreviewed_adjustment"];assert.ok(validateStatement(unknownQuality).errors.includes("unknown_quality_flag:unreviewed_adjustment"));console.log("Financial statement contract tests passed (9 cases).");

const validProfile=structuredClone(good);
validProfile.statement_type="cash_flow";
validProfile.line_items.push(
  ...["profit_before_tax","subtotal","depreciation","finance_cost","change_receivables","cfo_before_tax","net_cfo","cash_from_operations","income_tax_paid"]
    .map(code=>({code,label:code,value:1,value_state:"value",source_page:5}))
);
validProfile.operating_cash_reconciliation={profit_before_tax_code:"profit_before_tax",subtotal_code:"subtotal",adjustment_codes:["depreciation","finance_cost"],working_capital_codes:["change_receivables"],operating_cash_before_deductions_code:"cfo_before_tax",net_operating_cash_code:"cash_from_operations",post_operating_deduction_codes:["income_tax_paid"]};
assert.equal(validateStatement(validProfile).valid,true);
const duplicateProfile=structuredClone(validProfile);duplicateProfile.operating_cash_reconciliation.adjustment_codes=["depreciation","depreciation"];assert.ok(validateStatement(duplicateProfile).errors.includes("duplicate_operating_cash_profile_item:adjustment_codes:depreciation"));
const wrongStatementProfile=structuredClone(good);wrongStatementProfile.operating_cash_reconciliation={adjustment_codes:["depreciation"]};assert.ok(validateStatement(wrongStatementProfile).errors.includes("operating_cash_profile_requires_cash_flow_statement"));
const unknownProfileReference=structuredClone(validProfile);unknownProfileReference.operating_cash_reconciliation.profit_before_tax_code="missing_profit_before_tax";assert.ok(validateStatement(unknownProfileReference).errors.includes("unknown_operating_cash_profile_reference:profit_before_tax_code:missing_profit_before_tax"));
const unknownProfileListItem=structuredClone(validProfile);unknownProfileListItem.operating_cash_reconciliation.working_capital_codes=["missing_receivables"];assert.ok(validateStatement(unknownProfileListItem).errors.includes("unknown_operating_cash_profile_reference:working_capital_codes:missing_receivables"));

const emptyAdjustments=structuredClone(validProfile);emptyAdjustments.operating_cash_reconciliation.adjustment_codes=[];assert.ok(validateStatement(emptyAdjustments).errors.includes("empty_operating_cash_profile_list:adjustment_codes"));
const emptyWorkingCapital=structuredClone(validProfile);emptyWorkingCapital.operating_cash_reconciliation.working_capital_codes=[];assert.ok(validateStatement(emptyWorkingCapital).errors.includes("empty_operating_cash_profile_list:working_capital_codes"));
const missingRequiredProfileField=structuredClone(validProfile);delete missingRequiredProfileField.operating_cash_reconciliation.net_operating_cash_code;assert.ok(validateStatement(missingRequiredProfileField).errors.includes("missing_operating_cash_profile_field:net_operating_cash_code"));
const undefinedRequiredScalar=structuredClone(validProfile);undefinedRequiredScalar.operating_cash_reconciliation.profit_before_tax_code=undefined;assert.ok(validateStatement(undefinedRequiredScalar).errors.includes("undefined_operating_cash_profile_field:profit_before_tax_code"));
const undefinedRequiredList=structuredClone(validProfile);undefinedRequiredList.operating_cash_reconciliation.adjustment_codes=undefined;assert.ok(validateStatement(undefinedRequiredList).errors.includes("undefined_operating_cash_profile_field:adjustment_codes"));
const alternateNetTarget=structuredClone(validProfile);alternateNetTarget.line_items.push({code:"alternative_cash_from_operations",label:"Alternative CFO",value:1,value_state:"value",source_page:5});alternateNetTarget.operating_cash_reconciliation.net_operating_cash_code="alternative_cash_from_operations";assert.ok(validateStatement(alternateNetTarget).errors.includes("operating_cash_profile_net_target_must_match_cash_from_operations"));
const emptyProfile=structuredClone(validProfile);emptyProfile.operating_cash_reconciliation={};assert.ok(validateStatement(emptyProfile).errors.includes("empty_operating_cash_reconciliation_profile"));
console.log("Operating-cash profile contract tests passed (valid profile, duplicate/reference guards, and non-empty required bridge roles).");
