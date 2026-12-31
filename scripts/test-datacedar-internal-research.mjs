import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  fetchDataCedarInternalResearchBars, DATACEDAR_API_BASE, MAX_DAILY_BARS
} from "./datacedar-internal-research.mjs";

const root = await mkdtemp(join(tmpdir(), "egx-datacedar-private-"));
await mkdir(join(root, "evidence"), { recursive: true });
const evidenceBytes = Buffer.from("Synthetic test evidence only; not a real provider approval.");
await writeFile(join(root, "evidence/datacedar-terms-fixture.txt"), evidenceBytes);
const evidenceSha256 = createHash("sha256").update(evidenceBytes).digest("hex");
const source = {
  id: "datacedar_free",
  name: "DataCedar free tier",
  class: "third_party_market_data",
  reason: "Synthetic bounded internal research fixture.",
  approval: {
    evidenceUrl: "https://datacedar.com/terms",
    evidenceDocumentPath: "evidence/datacedar-terms-fixture.txt",
    evidenceSha256,
    reviewer: "synthetic test fixture",
    reviewedAt: "2026-12-31",
    scope: "one symbol, one year, daily raw bars, private internal research only",
    uses: ["collect", "process"]
  },
  uses: {
    collect: "approved", store: "denied", process: "approved",
    display: "prohibited", redistribute: "prohibited"
  }
};
const approvedRegistry = {
  schemaVersion: "1.0.0",
  policy: "fail_closed_independent_source_permission_keys",
  uses: ["collect", "store", "process", "display", "redistribute"],
  defaultDecision: "denied",
  sources: [source]
};
const blockedRegistry = {
  ...approvedRegistry,
  sources: [{
    ...source, approval: null,
    uses: { collect: "denied", store: "denied", process: "denied", display: "prohibited", redistribute: "prohibited" }
  }]
};
const identityEvidenceBytes = Buffer.from("Synthetic official identity evidence fixture; not a real EGX document.");
await writeFile(join(root, "evidence/egx-identity.txt"), identityEvidenceBytes);
const identitySha256 = createHash("sha256").update(identityEvidenceBytes).digest("hex");
const identityLedger = {
  schema_version: "1.0.0",
  ledger_status: "synthetic_test_fixture",
  records: [{
    record_id: "identity-abuk-test",
    reuters_code: "ABUK.CA",
    isin: "EGS38191C010",
    canonical_instrument_id: "EGS38191C010",
    valid_from: "2020-01-01",
    valid_to_exclusive: null,
    known_from: "2026-12-01T00:00:00Z",
    known_to_exclusive: null,
    evidence: {
      source_url: "https://beta.egx.com.eg/en/listed/stocks",
      captured_at: "2026-12-01T00:00:00Z",
      capture_sha256: identitySha256
    }
  }]
};
const identityVerification = {
  schema_version: "1.0.0",
  verified: true,
  verification_method: "sha256_of_retained_original_bytes",
  verified_at: "2026-12-31T15:00:00Z",
  record_count: 1,
  verified_count: 1,
  records: [{
    record_id: "identity-abuk-test",
    verified: true,
    source_url: "https://beta.egx.com.eg/en/listed/stocks",
    sha256: identitySha256,
    byte_length: identityEvidenceBytes.length,
    source_document_path: "evidence/egx-identity.txt",
    verified_at: "2026-12-31T15:00:00Z",
    errors: []
  }]
};
const instrument = { sid: "egx:EGS73541C012", ticker: "ABUK.CA", instrumentId: "EGS38191C010" };
const now = new Date("2026-12-31T16:00:00.000Z");
const start = "2026-01-01";
const end = "2026-12-30";
const ts = value => String(Date.parse(value));
const payload = {
  data: [
    { sid: instrument.sid, symbol: instrument.ticker, ts_ms: ts("2026-12-29T08:00:00.000Z"), open: 10, high: 12, low: 9, close: 11, volume: "1200", adjustment: "raw" },
    { sid: instrument.sid, symbol: instrument.ticker, ts_ms: ts("2026-12-30T08:00:00.000Z"), open: 11, high: 13, low: 10, close: 12, volume: "1500", adjustment: "raw" }
  ],
  pagination: { count: 2, has_more: false, next_cursor: null },
  meta: { sid: instrument.sid, exchange: "egx", currency: "EGP", timezone: "Africa/Cairo" }
};
const makeFetch = body => async (url, options) => {
  assert.equal(url.origin + url.pathname, DATACEDAR_API_BASE + "/stocks/egx%3AEGS73541C012/bars");
  assert.equal(url.searchParams.get("timeframe"), "1d");
  assert.equal(url.searchParams.get("adjustment"), "raw");
  assert.equal(url.searchParams.get("order"), "asc");
  assert.equal(url.searchParams.get("limit"), String(MAX_DAILY_BARS));
  assert.equal(url.searchParams.get("start"), start);
  assert.equal(url.searchParams.get("end"), end);
  assert.equal(options.method, "GET");
  assert.equal(options.redirect, "error");
  assert.equal(options.headers["X-API-Key"], "synthetic-test-key");
  return { ok: true, status: 200, json: async () => body };
};

let identityBlockedFetchCalled = false;
await assert.rejects(
  () => fetchDataCedarInternalResearchBars({
    permissionRegistry: approvedRegistry, repositoryRoot: root, instrument,
    identityLedger: { schema_version: "1.0.0", records: [] }, identityVerification,
    start, end, apiKey: "synthetic-test-key",
    fetchImpl: async () => { identityBlockedFetchCalled = true; throw new Error("must not fetch"); },
    now
  }),
  /populated official bitemporal EGX identity ledger/
);
assert.equal(identityBlockedFetchCalled, false, "missing canonical identity evidence must block before any provider request");

