import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { reconcileTickerMaster, normalizeReutersCode, isValidEgyptianIsin, hashNormalizedSecurities } from "./reconcile-ticker-identities.mjs";

assert.equal(normalizeReutersCode("abuk"), "ABUK.CA");
assert.equal(normalizeReutersCode("ABUK.CA"), "ABUK.CA");
assert.equal(normalizeReutersCode(" "), null);
assert.equal(isValidEgyptianIsin("EGS38191C010"), true);
assert.equal(isValidEgyptianIsin("EGS12345C010"), false, "checksum-invalid ISIN must be rejected");
assert.equal(isValidEgyptianIsin("EGS38191C01S"), false, "ISIN check digit must be numeric");
assert.equal(isValidEgyptianIsin("US0378331005"), false, "non-Egyptian ISIN must be rejected");

const master = { instruments: [
  { source_ticker: "ABUK", source_name: "Abou Kir Fertilizers" },
  { source_ticker: "OLDX", source_name: "Name intentionally similar to another issuer" },
  { source_ticker: "MISS", source_name: "No ISIN issuer" },
  { source_ticker: "DUPL", source_name: "Duplicate official code" },
  { source_ticker: "SHR1", source_name: "Duplicate ISIN A" },
  { source_ticker: "SHR2", source_name: "Duplicate ISIN B" }
] };
const captureBytes = Buffer.from("retained original EGX directory capture fixture");
const captureSha256 = createHash("sha256").update(captureBytes).digest("hex");
const directory = {
  source_url: "https://beta.egx.com.eg/en/listed/stocks",
  retrieved_at: "2026-12-26T10:00:00+02:00",
  capture: { sha256: captureSha256, source_document_path: "evidence/egx-directory-capture.bin", normalization_method: "test_fixture_json_mapping", normalizer_version: "test-1.0.0", normalized_securities_sha256: "", page_count: 1, pages_captured: 1, reported_total: 7, pages: [{ page_number: 1, row_count: 7 }] },
  securities: [
    { reuters_code: "ABUK.CA", isin: "EGS38191C010", company_name: "Abou Kir Fertilizers", page_number: 1 },
    { reuters_code: "MISS.CA", isin: "", company_name: "No ISIN issuer", page_number: 1 },
    { reuters_code: "DUPL.CA", isin: "EGS12346C010", company_name: "Duplicate A", page_number: 1 },
    { reuters_code: "DUPL.CA", isin: "EGS12346C010", company_name: "Duplicate B", page_number: 1 },
    { reuters_code: "SHR1.CA", isin: "EGS12346C010", company_name: "Duplicate ISIN A", page_number: 1 },
    { reuters_code: "SHR2.CA", isin: "EGS12346C010", company_name: "Duplicate ISIN B", page_number: 1 },
    { reuters_code: "OTHER.CA", isin: "EGS12347C018", company_name: "Official only", page_number: 1 }
  ]
};
directory.capture.normalized_securities_sha256 = hashNormalizedSecurities(directory.securities);
const report = reconcileTickerMaster(master, directory, captureBytes);
assert.equal(report.records.find(x => x.source_ticker === "ABUK").status, "verified_exact_reuters_and_isin");
assert.equal(report.records.find(x => x.source_ticker === "OLDX").status, "not_in_current_official_directory");
assert.equal(report.records.find(x => x.source_ticker === "MISS").status, "exact_code_missing_valid_isin");
assert.equal(report.records.find(x => x.source_ticker === "DUPL").status, "ambiguous_duplicate_official_code");
assert.equal(report.records.find(x => x.source_ticker === "SHR1").status, "ambiguous_duplicate_isin");
assert.equal(report.records.find(x => x.source_ticker === "SHR2").status, "ambiguous_duplicate_isin");
assert.deepEqual(report.unlinked_official_reuters_codes, ["OTHER.CA"]);
assert.equal(report.counts.verified_exact_reuters_and_isin, 1);
assert.equal(report.coverage_assessment.status, "NOT_PROVEN");
assert.equal(report.coverage_assessment.source_master_is_authoritative_egx_point_in_time_universe, false);
assert.equal(report.coverage_assessment.source_master_symbols, 6);
assert.equal(report.coverage_assessment.exact_reuters_code_matches, 5);
assert.equal(report.coverage_assessment.checksum_valid_exact_matches_provisional, 1);
assert.equal(report.coverage_assessment.source_symbols_not_in_official_directory, 1);
assert.equal(report.coverage_assessment.source_symbols_blocked_or_ambiguous, 4);
assert.equal(report.coverage_assessment.official_codes_not_in_source_master, 1);
assert.equal(report.coverage_assessment.full_universe_coverage_claim_permitted, false);
assert.equal(report.source.capture_sha256, captureSha256);
assert.equal(report.source.capture_byte_length, captureBytes.byteLength);
assert.equal(report.source.source_document_path, "evidence/egx-directory-capture.bin");
assert.equal(report.source.normalization_method, "test_fixture_json_mapping");
assert.equal(report.source.normalizer_version, "test-1.0.0");
assert.equal(report.source.normalized_securities_sha256, directory.capture.normalized_securities_sha256);
assert.deepEqual(report.source.page_row_counts, [{ page_number: 1, row_count: 7 }]);

