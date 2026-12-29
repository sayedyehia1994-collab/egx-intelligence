#!/usr/bin/env node
import fs from "node:fs";

const VALID_STATUSES = new Set(["verified","source_symbol_unverified","review_required","blocked"]);
export function buildFundamentalCoverageIndex(tickerMaster, assessmentRegistry) {
  if (!tickerMaster || !Array.isArray(tickerMaster.instruments) || !tickerMaster.instruments.length) {
    throw new Error("ticker_master_instruments_required");
  }
  if (!assessmentRegistry || typeof assessmentRegistry.records !== "object" || !assessmentRegistry.records) {
    throw new Error("fundamental_assessment_records_required");
  }
  const seen = new Set();
  const records = {};
  for (const instrument of tickerMaster.instruments) {
    const ticker = String(instrument.source_ticker || "").replace(/\\.CA$/i, "").trim().toUpperCase();
    if (!ticker) throw new Error("source_ticker_required");
    if (seen.has(ticker)) throw new Error("duplicate_ticker:" + ticker);
    seen.add(ticker);
    const assessment = assessmentRegistry.records[ticker] || null;
    const identityStatus = instrument.identity_status || "unavailable";
    const canonicalId = instrument.canonical_instrument_id || null;
    const identityVerified = identityStatus === "verified" && Boolean(canonicalId);
    const blockers = [];
    let status = "no_admitted_statement_bundle";
    if (!VALID_STATUSES.has(identityStatus)) blockers.push("unknown_identity_status");
    if (!assessment) {
      blockers.push("no_source_backed_primary_statement_bundle");
    } else {
      if (assessment.sourceBacked !== true) blockers.push("statement_bundle_not_source_backed");
      if (!identityVerified) blockers.push("official_instrument_identity_not_verified");
      else if (assessment.canonicalInstrumentId !== canonicalId) blockers.push("statement_instrument_identity_mismatch");
      if (assessment.qualityStatus !== "pass") blockers.push("financial_quality_or_comparability_review_required");
      if (assessment.blockingFlags?.length) blockers.push(...assessment.blockingFlags.map(flag => "financial:" + flag));
      if (!blockers.length) status = "validated_fundamental_assessment";
      else if (assessment.sourceBacked === true && !identityVerified) status = "source_statement_identity_unverified";
      else status = "fundamental_review_required";
    }
    records[ticker] = {
      ticker,
      issuer: instrument.source_name || instrument.source_name_ar || ticker,
      sector: instrument.sector || null,
      industry: instrument.industry || null,
      identityStatus,
      canonicalInstrumentId: canonicalId,
      sourceStatementAvailable: Boolean(assessment?.sourceBacked === true),
      assessmentQualityStatus: assessment?.qualityStatus || "unavailable",
      periodEnd: assessment?.periodEnd || null,
      publicationDate: assessment?.publicationDate || null,
      reportingBasis: assessment?.reportingBasis || null,
      auditStatus: assessment?.auditStatus || null,
      metricCount: assessment?.metricCount || 0,
      status,
      blockers: [...new Set(blockers)].sort()
    };
  }
  const values = Object.values(records);
  const count = status => values.filter(record => record.status === status).length;
  return {
    schema_version: 1,
    generated_from: ["data/reference/ticker-master.json", "data/financial-statements/derived/fundamental-assessment-registry.json"],
    universe: {
      kind: "scanner_symbol_snapshot_not_official_egx_directory",
      sourceSession: tickerMaster.snapshot_session || null,
      sourceRecordCount: tickerMaster.record_count ?? values.length,
      recordCount: values.length
    },
    summary: {
      universeCount: values.length,
      sourceStatementCount: values.filter(record => record.sourceStatementAvailable).length,
      identityVerifiedCount: values.filter(record => record.identityStatus === "verified" && record.canonicalInstrumentId).length,
      validatedAssessmentCount: count("validated_fundamental_assessment"),
      sourceStatementIdentityUnverifiedCount: count("source_statement_identity_unverified"),
      reviewRequiredCount: count("fundamental_review_required"),
      noStatementBundleCount: count("no_admitted_statement_bundle")
    },
    records
  };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) if (argv[i].startsWith("--") && argv[i + 1]) args[argv[i].slice(2)] = argv[++i];
  return args;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  const args = parseArgs(process.argv);
  if (!args.master || !args.assessments || !args.out) {
    console.error("Usage: node scripts/build-fundamental-coverage-index.mjs --master ticker-master.json --assessments fundamental-assessment-registry.json --out coverage.json");
    process.exit(2);
  }
  const master = JSON.parse(fs.readFileSync(args.master, "utf8"));
  const assessments = JSON.parse(fs.readFileSync(args.assessments, "utf8"));
  const report = buildFundamentalCoverageIndex(master, assessments);
  fs.writeFileSync(args.out, JSON.stringify(report, null, 2) + "\n");
}
