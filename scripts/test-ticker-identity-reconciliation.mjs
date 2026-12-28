import assert from "node:assert/strict";
import { reconcileTickerMaster, normalizeReutersCode, isValidEgyptianIsin } from "./reconcile-ticker-identities.mjs";

assert.equal(normalizeReutersCode("abuk"), "ABUK.CA");
assert.equal(normalizeReutersCode("ABUK.CA"), "ABUK.CA");
assert.equal(normalizeReutersCode(" "), null);
assert.equal(isValidEgyptianIsin("EGS38191C010"), true);
assert.equal(isValidEgyptianIsin("EGS12346C010"), true);
assert.equal(isValidEgyptianIsin("EGS12345C010"), false);
assert.equal(isValidEgyptianIsin("EGS1234C010"), false);
assert.equal(isValidEgyptianIsin("EGS38191C01A"), false);

// Official EGX All Listed Securities page-one examples (2026-12-28).
for (const isin of [
  "EGS21171C011", "EGS01071C017", "EGS69081C023", "EGS69082C013",
  "EGS30451C016", "EGS38161C013", "EGS65061C011", "EGS505Z1C018",
  "EGS67331C016", "EGS79072C012", "EGS600M1C017", "EGS729F1C012",
  "EGS3E1Z2C016", "EGS65861C014", "EGS30221C013", "EGS3C151C015",
  "EGS381B1C015", "EGS48031C016", "EGS7D231C010", "EGS490S1C014"
]) assert.equal(isValidEgyptianIsin(isin), true, "Official EGX ISIN should pass checksum: " + isin);

const master = { instruments: [
  { source_ticker: "ABUK", source_name: "Abou Kir Fertilizers" },
  { source_ticker: "OLDX", source_name: "Name intentionally similar to another issuer" },
  { source_ticker: "MISS", source_name: "No ISIN issuer" },
  { source_ticker: "DUPL", source_name: "Duplicate official code" },
  { source_ticker: "BADISIN", source_name: "Checksum-invalid ISIN" },
  { source_ticker: "DUIS", source_name: "Duplicate official ISIN" }
] };
const directory = {
  source_url: "https://beta.egx.com.eg/en/listed/stocks",
  retrieved_at: "2026-12-26T10:00:00+02:00",
  pagination: {
    total_pages: 1,
    captured_pages: [1],
    rows_per_page: 20,
    page_row_counts: [8],
    reported_total: 8
  },
  securities: [
    { reuters_code: "ABUK.CA", isin: "EGS38191C010", company_name: "Abou Kir Fertilizers" },
    { reuters_code: "MISS.CA", isin: "", company_name: "No ISIN issuer" },
    { reuters_code: "DUPL.CA", isin: "EGS12346C010", company_name: "Duplicate A" },
    { reuters_code: "DUPL.CA", isin: "EGS01071C017", company_name: "Duplicate B" },
    { reuters_code: "OTHER.CA", isin: "EGS12347C010", company_name: "Official only" },
    { reuters_code: "BADISIN.CA", isin: "EGS12345C010", company_name: "Checksum invalid" },
    { reuters_code: "DUIS.CA", isin: "EGS12346C010", company_name: "Duplicate ISIN A" },
    { reuters_code: "DUIS2.CA", isin: "EGS12346C010", company_name: "Duplicate ISIN B" }
  ]
};
const report = reconcileTickerMaster(master, directory);
assert.equal(report.records.find(x => x.source_ticker === "ABUK").status, "verified_exact_reuters_and_isin");
assert.equal(report.records.find(x => x.source_ticker === "ABUK").security_classification, "unclassified_official_listed_security");
assert.equal(report.records.find(x => x.source_ticker === "OLDX").status, "not_in_current_official_directory");
assert.equal(report.records.find(x => x.source_ticker === "MISS").status, "exact_code_missing_valid_isin");
assert.equal(report.records.find(x => x.source_ticker === "DUPL").status, "ambiguous_duplicate_official_code");
assert.equal(report.records.find(x => x.source_ticker === "BADISIN").status, "exact_code_missing_valid_isin");
assert.equal(report.records.find(x => x.source_ticker === "DUIS").status, "ambiguous_duplicate_official_isin");
assert.deepEqual(report.unlinked_official_reuters_codes, ["DUIS2.CA", "OTHER.CA"]);
assert.equal(report.counts.verified_exact_reuters_and_isin, 1);
assert.equal(report.source.total_pages, 1);
assert.deepEqual(report.source.captured_pages, [1]);

assert.throws(() => reconcileTickerMaster(master, { ...directory, source_url: "https://example.com/listed/stocks" }), /official_egx_listed/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, source_url: "http://beta.egx.com.eg/en/listed/stocks" }), /official_egx_listed/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, retrieved_at: "2026-02-31T10:00:00+02:00" }), /timezone_aware/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, pagination: { ...directory.pagination, total_pages: 2 } }), /all_official_directory_pages/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, pagination: { ...directory.pagination, reported_total: 6 } }), /reported_total/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, pagination: { ...directory.pagination, page_row_counts: [4] } }), /page_row_counts/);
assert.throws(() => reconcileTickerMaster(master, { securities: [] }), /securities_required/);
assert.throws(() => reconcileTickerMaster(master, { ...directory, securities: [{ isin: "EGS38191C010" }, ...directory.securities.slice(1)] }), /requires_reuters_code/);

assert.throws(() => reconcileTickerMaster({ instruments: [{ source_ticker: "ABUK" }, { source_ticker: "ABUK.CA" }] }, directory), /Duplicate source ticker after normalization/);
console.log("Ticker identity reconciliation contract PASS: official HTTPS source, timezone-aware capture, complete pagination and exact-code matching are mandatory; security class remains unclassified.");
