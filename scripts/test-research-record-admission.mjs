import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const context={globalThis:{},window:{}};
vm.runInNewContext(await readFile(new URL("../assets/research-record-admission.js",import.meta.url),"utf8"),context);
const gate=context.window.EGXResearchRecordAdmission;
const financial={issuer_id:"ISSUER-TEST",ticker:"TEST",canonical_id:"EGS000000001",period:{start:"2025-01-01",end:"2025-12-31",kind:"annual"},publication_date:"2026-03-15",audit_status:"audited",reporting_basis:"consolidated",currency:"EGP"};
const quarterly={...financial,period:{start:"2025-10-01",end:"2025-12-31",kind:"quarterly"}};
const priorAnnual={...financial,period:{start:"2024-01-01",end:"2024-12-31",kind:"annual"}};
const standalone={...financial,reporting_basis:"standalone"};
const otherIssuer={...financial,issuer_id:"ISSUER-OTHER"};
assert.deepEqual(JSON.parse(JSON.stringify(gate.compareFinancialPeriods(financial,quarterly))),{comparable:false,samePeriod:false,reasons:["period_kind_mismatch","period_duration_mismatch","fiscal_period_alignment_mismatch"]});
assert.equal(gate.compareFinancialPeriods(financial,priorAnnual).comparable,true,"aligned annual periods from adjacent years may be compared");
assert.equal(gate.compareFinancialPeriods(financial,priorAnnual).samePeriod,false);
assert.ok(gate.compareFinancialPeriods(financial,standalone).reasons.includes("reporting_basis_mismatch"));
assert.ok(gate.compareFinancialPeriods(financial,otherIssuer).reasons.includes("issuer_id_mismatch"));

assert.ok(gate.compareFinancialPeriods(financial,{...financial,ticker:"OTHER"}).reasons.includes("ticker_mismatch"));
assert.ok(gate.compareFinancialPeriods(financial,{...financial,canonical_id:"EGS999999999"}).reasons.includes("canonical_id_mismatch"));
assert.ok(gate.compareFinancialPeriods(financial,{...financial,currency:"USD"}).reasons.includes("currency_mismatch"));
assert.ok(gate.compareFinancialPeriods(financial,{...financial,period:{start:"2025-01-01",end:"2025-09-30",kind:"nine_month"}}).reasons.includes("period_kind_mismatch"));

const bars=Array.from({length:220},(_,i)=>({date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10)}));
const technicalSession=bars.at(-1).date;
const base={financialRecord:financial,marketIdentity:{issuer_id:"ISSUER-TEST",ticker:"TEST",canonicalId:"EGS000000001",priceBasis:"unadjusted",corporateActionStatus:"verified"},technicalSession,bars,marketDataQuality:{status:"pass",ticker:"TEST",canonicalId:"EGS000000001",asOf:technicalSession,barCount:bars.length,priceBasis:"unadjusted"},financialRights:{collect:true,store:true,process:true},marketRights:{collect:true,store:true,process:true}};
assert.equal(gate.admitIntegratedResearch(base).eligible,true);
for(const [name,patch,expected] of [
 ["issuer mismatch",{marketIdentity:{...base.marketIdentity,issuer_id:"ISSUER-OTHER"}},"issuer_identity_mismatch"],
 ["ticker mismatch",{marketIdentity:{...base.marketIdentity,ticker:"OTHER"}},"ticker_mismatch"],
 ["canonical mismatch",{marketIdentity:{...base.marketIdentity,canonicalId:"EGS999999999"}},"canonical_instrument_id_mismatch"],
 ["not yet published",{technicalSession:"2026-02-01",bars:[...bars.slice(0,-1),{date:"2026-02-01"}],marketDataQuality:{...base.marketDataQuality,asOf:"2026-02-01"}},"financial_information_not_yet_published_at_technical_session"],
 ["future financial period",{financialRecord:{...financial,period:{start:"2027-01-01",end:"2027-12-31",kind:"annual"}}},"financial_period_not_yet_ended_at_technical_session"],
 ["unreviewed",{financialRecord:{...financial,audit_status:"management"}},"financial_statement_not_reviewed_or_audited"],
 ["unverified corporate actions",{marketIdentity:{...base.marketIdentity,corporateActionStatus:"unverified"}},"corporate_action_basis_unverified"],
 ["price basis mismatch",{marketDataQuality:{...base.marketDataQuality,priceBasis:"adjusted"}},"market_price_basis_mismatch"],
 ["rights missing",{marketRights:{collect:true,store:true,process:false}},"market_data_rights_not_approved"],

 ["issuer mismatch despite identical ticker",{
  marketIdentity:{...base.marketIdentity,issuer_id:"ISSUER-OTHER"}
 },"issuer_identity_mismatch"],
 ["price basis differs between identity and quality",{
  marketIdentity:{...base.marketIdentity,priceBasis:"adjusted"}
 },"market_price_basis_mismatch"],
 ["price basis missing from quality evidence",{
  marketDataQuality:{status:"pass",ticker:"TEST",canonicalId:"EGS000000001",asOf:technicalSession,barCount:bars.length}
 },"market_price_basis_mismatch"],
 ["financial rights missing",{
  financialRights:{collect:true,store:true,process:false}
 },"financial_data_rights_not_approved"],
 ["insufficient history",{bars:bars.slice(0,100),marketDataQuality:{...base.marketDataQuality,barCount:100,asOf:bars[99].date},technicalSession:bars[99].date},"insufficient_technical_history"]
]){
 const result=gate.admitIntegratedResearch({...base,...patch});
 assert.equal(result.eligible,false,name);
 assert.ok(result.reasons.includes(expected),name+" should report "+expected);
}
console.log("Research record admission tests passed (synthetic metadata only).");
