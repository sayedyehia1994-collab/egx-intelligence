#!/usr/bin/env node
import fs from "node:fs";

const VALID_BASES = new Set(["consolidated", "standalone"]);
const VALID_PERIODS = new Set(["annual", "quarterly", "half_year", "nine_month"]);
const EGX_HOST = "beta.egx.com.eg";
const VALID_SECTOR_SOURCE_TYPES = new Set(["egx_market_summary", "egx_sectoral_index"]);

export function validateSectorEvidenceRegistry(registry) {
  const errors = [];
  if (!registry || typeof registry !== "object" || Array.isArray(registry)) return ["sector_evidence_registry_invalid"];
  if (registry.schema_version !== 1) errors.push("sector_evidence_schema_unsupported");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(registry.observed_at || ""))) errors.push("sector_evidence_observed_at_invalid");
  if (!Array.isArray(registry.records) || registry.records.length === 0) return [...errors, "sector_evidence_records_required"];
  const seenIds = new Set();
  const seenTickers = new Set();
  for (const item of registry.records) {
    if (!item || typeof item !== "object" || Array.isArray(item)) { errors.push("sector_evidence_record_invalid"); continue; }
    if (typeof item.ticker !== "string" || !item.ticker.trim()) errors.push("sector_evidence_ticker_missing");
    if (typeof item.canonical_id !== "string" || !/^EGS[A-Z0-9]{9}$/.test(item.canonical_id)) errors.push("sector_evidence_canonical_id_invalid");
    if (seenIds.has(item.canonical_id) || seenTickers.has(item.ticker)) errors.push("sector_evidence_duplicate_identity");
    seenIds.add(item.canonical_id); seenTickers.add(item.ticker);
    if (item.status === "verified") {
      if (typeof item.sector_code !== "string" || !/^[a-z][a-z0-9_]{1,39}$/.test(item.sector_code)) errors.push("sector_evidence_code_invalid");
      if (typeof item.sector_label !== "string" || !item.sector_label.trim()) errors.push("sector_evidence_label_missing");
      if (!VALID_SECTOR_SOURCE_TYPES.has(item.source_type)) errors.push("sector_evidence_source_type_unapproved");
      try {
        const url = new URL(item.sector_source_url);
        if (url.protocol !== "https:" || url.hostname !== EGX_HOST) errors.push("sector_evidence_source_not_official_egx");
      } catch { errors.push("sector_evidence_source_url_invalid"); }
    } else if (item.status === "unverified") {
      if (item.sector_code !== null || item.sector_label !== null || item.sector_source_url !== null || item.source_type !== null) {
        errors.push("unverified_sector_must_not_carry_classification");
      }
    } else errors.push("sector_evidence_status_invalid");
  }
  return [...new Set(errors)];
}

function resolveSectorEvidence(record, registry) {
  const matches = registry.records.filter(item =>
    item.canonical_id === record?.canonical_id && item.ticker === record?.ticker
  );
  if (matches.length !== 1) return { errors: ["sector_evidence_identity_not_uniquely_matched"] };
  const evidence = matches[0];
  if (evidence.status !== "verified") return { errors: ["sector_unverified"] };
  return { evidence, errors: [] };
}

function validatePeer(record, evidence) {
  const errors = [];
  if (!record || typeof record !== "object" || Array.isArray(record)) return ["invalid_record"];
  if (typeof record.canonical_id !== "string" || !record.canonical_id.trim()) errors.push("canonical_id_missing");
  if (typeof record.ticker !== "string" || !record.ticker.trim()) errors.push("ticker_missing");
  if (!evidence?.sector_code) errors.push("sector_unverified");
  if (record.sector_code && evidence?.sector_code && record.sector_code !== evidence.sector_code) errors.push("sector_code_registry_mismatch");
  if (!VALID_BASES.has(record.reporting_basis)) errors.push("reporting_basis_invalid");
  if (!VALID_PERIODS.has(record.period?.kind)) errors.push("period_kind_invalid");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(record.period?.start || "")) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(String(record.period?.end || "")) ||
      record.period.start > record.period.end) errors.push("period_range_invalid");
  if (!/^[A-Z]{3}$/.test(String(record.currency || ""))) errors.push("currency_invalid");
  if (!Number.isFinite(record.unit_scale) || record.unit_scale <= 0) errors.push("unit_scale_invalid");
  if (record.audit_status !== "audited") errors.push("audited_source_required");
  return errors;
}

