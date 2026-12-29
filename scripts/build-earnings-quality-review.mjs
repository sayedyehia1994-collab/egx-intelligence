#!/usr/bin/env node
import fs from "node:fs";

const OBSERVATION_LABELS = {
  non_recurring_bargain_purchase_gain: "Net profit and return metrics include a flagged non-recurring bargain-purchase gain.",
  material_fair_value_revaluation_gain: "Reported operating/net performance includes a material fair-value revaluation gain.",
  net_profit_includes_non_controlling_interest: "The indexed net-profit basis includes non-controlling interests.",
  acquisition_during_period: "An acquisition occurred during the reporting period.",
  consolidation_perimeter_changed: "The consolidation perimeter changed during the period.",
  year_over_year_comparability_limited: "Year-over-year comparability is explicitly limited.",
  capex_cash_paid_unverified: "Cash capital expenditure is not verified; free cash flow is unavailable."
};

function metric(record, code) {
  return Array.isArray(record?.metrics) ? record.metrics.find(item => item.code === code) ?? null : null;
}

export function buildEarningsQualityReview(index) {
  if (!index || index.schema_version !== 1 || !index.records || typeof index.records !== "object" || Array.isArray(index.records)) {
    throw new Error("invalid_financial_metrics_index");
  }
  const issuers = Object.entries(index.records).sort(([a], [b]) => a.localeCompare(b)).map(([ticker, record]) => {
    const flags = Array.isArray(record.quality_flags) ? [...new Set(record.quality_flags)].sort() : [];
    const observations = flags.filter(flag => OBSERVATION_LABELS[flag]).map(flag => ({ code: flag, description: OBSERVATION_LABELS[flag] }));
    const cashConversion = metric(record, "operating_cash_to_net_profit");
    const freeCashFlow = metric(record, "free_cash_flow");
    return {
      ticker,
      canonicalId: record.canonical_id ?? null,
      issuer: record.issuer ?? null,
      period: record.period ?? null,
      reportingBasis: record.reporting_basis ?? null,
      currency: record.currency ?? null,
      auditStatus: record.audit_status ?? "unknown",
      sourceUrls: Array.isArray(record.source_urls) ? record.source_urls : [],
      qualityFlags: flags,
      observations,
      operatingCashToNetProfit: cashConversion ? {
        value: cashConversion.value,
        status: cashConversion.status,
        warnings: cashConversion.warnings ?? [],
        interpretation: typeof cashConversion.value === "number" && Number.isFinite(cashConversion.value)
          ? cashConversion.value < 1
            ? "Operating cash flow was below indexed net profit for this reporting period; this is a descriptive observation, not a fraud or manipulation finding."
            : "Operating cash flow was at least equal to indexed net profit for this reporting period."
          : "Cash-conversion ratio is unavailable or not calculated."
      } : { value: null, status: "unavailable", warnings: [], interpretation: "Operating cash conversion metric is absent from the index." },
      freeCashFlow: freeCashFlow ? {
        value: freeCashFlow.value,
        status: freeCashFlow.status,
        warnings: freeCashFlow.warnings ?? [],
        interpretation: freeCashFlow.status === "unavailable" || freeCashFlow.value === null
          ? "Free cash flow is unavailable; no capital-expenditure amount is inferred."
          : "Free cash flow is available in the audited metrics index."
      } : { value: null, status: "unavailable", warnings: [], interpretation: "Free cash flow metric is absent from the index." }
    };
  });
  return {
    schemaVersion: 1,
    status: "research_only",
    generatedFrom: "audited_financial_metrics_index",
    asOf: index.asof ?? null,
    issuerCount: issuers.length,
    coverageWarning: "This review covers only issuers present in the source index; it is not full-EGX coverage. Observations are descriptive, not scores, rankings, audit opinions, or fraud findings.",
    scoring: false,
    ranking: false,
    issuers
  };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) if (argv[i].startsWith("--") && argv[i + 1]) args[argv[i].slice(2)] = argv[++i];
  return args;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  const args = parseArgs(process.argv);
  if (!args.input || !args.out) {
    console.error("Usage: node scripts/build-earnings-quality-review.mjs --input financial-metrics-index.json --out earnings-quality-review.json");
    process.exit(2);
  }
  const input = JSON.parse(fs.readFileSync(args.input, "utf8"));
  fs.writeFileSync(args.out, JSON.stringify(buildEarningsQualityReview(input), null, 2) + "\n");
}
