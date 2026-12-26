import assert from "node:assert/strict";
import { reconcileTickerMaster, normalizeReutersCode } from "./reconcile-ticker-identities.mjs";

assert.equal(normalizeReutersCode("abuk"), "ABUK.CA");
assert.equal(normalizeReutersCode("ABUK.CA"), "ABUK.CA");
assert.equal(normalizeReutersCode(" "), null);

const master = { instruments: [
  { source_ticker: "ABUK", source_name: "Abou Kir Fertilizers" },
  { source_ticker: "OLDX", source_name: "Name intentionally similar to another issuer" },
  { source_ticker: "MISS", source_name: "No ISIN issuer" },
  { source_ticker: "DUPL", source_name: "Duplicate official code" }
] };
const directory = {
  source_url: "https://beta.egx.com.eg/en/listed/stocks",
  retrieved_at: "2026-12-26T10:00:00+02:00",
  securities: [
    { reuters_code: "ABUK.CA", isin: "EGS38191C010", company_name: "Abou Kir Fertilizers" },
    { reuters_code: "MISS.CA", isin: "", company_name: "No ISIN issuer" },
    { reuters_code: "DUPL.CA", isin: "EGS12345C010", company_name: "Duplicate A" },
    { reuters_code: "DUPL.CA", isin: "EGS12346C010", company_name: "Duplicate B" },
    { reuters_code: "OTHER.CA", isin: "EGS12347C010", company_name: "Official only" }
  ]
};
const report = reconcileTickerMaster(master, directory);
assert.equal(report.records.find(x => x.source_ticker === "ABUK").status, "verified_exact_reuters_and_isin");
assert.equal(report.records.find(x => x.source_ticker === "OLDX").status, "not_in_current_official_directory");
assert.equal(report.records.find(x => x.source_ticker === "MISS").status, "exact_code_missing_valid_isin");
assert.equal(report.records.find(x => x.source_ticker === "DUPL").status, "ambiguous_duplicate_official_code");
assert.deepEqual(report.unlinked_official_reuters_codes, ["OTHER.CA"]);
assert.equal(report.counts.verified_exact_reuters_and_isin, 1);

assert.throws(() => reconcileTickerMaster(master, { securities: [] }), /source_url and retrieved_at/);
assert.throws(() => reconcileTickerMaster({ instruments: [{ source_ticker: "ABUK" }, { source_ticker: "ABUK.CA" }] }, directory), /Duplicate source ticker after normalization/);
console.log("Ticker identity reconciliation contract PASS: exact-code only; ambiguous and unmatched identities stay blocked.");