function cohortKey(record, evidence) {
  return [evidence.sector_code, record.reporting_basis, record.currency, record.unit_scale,
    record.period.kind, record.period.start, record.period.end].join("|");
}

export function buildFinancialComparabilityAudit(records, sectorEvidenceRegistry) {
  if (!Array.isArray(records) || records.length === 0) {
    return { valid: false, errors: ["records_required"], eligible_cohorts: [], excluded: [] };
  }
  const registryErrors = validateSectorEvidenceRegistry(sectorEvidenceRegistry);
  if (registryErrors.length) {
    return { valid: false, errors: registryErrors, eligible_cohorts: [], excluded: [] };
  }
  const excluded = [];
  const candidates = new Map();
  for (const record of records) {
    const resolved = resolveSectorEvidence(record, sectorEvidenceRegistry);
    const errors = [...resolved.errors, ...validatePeer(record, resolved.evidence)];
    if (errors.length) {
      excluded.push({ ticker: record?.ticker ?? null, canonical_id: record?.canonical_id ?? null, reasons: [...new Set(errors)] });
      continue;
    }
    const key = cohortKey(record, resolved.evidence);
    if (!candidates.has(key)) candidates.set(key, []);
    candidates.get(key).push({ record, evidence: resolved.evidence });
  }
  const eligible_cohorts = [];
  for (const [key, peers] of candidates) {
    if (peers.length < 2) {
      for (const peer of peers) excluded.push({
        ticker: peer.record.ticker, canonical_id: peer.record.canonical_id,
        reasons: ["no_peer_in_exact_sector_basis_currency_unit_period_cohort"]
      });
      continue;
    }
    eligible_cohorts.push({
      cohort_key: key,
      sector_code: peers[0].evidence.sector_code,
      sector_label: peers[0].evidence.sector_label,
      reporting_basis: peers[0].record.reporting_basis,
      currency: peers[0].record.currency,
      unit_scale: peers[0].record.unit_scale,
      period: peers[0].record.period,
      members: peers.map(peer => ({ ticker: peer.record.ticker, canonical_id: peer.record.canonical_id }))
    });
  }
  return {
    valid: true,
    input_count: records.length,
    eligible_count: eligible_cohorts.reduce((sum, cohort) => sum + cohort.members.length, 0),
    excluded_count: excluded.length,
    eligible_cohorts,
    excluded,
    sector_evidence_observed_at: sectorEvidenceRegistry.observed_at,
    policy: "Peer comparisons resolve sector only from the versioned EGX evidence registry. A verified exact issuer identity, EGX-hosted source, approved source type, audited statements, and exact reporting basis, currency, unit scale, and period are required. Caller-supplied sector URLs are never accepted as proof. No metric values are recalculated or ranked."
  };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) if (argv[i].startsWith("--") && argv[i + 1]) out[argv[i].slice(2)] = argv[++i];
  return out;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  const args = parseArgs(process.argv);
  if (!args.input) { console.error("Usage: node scripts/audit-financial-comparability.mjs --input records.json [--sector-evidence data/reference/sector-classification-evidence.json] [--out report.json]"); process.exit(2); }
  let records, sectorEvidenceRegistry;
  try {
    records = JSON.parse(fs.readFileSync(args.input, "utf8"));
    sectorEvidenceRegistry = JSON.parse(fs.readFileSync(args["sector-evidence"] || "data/reference/sector-classification-evidence.json", "utf8"));
  } catch (error) { console.error("Invalid input or sector evidence JSON:", error.message); process.exit(2); }
  const report = { schema_version: 2, generated_at: new Date().toISOString(), ...buildFinancialComparabilityAudit(records, sectorEvidenceRegistry) };
  const output = JSON.stringify(report, null, 2) + "\n";
  if (args.out) fs.writeFileSync(args.out, output); else process.stdout.write(output);
  if (!report.valid) process.exit(1);
}
