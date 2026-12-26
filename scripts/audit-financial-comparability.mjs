#!/usr/bin/env node
import fs from "node:fs";

const VALID_BASES = new Set(["consolidated", "standalone"]);
const VALID_PERIODS = new Set(["annual", "quarterly", "half_year", "nine_month"]);

function validatePeer(record) {
  const errors = [];
  if (!record || typeof record !== "object" || Array.isArray(record)) return ["invalid_record"];
  if (typeof record.canonical_id !== "string" || !record.canonical_id.trim()) errors.push("canonical_id_missing");
  if (typeof record.ticker !== "string" || !record.ticker.trim()) errors.push("ticker_missing");
  if (typeof record.sector_code !== "string" || !/^[a-z][a-z0-9_]{1,39}$/.test(record.sector_code)) errors.push("sector_unverified");
  if (typeof record.sector_source_url !== "string" || !/^https?:\/\//.test(record.sector_source_url)) errors.push("sector_source_missing");
  if (!VALID_BASES.has(record.reporting_basis)) errors.push("reporting_basis_invalid");
  if (!VALID_PERIODS.has(record.period?.kind)) errors.push("period_kind_invalid");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(record.period?.start || "")) || !/^\d{4}-\d{2}-\d{2}$/.test(String(record.period?.end || "")) || record.period.start > record.period.end) errors.push("period_range_invalid");
  if (!/^[A-Z]{3}$/.test(String(record.currency || ""))) errors.push("currency_invalid");
  if (!Number.isFinite(record.unit_scale) || record.unit_scale <= 0) errors.push("unit_scale_invalid");
  if (record.audit_status !== "audited") errors.push("audited_source_required");
  return errors;
}

function cohortKey(record) {
  return [record.sector_code, record.reporting_basis, record.currency, record.unit_scale,
    record.period.kind, record.period.start, record.period.end].join("|");
}

export function buildFinancialComparabilityAudit(records) {
  if (!Array.isArray(records) || records.length === 0) {
    return { valid: false, errors: ["records_required"], eligible_cohorts: [], excluded: [] };
  }
  const excluded = [];
  const candidates = new Map();
  for (const record of records) {
    const errors = validatePeer(record);
    if (errors.length) {
      excluded.push({ ticker: record?.ticker ?? null, canonical_id: record?.canonical_id ?? null, reasons: errors });
      continue;
    }
    const key = cohortKey(record);
    if (!candidates.has(key)) candidates.set(key, []);
    candidates.get(key).push(record);
  }
  const eligible_cohorts = [];
  for (const [key, peers] of candidates) {
    if (peers.length < 2) {
      for (const peer of peers) excluded.push({
        ticker: peer.ticker, canonical_id: peer.canonical_id,
        reasons: ["no_peer_in_exact_sector_basis_currency_unit_period_cohort"]
      });
      continue;
    }
    eligible_cohorts.push({
      cohort_key: key,
      sector_code: peers[0].sector_code,
      reporting_basis: peers[0].reporting_basis,
      currency: peers[0].currency,
      unit_scale: peers[0].unit_scale,
      period: peers[0].period,
      members: peers.map(peer => ({ ticker: peer.ticker, canonical_id: peer.canonical_id }))
    });
  }
  return {
    valid: true,
    input_count: records.length,
    eligible_count: eligible_cohorts.reduce((sum, cohort) => sum + cohort.members.length, 0),
    excluded_count: excluded.length,
    eligible_cohorts,
    excluded,
    policy: "Peer comparisons require an explicitly sourced sector classification and exact match on reporting basis, currency, unit scale, and period. Only audited statements qualify. No metric values are recalculated or ranked."
  };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) if (argv[i].startsWith("--") && argv[i + 1]) out[argv[i].slice(2)] = argv[++i];
  return out;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  const args = parseArgs(process.argv);
  if (!args.input) { console.error("Usage: node scripts/audit-financial-comparability.mjs --input records.json [--out report.json]"); process.exit(2); }
  let records;
  try { records = JSON.parse(fs.readFileSync(args.input, "utf8")); } catch (error) { console.error("Invalid JSON:", error.message); process.exit(2); }
  const report = { schema_version: 1, generated_at: new Date().toISOString(), ...buildFinancialComparabilityAudit(records) };
  const output = JSON.stringify(report, null, 2) + "\n";
  if (args.out) fs.writeFileSync(args.out, output); else process.stdout.write(output);
  if (!report.valid) process.exit(1);
}