let blockedFetchCalled = false;
await assert.rejects(
  () => fetchDataCedarInternalResearchBars({
    permissionRegistry: blockedRegistry, repositoryRoot: root, instrument, identityLedger, identityVerification, start, end,
    apiKey: "synthetic-test-key",
    fetchImpl: async () => { blockedFetchCalled = true; throw new Error("must not fetch"); },
    now
  }),
  error => error.code === "SOURCE_RIGHTS_BLOCKED"
);
assert.equal(blockedFetchCalled, false, "denied rights must block before any provider request");

let missingKeyFetchCalled = false;
await assert.rejects(
  () => fetchDataCedarInternalResearchBars({
    permissionRegistry: approvedRegistry, repositoryRoot: root, instrument, identityLedger, identityVerification, start, end,
    apiKey: "", fetchImpl: async () => { missingKeyFetchCalled = true; }, now
  }),
  error => error.code === "DATACEDAR_CREDENTIAL_MISSING"
);
assert.equal(missingKeyFetchCalled, false, "missing credentials must block before any request");

const result = await fetchDataCedarInternalResearchBars({
  permissionRegistry: approvedRegistry, repositoryRoot: root, instrument, identityLedger, identityVerification, start, end,
  apiKey: "synthetic-test-key", fetchImpl: makeFetch(payload), now
});
assert.equal(result.sourceId, "datacedar_free");
assert.equal(result.mode, "private_internal_research_only");
assert.equal(result.barCount, 2);
assert.equal(result.bars[0].date, "2026-12-29");
assert.equal(result.bars[1].date, "2026-12-30");
assert.equal(result.adjustmentBasis, "unadjusted");
assert.equal(result.archivePersisted, false);
assert.equal(result.publiclyDisplayable, false);
assert.equal(result.redistributable, false);

const rejected = async (body, pattern) => assert.rejects(
  () => fetchDataCedarInternalResearchBars({
    permissionRegistry: approvedRegistry, repositoryRoot: root, instrument, identityLedger, identityVerification, start, end,
    apiKey: "synthetic-test-key", fetchImpl: makeFetch(body), now
  }),
  pattern
);
await rejected({ ...payload, meta: { ...payload.meta, currency: "USD" } }, /currency must be EGP/);
await rejected({ ...payload, meta: { ...payload.meta, sid: "egx:OTHER" } }, /sid does not match/);
await rejected({ ...payload, data: [{ ...payload.data[0], symbol: "OTHER.CA" }] }, /identity mapping/);
await rejected({ ...payload, data: [{ ...payload.data[0], sid: "egx:OTHER" }] }, /identity mapping/);
await rejected({ ...payload, pagination: { count: 2, has_more: true, next_cursor: "cursor" } }, /pagination is disabled/);
await rejected({ ...payload, data: [{ ...payload.data[0], adjustment: "all" }] }, /raw adjustment basis/);
await rejected({ ...payload, data: [payload.data[0], payload.data[0]] }, /duplicate EGX session date/);
await rejected({ ...payload, data: [{ ...payload.data[0], high: 8 }] }, /invalid raw OHLCV/);
await rejected({ ...payload, data: [{ ...payload.data[0], ts_ms: ts("2027-01-01T08:00:00.000Z") }] }, /non-future/);
await rejected({ ...payload, data: Array.from({ length: MAX_DAILY_BARS + 1 }, (_, i) => ({
  ...payload.data[0], ts_ms: String(Date.parse("2026-01-01T08:00:00.000Z") + i * 86400000)
})) }, /bar limit exceeded/);

await assert.rejects(
  () => fetchDataCedarInternalResearchBars({
    permissionRegistry: approvedRegistry, repositoryRoot: root, instrument, identityLedger, identityVerification, start: "2025-01-01", end,
    apiKey: "synthetic-test-key", fetchImpl: makeFetch(payload), now
  }),
  /exceeds_365_day_window/
);
await assert.rejects(
  () => fetchDataCedarInternalResearchBars({
    permissionRegistry: approvedRegistry, repositoryRoot: root, instrument: { ...instrument, sid: "TEST" }, identityLedger, identityVerification, start, end,
    apiKey: "synthetic-test-key", fetchImpl: makeFetch(payload), now
  }),
  /exchange-qualified/
);
await assert.rejects(
  () => fetchDataCedarInternalResearchBars({
    permissionRegistry: approvedRegistry, repositoryRoot: root, instrument, identityLedger, identityVerification, start: "2025-12-29", end,
    apiKey: "synthetic-test-key", fetchImpl: makeFetch(payload), now
  }),
  /exceeds_365_day_window/
);
await assert.rejects(
  () => fetchDataCedarInternalResearchBars({
    permissionRegistry: approvedRegistry, repositoryRoot: root, instrument, identityLedger, identityVerification, start, end,
    apiKey: "synthetic-test-key",
    fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({}) }),
    now
  }),
  error => error.code === "DATACEDAR_AUTH_FAILED"
);

const throttled = await assert.rejects(
  () => fetchDataCedarInternalResearchBars({
    permissionRegistry: approvedRegistry, repositoryRoot: root, instrument, identityLedger, identityVerification, start, end,
    apiKey: "synthetic-test-key",
    fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({}) }),
    now
  }),
  error => error.code === "DATACEDAR_RATE_LIMITED"
);
assert.equal(throttled, undefined);

await rm(root, { recursive: true, force: true });
process.stdout.write("DataCedar bounded private research adapter tests passed.\n");