assert.throws(() => reconcileTickerMaster(master, { securities: [] }, captureBytes), /source_url and retrieved_at/);
assert.throws(() => reconcileTickerMaster(master, directory), /original capture bytes are required/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, capture: { ...directory.capture, source_document_path: "" } }, captureBytes), /source_document_path must identify/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, capture: { ...directory.capture, sha256: "a".repeat(64) } }, captureBytes), /does not match retained original capture bytes/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, capture: { ...directory.capture, normalized_securities_sha256: "a".repeat(64) } }, captureBytes), /normalized securities SHA-256 does not match/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, capture: { ...directory.capture, normalization_method: "" } }, captureBytes), /normalization_method is required/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, capture: { ...directory.capture, normalizer_version: "" } }, captureBytes), /normalizer_version is required/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, capture: { ...directory.capture, pages_captured: 0 } }, captureBytes), /every page/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, capture: { ...directory.capture, reported_total: 8 } }, captureBytes), /reported_total/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, capture: { ...directory.capture, pages: [] } }, captureBytes), /per-page evidence/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, capture: { ...directory.capture, pages: [{ page_number: 1, row_count: 6 }] } }, captureBytes), /per-page row counts/);
const badPageDirectory = { ...directory, securities: directory.securities.map((row, index) => index === 0 ? { ...row, page_number: 2 } : row), capture: { ...directory.capture, page_count: 2, pages_captured: 2, pages: [{ page_number: 1, row_count: 7 }, { page_number: 2, row_count: 0 }] } };
badPageDirectory.capture.normalized_securities_sha256 = hashNormalizedSecurities(badPageDirectory.securities);
assert.throws(() => reconcileTickerMaster(master, badPageDirectory, captureBytes), /Declared row_count does not match captured rows/);
const badMissingCodeDirectory = { ...directory, securities: [...directory.securities, { isin: "EGS12348C016", page_number: 1 }], capture: { ...directory.capture, reported_total: 8, pages: [{ page_number: 1, row_count: 8 }] } };
badMissingCodeDirectory.capture.normalized_securities_sha256 = hashNormalizedSecurities(badMissingCodeDirectory.securities);
assert.throws(() => reconcileTickerMaster(master, badMissingCodeDirectory, captureBytes), /Missing Reuters code/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, retrieved_at: "2026-02-30T10:00:00Z" }, captureBytes), /timezone-aware/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, retrieved_at: "0000-01-01T00:00:00Z" }, captureBytes), /timezone-aware/,
  "Gregorian year zero must be rejected");
assert.throws(() => reconcileTickerMaster(master, { ...directory, retrieved_at: "2026-04-31T10:00:00Z" }, captureBytes), /timezone-aware/,
  "impossible month/day combinations must be rejected");
assert.throws(() => reconcileTickerMaster(master, { ...directory, retrieved_at: "2026-12-26T25:00:00Z" }, captureBytes), /timezone-aware/,
  "out-of-range clock fields must be rejected");
assert.throws(() => reconcileTickerMaster(master, { ...directory, retrieved_at: "2026-12-26T10:00:00+14:30" }, captureBytes), /timezone-aware/,
  "UTC offsets beyond ±14:00 must be rejected");
const yearOneDirectory = { ...directory, retrieved_at: "0001-01-01T00:00:00Z" };
assert.equal(reconcileTickerMaster(master, yearOneDirectory, captureBytes).source.retrieved_at, "0001-01-01T00:00:00Z",
  "valid Gregorian year 0001 must not be remapped to 1901");

assert.throws(() => reconcileTickerMaster(master, { ...directory, capture: { ...directory.capture, sha256: "not-a-hash" } }, captureBytes), /SHA-256/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, source_url: "https://example.com/listed/stocks" }, captureBytes), /official EGX hostname/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, retrieved_at: "2026-12-26T10:00:00" }, captureBytes), /timezone-aware/);
assert.throws(() => reconcileTickerMaster(master, directory, Buffer.alloc(0)), /original capture bytes must not be empty/);
const alphaCheckDigitDirectory = structuredClone(directory);
alphaCheckDigitDirectory.securities[0].isin = "EGS38191C01S";
alphaCheckDigitDirectory.capture.normalized_securities_sha256 = hashNormalizedSecurities(alphaCheckDigitDirectory.securities);
const alphaCheckDigitReport = reconcileTickerMaster(master, alphaCheckDigitDirectory, captureBytes);
assert.equal(alphaCheckDigitReport.records.find(x => x.source_ticker === "ABUK").status, "exact_code_missing_valid_isin", "alphabetic ISIN check digit must not be admitted");

assert.throws(() => reconcileTickerMaster({ instruments: [{ source_ticker: "ABUK" }, { source_ticker: "ABUK.CA" }] }, directory, captureBytes), /Duplicate source ticker after normalization/);
console.log("Ticker identity reconciliation contract PASS: exact-code only; ISO 6166 checksum, duplicate ISINs, ambiguous and unmatched identities stay blocked.");
