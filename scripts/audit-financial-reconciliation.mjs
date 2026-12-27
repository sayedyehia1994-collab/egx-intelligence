#!/usr/bin/env node
import fs from "node:fs";
import { validateStatement } from "./validate-financial-statement.mjs";
function groupKey(d){return [d.instrument.canonical_id,d.reporting_basis,d.currency,d.period.start,d.period.end,d.period.kind,d.unit_scale].join("|");}
function values(doc){return new Map((doc.line_items||[]).map(x=>[x.code,x.value_state==="value"&&Number.isFinite(x.value)?x.value:null]));}
function check(code,actual,expected,inputs,tolerance,unitScale=1){if(actual===null||expected===null)return{code,status:"unavailable",actual,expected,inputs,reason:"required_line_item_missing_or_unavailable"};const difference=actual-expected,allowed=Math.max(tolerance.absolute,Math.abs(expected)*tolerance.relative),comparisonEpsilon=Math.min(Number.EPSILON*Math.max(1,Math.abs(actual),Math.abs(expected),Math.abs(allowed))*16,allowed*1e-9);return{code,status:Math.abs(difference)<=allowed+comparisonEpsilon?"pass":"review",actual,expected,difference,allowed_difference:allowed,difference_base_currency:difference*unitScale,allowed_difference_base_currency:allowed*unitScale,inputs};}
export function auditFinancialReconciliation(documents,tolerance){
 const explicitTolerance=tolerance!==undefined;
 const requestedTolerance=explicitTolerance?tolerance:{absolute:1,relative:0};
 if(!Array.isArray(documents)||documents.length===0)return{valid:false,errors:["documents_required"],groups:[]};
 if(!requestedTolerance||!Number.isFinite(requestedTolerance.absolute)||requestedTolerance.absolute<0||!Number.isFinite(requestedTolerance.relative)||requestedTolerance.relative<0)return{valid:false,errors:["invalid_tolerance"],groups:[]};
 const errors=[],grouped=new Map();for(const[i,doc]of documents.entries()){const a=validateStatement(doc);if(!a.valid){errors.push(...a.errors.map(e=>`document_${i}:${e}`));continue;}const k=groupKey(doc);if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(doc);}
 const groups=[];for(const[key,docs]of grouped){const unitScale=docs[0].unit_scale,effectiveTolerance=explicitTolerance?requestedTolerance:{...requestedTolerance,absolute:requestedTolerance.absolute/unitScale},groupCheck=(code,actual,expected,inputs)=>check(code,actual,expected,inputs,effectiveTolerance,unitScale);const byType=new Map();for(const d of docs){if(byType.has(d.statement_type)){errors.push(`duplicate_statement_type:${key}:${d.statement_type}`);continue;}byType.set(d.statement_type,d);}const checks=[],balance=byType.get("balance_sheet");
  if(balance){const v=values(balance),a=v.get("total_assets")??null,l=v.get("total_liabilities")??null,e=v.get("total_equity")??null;checks.push(groupCheck("balance_sheet_equation",a,l!==null&&e!==null?l+e:null,["total_assets","total_liabilities","total_equity"]));}
  const cash=byType.get("cash_flow");if(cash){const v=values(cash),o=v.get("cash_opening_balance")??null,n=v.get("net_change_in_cash")??null,z=v.get("cash_closing_balance")??null,codes=["cash_fx_effect","cash_impairment_adjustment","cash_acquisition_adjustment","cash_fx_valuation_effect","cash_fx_translation_effect","cash_provision_adjustment"],adj=codes.filter(x=>v.has(x)).map(code=>({code,value:v.get(code)})),bad=adj.some(x=>x.value===null),sum=adj.reduce((s,x)=>s+(x.value??0),0),expected=o!==null&&n!==null&&!bad?o+n+sum:null;checks.push(groupCheck("cash_flow_cash_bridge",z,expected,["cash_opening_balance","net_change_in_cash",...adj.map(x=>x.code),"cash_closing_balance"]));}
  if(cash){
   const v=values(cash),profile=cash.operating_cash_reconciliation||{};
   const adjustmentCodes=profile.adjustment_codes||["depreciation_amortization","impairment_inventories","fair_value_revaluation_gain_reversal","finance_income_reversal","finance_cost","amortized_cost_financial_asset_income_reversal","share_of_associates_profit_reversal","provisions_charge","expected_credit_losses","provisions_no_longer_required","finance_lease_interest","gain_on_sale_fixed_assets_adjustment","foreign_currency_revaluation_difference"];
   const workingCapitalCodes=profile.working_capital_codes||["change_properties_under_development","change_work_in_process","change_inventories","change_trade_and_notes_receivables","change_other_current_assets","change_suppliers_contractors_notes_payable","change_customer_advance_payments","change_other_non_current_liabilities","change_financial_assets_fvtpl","change_creditors_other_credit_balances","provisions_used","income_tax_paid"];
   const sumCodes=codes=>codes.reduce((s,code)=>s+(v.get(code)??0),0);
   const allAvailable=codes=>codes.every(code=>v.has(code)&&v.get(code)!==null);
   const pbtCode=profile.profit_before_tax_code||"profit_before_tax_and_nci",subtotalCode=profile.subtotal_code||"cash_flow_subtotal_before_working_capital";
   const hasIntermediate=typeof profile.operating_cash_before_deductions_code==="string";
   const operatingCode=profile.operating_cash_before_deductions_code||profile.net_operating_cash_code||"cash_from_operations";
   const netOperatingCode=profile.net_operating_cash_code||"cash_from_operations",deductions=profile.post_operating_deduction_codes||[];
   const pbt=v.get(pbtCode)??null,subtotal=v.get(subtotalCode)??null,operatingCash=v.get(operatingCode)??null,netOperatingCash=v.get(netOperatingCode)??null;
   const adjustmentExpected=pbt!==null&&allAvailable(adjustmentCodes)?pbt+sumCodes(adjustmentCodes):null;
   checks.push(groupCheck("operating_cash_pre_working_capital_reconciliation",subtotal,adjustmentExpected,[pbtCode,...adjustmentCodes,subtotalCode]));
   if(hasIntermediate){
    const workingExpected=subtotal!==null&&allAvailable(workingCapitalCodes)?subtotal+sumCodes(workingCapitalCodes):null;
    checks.push(groupCheck("operating_cash_working_capital_reconciliation",operatingCash,workingExpected,[subtotalCode,...workingCapitalCodes,operatingCode]));
    if(deductions.length)checks.push(groupCheck("operating_cash_post_subtotal_deductions_reconciliation",netOperatingCash,operatingCash!==null&&allAvailable(deductions)?operatingCash+sumCodes(deductions):null,[operatingCode,...deductions,netOperatingCode]));
    else if(netOperatingCode!==operatingCode)checks.push(groupCheck("operating_cash_post_subtotal_deductions_reconciliation",netOperatingCash,operatingCash,[operatingCode,netOperatingCode]));
   }else if(deductions.length){
    const finalCodes=[...workingCapitalCodes,...deductions],finalExpected=subtotal!==null&&allAvailable(finalCodes)?subtotal+sumCodes(finalCodes):null;
    checks.push(groupCheck("operating_cash_working_capital_and_post_deductions_reconciliation",netOperatingCash,finalExpected,[subtotalCode,...finalCodes,netOperatingCode]));
   }else{
    const workingExpected=subtotal!==null&&allAvailable(workingCapitalCodes)?subtotal+sumCodes(workingCapitalCodes):null;
    checks.push(groupCheck("operating_cash_working_capital_reconciliation",netOperatingCash,workingExpected,[subtotalCode,...workingCapitalCodes,netOperatingCode]));
   }
  }
  // A declared issuer-specific profile promises these bridges. Missing source values must not silently count as a successful audit.
  if(cash?.operating_cash_reconciliation) for(const item of checks) if(item.code.startsWith("operating_cash_")) item.required=true;
  const unavailable_line_items=docs.flatMap(doc=>(doc.line_items||[]).filter(item=>item.value_state!=="value").map(item=>({statement_type:doc.statement_type,code:item.code,label:item.label,value_state:item.value_state,source_page:item.source_page??null,source_label:item.source_label??null})));
  groups.push({canonical_id:docs[0].instrument.canonical_id,reporting_basis:docs[0].reporting_basis,currency:docs[0].currency,unit_scale:docs[0].unit_scale,tolerance_applied:{absolute_source_units:effectiveTolerance.absolute,absolute_base_currency:effectiveTolerance.absolute*unitScale,relative:effectiveTolerance.relative},period:docs[0].period,available_statements:[...byType.keys()],unavailable_line_items,checks});}
 const counts={pass:0,review:0,unavailable:0};for(const g of groups)for(const x of g.checks)counts[x.status]++;const required_unavailable=groups.reduce((n,g)=>n+g.checks.filter(x=>x.required&&x.status==="unavailable").length,0);return{valid:errors.length===0,errors,tolerance:requestedTolerance,tolerance_unit:explicitTolerance?"source_units":"base_currency",counts,required_unavailable,groups,interpretation:"Checks are diagnostics only. 'review' is not proof of fraud or error; 'unavailable' means required reported line items were not supplied. No values are changed."};
}
function parseArgs(argv){const o={};for(let i=2;i<argv.length;i++)if(argv[i].startsWith("--")&&argv[i+1])o[argv[i++].slice(2)]=argv[i];return o;}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href){const a=parseArgs(process.argv);if(!a.input){console.error("Usage: node scripts/audit-financial-reconciliation.mjs --input statements.json [--out report.json]");process.exit(2);}let input;try{input=JSON.parse(fs.readFileSync(a.input,"utf8"));}catch(e){console.error("Invalid JSON:",e.message);process.exit(2);}const report={schema_version:1,generated_at:new Date().toISOString(),...auditFinancialReconciliation(Array.isArray(input)?input:[input])},out=JSON.stringify(report,null,2)+"\n";if(a.out)fs.writeFileSync(a.out,out);else process.stdout.write(out);if(!report.valid||report.counts.review>0||report.required_unavailable>0)process.exit(1);}
