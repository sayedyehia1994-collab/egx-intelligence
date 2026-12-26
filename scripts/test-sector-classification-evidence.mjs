import assert from "node:assert/strict";
import fs from "node:fs";

const registry = JSON.parse(fs.readFileSync("data/reference/sector-classification-evidence.json", "utf8"));
assert.equal(registry.schema_version, 1);
assert.equal(registry.observed_at, "2026-12-26");
assert.equal(registry.records.length, 4);

const byTicker = Object.fromEntries(registry.records.map(record => [record.ticker, record]));
for (const ticker of ["TMGH", "FWRY"]) {
  const record = byTicker[ticker];
  assert.equal(record.status, "verified");
  assert.ok(record.sector_code);
  assert.ok(record.sector_label);
  assert.ok(record.sector_source_url);
  assert.equal(record.source_type, "egx_market_summary");
  assert.equal(new URL(record.sector_source_url).hostname, "beta.egx.com.eg");
}
for (const ticker of ["ETRS", "BONY"]) {
  const record = byTicker[ticker];
  assert.equal(record.status, "unverified");
  assert.equal(record.sector_code, null);
  assert.equal(record.sector_label, null);
  assert.equal(record.sector_source_url, null);
}
assert.equal(byTicker.TMGH.canonical_id, "EGS691S1C011");
assert.equal(byTicker.FWRY.canonical_id, "EGS745L1C014");
assert.equal(byTicker.ETRS.canonical_id, "EGS42051C010");
assert.equal(byTicker.BONY.canonical_id, "EGS656M1C010");

console.log("EGX sector evidence registry PASS: verified EGX labels remain distinct from unverified issuer identities.");
