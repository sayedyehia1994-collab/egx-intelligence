#!/usr/bin/env node
import fs from "node:fs";

const REQUIRED = ["schema_version","source","issuer","instrument","statement_type","period","reporting_basis","currency","unit_scale","publication","line_items"];
const STATEMENTS = new Set(["income_statement","balance_sheet","cash_flow"]);
const PERIODS = new Set(["annual","quarterly","half_year","nine_month"]);
const BASES = new Set(["consolidated","standalone"]);
const STATUSES = new Set(["audited","reviewed","management","unknown"]);
const QUALITY_FLAGS = new Set([
  "acquisition_during_period",
  "consolidation_perimeter_changed",
  "year_over_year_comparability_limited",
  "pro_forma_disclosure_available",
  "weighted_average_share_count_required",
  "capex_cash_paid_unverified",
  "non_recurring_bargain_purchase_gain",
  "material_fair_value_revaluation_gain",
  "net_profit_includes_non_controlling_interest"
]);
const ID = /^[A-Z0-9][A-Z0-9._-]{1,31}$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value) {
  if (!ISO.test(String(value || ""))) return false;
  const d = new Date(value + "T00:00:00Z");
  return !Number.isNaN(d.valueOf()) && d.toISOString().slice(0,10) === value;
}

export function validateStatement(doc) {
  const errors = [];
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return { valid:false, errors:["document_must_be_object"] };
  for (const key of REQUIRED) if (!(key in doc)) errors.push("missing_" + key);
  if (doc.schema_version !== 1) errors.push("unsupported_schema_version");
  if (!doc.source || typeof doc.source.id !== "string" || !doc.source.id.trim()) errors.push("invalid_source_id");
  if (!doc.source || typeof doc.source.url !== "string" || !/^https?:\/\//.test(doc.source.url)) errors.push("invalid_source_url");
  if (!doc.source || !validDate(String(doc.source.retrieved_at || "").slice(0,10))) errors.push("invalid_source_retrieved_at");
  if (!doc.issuer || typeof doc.issuer.name !== "string" || !doc.issuer.name.trim()) errors.push("invalid_issuer_name");
  if (!doc.instrument || typeof doc.instrument.source_ticker !== "string" || !ID.test(doc.instrument.source_ticker)) errors.push("invalid_source_ticker");
  if (!doc.instrument || typeof doc.instrument.canonical_id !== "string" || !doc.instrument.canonical_id.trim()) errors.push("missing_verified_canonical_id");
  if (!STATEMENTS.has(doc.statement_type)) errors.push("invalid_statement_type");
  if (!doc.period || !validDate(doc.period.start) || !validDate(doc.period.end) || doc.period.start > doc.period.end) errors.push("invalid_period_range");
  if (!doc.period || !PERIODS.has(doc.period.kind)) errors.push("invalid_period_kind");
  if (!BASES.has(doc.reporting_basis)) errors.push("invalid_reporting_basis");
  if (!/^[A-Z]{3}$/.test(String(doc.currency || ""))) errors.push("invalid_currency");
  if (!Number.isFinite(doc.unit_scale) || doc.unit_scale <= 0) errors.push("invalid_unit_scale");
  if (!doc.publication || !validDate(doc.publication.published_at) || !STATUSES.has(doc.publication.audit_status)) errors.push("invalid_publication_metadata");
  if (doc.quality_flags !== undefined) {
    if (!Array.isArray(doc.quality_flags)) errors.push("invalid_quality_flags");
    else {
      const seenFlags = new Set();
      for (const flag of doc.quality_flags) {
        if (typeof flag !== "string" || !QUALITY_FLAGS.has(flag)) errors.push("unknown_quality_flag:" + String(flag));
        else if (seenFlags.has(flag)) errors.push("duplicate_quality_flag:" + flag);
        else seenFlags.add(flag);
      }
    }
  }
  if (!Array.isArray(doc.line_items) || doc.line_items.length === 0) errors.push("line_items_required");
  const seen = new Set();
  for (const [i, item] of (Array.isArray(doc.line_items) ? doc.line_items : []).entries()) {
    if (!item || typeof item !== "object") { errors.push(`line_item_${i}_invalid`); continue; }
    if (typeof item.code !== "string" || !/^[a-z][a-z0-9_.-]{1,63}$/.test(item.code)) errors.push(`line_item_${i}_invalid_code`);
    else if (seen.has(item.code)) errors.push(`duplicate_line_item_${item.code}`);
    else seen.add(item.code);
    if (typeof item.label !== "string" || !item.label.trim()) errors.push(`line_item_${i}_missing_label`);
    if (item.value !== null && !Number.isFinite(item.value)) errors.push(`line_item_${i}_invalid_value`);
    if (!["value","missing","not_applicable"].includes(item.value_state)) errors.push(`line_item_${i}_invalid_value_state`);
    if (item.value_state === "value" && !Number.isFinite(item.value)) errors.push(`line_item_${i}_value_state_without_number`);
    if (item.value_state !== "value" && item.value !== null) errors.push(`line_item_${i}_nonvalue_state_must_be_null`);
    if (item.source_page !== null && item.source_page !== undefined && (!Number.isInteger(item.source_page) || item.source_page < 1)) errors.push(`line_item_${i}_invalid_source_page`);
  }
  if (doc.operating_cash_reconciliation !== undefined) {
    const profile = doc.operating_cash_reconciliation;
    if (doc.statement_type !== "cash_flow") errors.push("operating_cash_profile_requires_cash_flow_statement");
    if (!profile || typeof profile !== "object" || Array.isArray(profile)) errors.push("invalid_operating_cash_reconciliation_profile");
    else {
      const allowedProfileKeys = new Set(["profit_before_tax_code","subtotal_code","operating_cash_before_deductions_code","net_operating_cash_code","adjustment_codes","working_capital_codes","post_operating_deduction_codes"]);
      for (const key of Object.keys(profile)) if (!allowedProfileKeys.has(key)) errors.push("unknown_operating_cash_profile_key:" + key);

      // An issuer-specific profile must define both arithmetic bridges explicitly.
      // Empty arrays would otherwise turn a real reconciliation into a subtotal-only tautology.
      for (const key of ["profit_before_tax_code","subtotal_code","net_operating_cash_code","adjustment_codes","working_capital_codes"]) {
        if (!(key in profile)) errors.push("missing_operating_cash_profile_field:" + key);
        else if (profile[key] === undefined) errors.push("undefined_operating_cash_profile_field:" + key);
      }
      if (Object.keys(profile).length === 0) errors.push("empty_operating_cash_reconciliation_profile");

      for (const key of ["profit_before_tax_code","subtotal_code","operating_cash_before_deductions_code","net_operating_cash_code"]) {
        if (key in profile && (typeof profile[key] !== "string" || !/^[a-z][a-z0-9_.-]{1,63}$/.test(profile[key]))) errors.push("invalid_operating_cash_profile_code:" + key);
      }
      if (profile.net_operating_cash_code !== undefined && profile.net_operating_cash_code !== "cash_from_operations") errors.push("operating_cash_profile_net_target_must_match_cash_from_operations");
      for (const key of ["adjustment_codes","working_capital_codes","post_operating_deduction_codes"]) {
        if (key in profile) {
          if (!Array.isArray(profile[key])) errors.push("invalid_operating_cash_profile_list:" + key);
          else {
            if (["adjustment_codes","working_capital_codes"].includes(key) && profile[key].length === 0) errors.push("empty_operating_cash_profile_list:" + key);
            const seenCodes = new Set();
            for (const code of profile[key]) {
              if (typeof code !== "string" || !/^[a-z][a-z0-9_.-]{1,63}$/.test(code)) errors.push("invalid_operating_cash_profile_item:" + key);
              else if (seenCodes.has(code)) errors.push("duplicate_operating_cash_profile_item:" + key + ":" + code);
              else seenCodes.add(code);
            }
          }
        }
      }
      const roleEntries = [];
      for (const key of ["profit_before_tax_code","subtotal_code","operating_cash_before_deductions_code","net_operating_cash_code"]) if (typeof profile[key] === "string" && /^[a-z][a-z0-9_.-]{1,63}$/.test(profile[key])) roleEntries.push([key, profile[key]]);
      for (const key of ["adjustment_codes","working_capital_codes","post_operating_deduction_codes"]) if (Array.isArray(profile[key])) for (const code of profile[key]) if (typeof code === "string" && /^[a-z][a-z0-9_.-]{1,63}$/.test(code)) roleEntries.push([key, code]);
      const roleByCode = new Map();
      for (const [role, code] of roleEntries) {
        if (roleByCode.has(code)) errors.push("duplicate_operating_cash_profile_reference:" + code + ":" + roleByCode.get(code) + ":" + role);
        else roleByCode.set(code, role);
      }
    }
  }
  if (doc.operating_cash_reconciliation && typeof doc.operating_cash_reconciliation === "object" && !Array.isArray(doc.operating_cash_reconciliation)) {
    const profile = doc.operating_cash_reconciliation;
    for (const key of ["profit_before_tax_code","subtotal_code","operating_cash_before_deductions_code","net_operating_cash_code"]) {
      const code = profile[key];
      if (typeof code === "string" && /^[a-z][a-z0-9_.-]{1,63}$/.test(code) && !seen.has(code)) errors.push("unknown_operating_cash_profile_reference:" + key + ":" + code);
    }
    for (const key of ["adjustment_codes","working_capital_codes","post_operating_deduction_codes"]) {
      if (Array.isArray(profile[key])) for (const code of profile[key]) {
        if (typeof code === "string" && /^[a-z][a-z0-9_.-]{1,63}$/.test(code) && !seen.has(code)) errors.push("unknown_operating_cash_profile_reference:" + key + ":" + code);
      }
    }
  }
  return { valid:errors.length===0, errors };
}

function args(argv) {
  const out = {};
  for (let i=2;i<argv.length;i++) if (argv[i].startsWith("--") && argv[i+1]) out[argv[i].slice(2)] = argv[++i];
  return out;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  const a=args(process.argv);
  if (!a.input) { console.error("Usage: node scripts/validate-financial-statement.mjs --input FILE [--out FILE]"); process.exit(2); }
  let input;
  try { input=JSON.parse(fs.readFileSync(a.input,"utf8")); } catch(e) { console.error("Invalid JSON:",e.message); process.exit(2); }
  const docs=Array.isArray(input)?input:[input];
  const results=docs.map((doc,index)=>({index,...validateStatement(doc)}));
  const report={schema_version:1,checked_at:new Date().toISOString(),documents:docs.length,valid:results.filter(x=>x.valid).length,invalid:results.filter(x=>!x.valid).length,results};
  const json=JSON.stringify(report,null,2)+"\n";
  if(a.out) fs.writeFileSync(a.out,json); else process.stdout.write(json);
  if(report.invalid) process.exit(1);
}
