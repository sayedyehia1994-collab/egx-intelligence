#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { auditFinancialReconciliation } from "./audit-financial-reconciliation.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SAMPLES = [
  { ticker: "BONY", path: "data/financial-statements/samples/bonyan-2025-audited.json" },
  { ticker: "ETRS", path: "data/financial-statements/samples/egytrans-2025-consolidated.json" },
  { ticker: "FWRY", path: "data/financial-statements/samples/fawry-2025-consolidated.json" },
  { ticker: "TMGH", path: "data/financial-statements/samples/tmg-holding-2025-consolidated.json" }
];

export function buildFinancialReconciliationIndex(root = ROOT) {
  const records = {};
  let asof = "";
  for (const sample of SAMPLES) {
    const filePath = path.join(root, sample.path);
    const documents = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const report = auditFinancialReconciliation(documents);
    const checks = report.groups.flatMap(group => group.checks.map(check => ({
      code: check.code,
      status: check.status,
      required: check.required === true,
      actual: check.actual ?? null,
      expected: check.expected ?? null,
      difference_base_currency: check.difference_base_currency ?? null,
      allowed_difference_base_currency: check.allowed_difference_base_currency ?? null,
      inputs: check.inputs || [],
      reason: check.reason || null
    })));
    const counts = report.counts || { pass: 0, review: 0, unavailable: 0 };
    const requiredUnavailable = report.required_unavailable || 0;
    const status = !report.valid
      ? "invalid"
      : counts.review > 0 || requiredUnavailable > 0
        ? "review_required"
        : counts.pass === 0
          ? "unavailable"
          : counts.unavailable > 0
            ? "pass_with_unavailable"
            : "pass";
    const first = documents[0] || {};
    const periodEnd = first.period?.end || "";
    if (periodEnd > asof) asof = periodEnd;
    records[sample.ticker] = {
      ticker: sample.ticker,
      canonical_id: first.instrument?.canonical_id || null,
      issuer: first.issuer?.name || sample.ticker,
      period: first.period || null,
      reporting_basis: first.reporting_basis || null,
      currency: first.currency || null,
      unit_scale: first.unit_scale ?? null,
      audit_status: documents.every(doc => doc.publication?.audit_status === "audited") ? "audited" : "not_confirmed",
      source_url: first.source?.url || null,
      source_id: first.source?.id || null,
      valid: report.valid === true,
      status,
      counts,
      required_unavailable: requiredUnavailable,
      errors: report.errors || [],
      checks
    };
  }
  return {
    schema_version: 1,
    asof,
    policy: "Arithmetic diagnostics only; review is not proof of error or fraud, and unavailable is never treated as zero.",
    records
  };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith("--") && argv[i + 1]) args[argv[i++].slice(2)] = argv[i];
  }
  return args;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = parseArgs(process.argv);
  const report = buildFinancialReconciliationIndex();
  const output = JSON.stringify(report, null, 2) + "\n";
  if (args.out) fs.writeFileSync(args.out, output);
  else process.stdout.write(output);
  console.log("Financial reconciliation dashboard index:", Object.keys(report.records).length, "issuer samples");
}
