#!/usr/bin/env node
import fs from "node:fs";
import { validateStatement } from "./validate-financial-statement.mjs";

const TYPES = ["income_statement", "balance_sheet", "cash_flow"];
function groupKey(d) {
  return [d.instrument.canonical_id,d.reporting_basis,d.currency,d.period.start,d.period.end,d.period.kind,d.unit_scale].join("|");
}
function values(doc) {
  return new Map((doc.line_items || []).map(x => [x.code, x.value_state === "value" && Number.isFinite(x.value) ? x.value : null]));
}
function check(code, actual, expected, inputs, tolerance) {
  if (actual === null || expected === null) return { code, status:"unavailable", actual, expected, inputs, reason:"required_line_item_missing_or_unavailable" };
  const difference = actual - expected;
  const allowed = Math.max(tolerance.absolute, Math.abs(expected) * tolerance.relative);
  return { code, status:Math.abs(difference) <= allowed ? "pass" : "review", actual, expected, difference, allowed_difference:allowed, inputs };
}
export function auditFinancialReconciliation(documents, tolerance = { absolute:1, relative:0.005 }) {
  if (!Array.isArray(documents) || documents.length === 0) return { valid:false, errors:["documents_required"], groups:[] };
  if (!Number.isFinite(tolerance.absolute) || tolerance.absolute < 0 || !Number.isFinite(tolerance.relative) || tolerance.relative < 0) return { valid:false, errors:["invalid_tolerance"], groups:[] };
  const errors = [], grouped = new Map();
  for (const [i, doc] of documents.entries()) {
    const admission = validateStatement(doc);
    if (!admission.valid) { errors.push(...admission.errors.map(e => `document_${i}:${e}`)); continue; }
    const key = groupKey(doc);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(doc);
  }
  const groups = [];
  for (const [key, docs] of grouped) {
    const byType = new Map();
    for (const doc of docs) {
      if (byType.has(doc.statement_type)) { errors.push(`duplicate_statement_type:${key}:${doc.statement_type}`); continue; }
      byType.set(doc.statement_type, doc);
    }
    const checks = [];
    const balance = byType.get("balance_sheet");
    if (balance) {
      const v = values(balance);
      const assets = v.get("total_assets") ?? null;
      const liabilities = v.get("total_liabilities") ?? null;
      const equity = v.get("total_equity") ?? null;
      checks.push(check("balance_sheet_equation", assets, liabilities !== null && equity !== null ? liabilities + equity : null,
        ["total_assets","total_liabilities","total_equity"], tolerance));
    }
    const cash = byType.get("cash_flow");
    if (cash) {
      const v = values(cash);
      const opening = v.get("cash_opening_balance") ?? null;
      const change = v.get("net_change_in_cash") ?? null;
      const closing = v.get("cash_closing_balance") ?? null;
      const adjustments = ["cash_fx_effect","cash_impairment_adjustment"]
        .filter(code => v.has(code))
        .map(code => ({ code, value:v.get(code) }));
      const adjustmentUnavailable = adjustments.some(item => item.value === null);
      const adjustmentTotal = adjustments.reduce((sum,item) => sum + (item.value ?? 0),0);
      const expected = opening !== null && change !== null && !adjustmentUnavailable
        ? opening + change + adjustmentTotal : null;
      checks.push(check("cash_flow_cash_bridge", closing, expected,
        ["cash_opening_balance","net_change_in_cash",...adjustments.map(x=>x.code),"cash_closing_balance"], tolerance));
    }
    groups.push({ canonical_id:docs[0].instrument.canonical_id, reporting_basis:docs[0].reporting_basis,
      currency:docs[0].currency, unit_scale:docs[0].unit_scale, period:docs[0].period,
      available_statements:[...byType.keys()], checks });
  }
  const counts = { pass:0, review:0, unavailable:0 };
  for (const g of groups) for (const c of g.checks) counts[c.status]++;
  return { valid:errors.length===0, errors, tolerance, counts, groups,
    interpretation:"Checks are diagnostics only. 'review' is not proof of fraud or error; 'unavailable' means required reported line items were not supplied. No values are changed." };
}
function parseArgs(argv) { const out={}; for(let i=2;i<argv.length;i++) if(argv[i].startsWith("--")&&argv[i+1]) out[argv[i++].slice(2)]=argv[i]; return out; }
if (process.argv[1] && import.meta.url === new URL(process.argv[1],"file:").href) {
  const a=parseArgs(process.argv);
  if(!a.input){console.error("Usage: node scripts/audit-financial-reconciliation.mjs --input statements.json [--out report.json]");process.exit(2);}
  let input; try{input=JSON.parse(fs.readFileSync(a.input,"utf8"));}catch(e){console.error("Invalid JSON:",e.message);process.exit(2);}
  const report={schema_version:1,generated_at:new Date().toISOString(),...auditFinancialReconciliation(Array.isArray(input)?input:[input])};
  const output=JSON.stringify(report,null,2)+"\n"; if(a.out)fs.writeFileSync(a.out,output);else process.stdout.write(output);
  if(!report.valid || report.counts.review>0)process.exit(1);
}
