import assert from "node:assert/strict";
import fs from "node:fs";
import { buildFundamentalCoverageIndex } from "./build-fundamental-coverage-index.mjs";

const master = JSON.parse(fs.readFileSync("data/reference/ticker-master.json", "utf8"));
const assessments = JSON.parse(fs.readFileSync("data/financial-statements/derived/fundamental-assessment-registry.json", "utf8"));
const report = buildFundamentalCoverageIndex(master, assessments);
const committed = JSON.parse(fs.readFileSync("data/financial-statements/derived/fundamental-coverage-index.json", "utf8"));
assert.deepEqual(committed, report, "committed full-universe coverage index must rebuild exactly from source registries");
assert.equal(report.universe.kind, "scanner_symbol_snapshot_not_official_egx_directory");
assert.equal(report.summary.universeCount, master.instruments.length);
assert.equal(report.summary.sourceStatementCount, 4);
assert.equal(report.summary.identityVerifiedCount, 0);
assert.equal(report.summary.validatedAssessmentCount, 0);
assert.equal(report.summary.sourceStatementIdentityUnverifiedCount, 4);
assert.equal(report.summary.noStatementBundleCount, master.instruments.length - 4);
for (const ticker of ["ETRS", "TMGH", "FWRY", "BONY"]) {
  const record = report.records[ticker];
  assert.equal(record.sourceStatementAvailable, true);
  assert.equal(record.status, "source_statement_identity_unverified");
  assert.ok(record.blockers.includes("official_instrument_identity_not_verified"));
  assert.ok(record.blockers.includes("financial_quality_or_comparability_review_required"));
}
for (const ticker of Object.keys(assessments.records)) assert.ok(report.records[ticker]);
const verifiedMaster = structuredClone(master);
const verified = verifiedMaster.instruments.find(item => item.source_ticker === "FWRY");
verified.identity_status = "verified";
verified.canonical_instrument_id = assessments.records.FWRY.canonicalInstrumentId;
const verifiedReport = buildFundamentalCoverageIndex(verifiedMaster, assessments);
assert.equal(verifiedReport.records.FWRY.status, "fundamental_review_required");
assert.ok(verifiedReport.records.FWRY.blockers.includes("financial_quality_or_comparability_review_required"));
const passingAssessments = structuredClone(assessments);
passingAssessments.records.FWRY.qualityStatus = "pass";
passingAssessments.records.FWRY.blockingFlags = [];
const passingReport = buildFundamentalCoverageIndex(verifiedMaster, passingAssessments);
assert.equal(passingReport.records.FWRY.status, "validated_fundamental_assessment");
assert.throws(() => buildFundamentalCoverageIndex({...master, instruments:[master.instruments[0],master.instruments[0]]}, assessments), /duplicate_ticker/);
console.log("Fundamental coverage index PASS: universe denominator, source coverage, identity and quality gates remain explicit.");
