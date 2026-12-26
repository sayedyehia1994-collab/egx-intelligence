#!/usr/bin/env node
import fs from "node:fs";
import { validateStatement } from "./validate-financial-statement.mjs";

const TYPES = new Set(["income_statement","balance_sheet","cash_flow"]);
const BASES = new Set(["consolidated","standalone"]);

function keyOf(doc) {
  return [doc.instrument?.canonical_id, doc.reporting_basis, doc.currency, doc.period?.start, doc.period?.end, doc.period?.kind, doc.unit_scale].join("|");
}
function itemMap(doc) {
  return new Map((doc.line_items || []).map(x => [x.code, x]));
}
function numeric(map, code) {
  const item = map.get(code);
  return item && item.value_state === "value" && Number.isFinite(item.value) ? item.value : null;
}
const COMPARABILITY_FLAGS = new Set(["acquisition_during_period","consolidation_perimeter_changed","year_over_year_comparability_limited"]);
const DIRECT_METRIC_IMPACTS = {
  material_fair_value_revaluation_gain: new Set(["operating_margin_pct","net_margin_pct","operating_cash_to_net_profit","return_on_assets_pct","return_on_equity_pct"]),
  non_recurring_bargain_purchase_gain: new Set(["net_margin_pct","operating_cash_to_net_profit","return_on_assets_pct","return_on_equity_pct"]),
  net_profit_includes_non_controlling_interest: new Set(["net_margin_pct","operating_cash_to_net_profit","return_on_assets_pct"]),
  capex_cash_paid_unverified: new Set(["free_cash_flow"])
};
function metric(code, value, formula, inputs, qualityFlags = []) {
  const flags = [...new Set(qualityFlags)].sort();
  const warnings = flags.filter(flag => DIRECT_METRIC_IMPACTS[flag]?.has(code));
  const comparabilityFlags = flags.filter(flag => COMPARABILITY_FLAGS.has(flag));
  return {
    code, value: Number.isFinite(value) ? value : null, formula, inputs,
    status: Number.isFinite(value) ? "calculated" : "unavailable",
    quality_flags: flags,
    warnings,
    comparability_warning: comparabilityFlags.length > 0,
    comparability_flags: comparabilityFlags
  };
}
export function buildFinancialMetrics(documents) {
  const errors = [];
  if (!Array.isArray(documents) || documents.length === 0) return { valid:false, errors:["documents_required"], groups:[] };
  const groups = new Map();
  for (const [index, doc] of documents.entries()) {
    const admission = validateStatement(doc);
    if (!admission.valid) {
      errors.push(...admission.errors.map(error => `document_${index}:${error}`));
      continue;
    }
    if (!TYPES.has(doc.statement_type) || !BASES.has(doc.reporting_basis)) {
      errors.push(`document_${index}:unsupported_statement_or_basis`);
      continue;
    }
    const key = keyOf(doc);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(doc);
  }
  const results = [];
  for (const [key, docs] of groups) {
    const byType = new Map();
    for (const doc of docs) {
      if (byType.has(doc.statement_type)) {
        errors.push("duplicate_statement_type_for_period:" + key + ":" + doc.statement_type);
        continue;
      }
      byType.set(doc.statement_type, doc);
    }
    const income = byType.get("income_statement");
    const balance = byType.get("balance_sheet");
    const cash = byType.get("cash_flow");
    const base = docs[0];
    const metrics = [];
    const qualityFlags = [...new Set(docs.flatMap(doc => doc.quality_flags || []))].sort();
    if (income) {
      const m = itemMap(income);
      const revenue = numeric(m,"revenue");
      const gross = numeric(m,"gross_profit");
      const operating = numeric(m,"operating_profit");
      const net = numeric(m,"net_profit");
      metrics.push(metric("gross_margin_pct", revenue !== null && revenue !== 0 && gross !== null ? gross/revenue*100 : null, "gross_profit / revenue * 100", ["gross_profit","revenue"], qualityFlags));
      metrics.push(metric("operating_margin_pct", revenue !== null && revenue !== 0 && operating !== null ? operating/revenue*100 : null, "operating_profit / revenue * 100", ["operating_profit","revenue"], qualityFlags));
      metrics.push(metric("net_margin_pct", revenue !== null && revenue !== 0 && net !== null ? net/revenue*100 : null, "net_profit / revenue * 100", ["net_profit","revenue"], qualityFlags));
    }
    if (balance) {
      const m = itemMap(balance);
      const currentAssets = numeric(m,"current_assets");
      const currentLiabilities = numeric(m,"current_liabilities");
      const liabilities = numeric(m,"total_liabilities");
      const equity = numeric(m,"total_equity");
      metrics.push(metric("current_ratio", currentLiabilities !== null && currentLiabilities > 0 && currentAssets !== null && currentAssets >= 0 ? currentAssets/currentLiabilities : null, "current_assets / current_liabilities (both inputs must be non-negative and current liabilities positive)", ["current_assets","current_liabilities"], qualityFlags));
      metrics.push(metric("working_capital", currentAssets !== null && currentLiabilities !== null ? currentAssets-currentLiabilities : null, "current_assets - current_liabilities", ["current_assets","current_liabilities"], qualityFlags));
      metrics.push(metric("liabilities_to_assets_pct", liabilities !== null && liabilities >= 0 && numeric(m,"total_assets") !== null && numeric(m,"total_assets") > 0 ? liabilities/numeric(m,"total_assets")*100 : null, "total_liabilities / total_assets * 100 (total assets must be positive; liabilities non-negative)", ["total_liabilities","total_assets"], qualityFlags));
      metrics.push(metric("liabilities_to_equity", equity !== null && equity > 0 && liabilities !== null && liabilities >= 0 ? liabilities/equity : null, "total_liabilities / total_equity", ["total_liabilities","total_equity"], qualityFlags));
    }
    if (income && balance) {
      const im = itemMap(income), bm = itemMap(balance);
      const net = numeric(im,"net_profit");
      const averageAssets = numeric(bm,"average_total_assets");
      const ownersProfitCode = im.has("profit_attributable_to_owners") ? "profit_attributable_to_owners" : "net_profit_attributable_to_parent";
      const ownersProfit = numeric(im,ownersProfitCode);
      const averageOwnersEquity = numeric(bm,"average_parent_equity");
      metrics.push(metric(
        "return_on_assets_pct",
        net !== null && averageAssets !== null && averageAssets > 0 ? net/averageAssets*100 : null,
        "net_profit / average_total_assets * 100 (average_total_assets must be explicitly sourced)",
        ["net_profit","average_total_assets"],
        qualityFlags
      ));
      metrics.push(metric(
        "return_on_equity_pct",
        ownersProfit !== null && averageOwnersEquity !== null && averageOwnersEquity > 0 ? ownersProfit/averageOwnersEquity*100 : null,
        `${ownersProfitCode} / average_parent_equity * 100 (both inputs must be explicitly sourced)`,
        [ownersProfitCode,"average_parent_equity"],
        qualityFlags
      ));
    }
    if (income && cash) {
      const im = itemMap(income), cm = itemMap(cash);
      const net = numeric(im,"net_profit"), revenue = numeric(im,"revenue"), cfo = numeric(cm,"cash_from_operations");
      metrics.push(metric("operating_cash_to_net_profit", net !== null && net !== 0 && cfo !== null ? cfo/net : null, "cash_from_operations / net_profit", ["cash_from_operations","net_profit"], qualityFlags));
      metrics.push(metric("operating_cash_flow_margin_pct", revenue !== null && revenue !== 0 && cfo !== null ? cfo/revenue*100 : null, "cash_from_operations / revenue * 100", ["cash_from_operations","revenue"], qualityFlags));
    }
    if (cash) {
      const cm = itemMap(cash);
      const cfo = numeric(cm,"cash_from_operations");
      const capex = numeric(cm,"capex_outflow");
      metrics.push(metric("free_cash_flow", cfo !== null && capex !== null ? cfo-capex : null, "cash_from_operations - capex_outflow (capex stored as positive outflow)", ["cash_from_operations","capex_outflow"], qualityFlags));
    }
    results.push({
      issuer: base.issuer?.name ?? null,
      canonical_id: base.instrument.canonical_id,
      reporting_basis: base.reporting_basis,
      currency: base.currency,
      unit_scale: base.unit_scale,
      period: base.period,
      quality_flags: qualityFlags,
      comparability_warning: docs.some(doc => (doc.quality_flags || []).includes("year_over_year_comparability_limited")),
      available_statements: [...byType.keys()],
      metrics
    });
  }
  return { valid:errors.length===0, errors, groups:results };
}

function parseArgs(argv) {
  const out={};
  for(let i=2;i<argv.length;i++) if(argv[i].startsWith("--") && argv[i+1]) out[argv[i].slice(2)]=argv[++i];
  return out;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1],"file:").href) {
  const args=parseArgs(process.argv);
  if(!args.input){console.error("Usage: node scripts/build-financial-metrics.mjs --input statements.json [--out metrics.json]");process.exit(2);}
  let input;
  try{input=JSON.parse(fs.readFileSync(args.input,"utf8"));}catch(e){console.error("Invalid JSON:",e.message);process.exit(2);}
  const report={schema_version:1,generated_at:new Date().toISOString(),...buildFinancialMetrics(Array.isArray(input)?input:[input])};
  const output=JSON.stringify(report,null,2)+"\n";
  if(args.out)fs.writeFileSync(args.out,output);else process.stdout.write(output);
  if(!report.valid)process.exit(1);
}
