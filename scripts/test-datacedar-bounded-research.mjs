import assert from "node:assert/strict";
import { runDataCedarBoundedResearch } from "./datacedar-bounded-research.mjs";

const now = Date.parse("2027-01-01T12:00:00.000Z");
const rows = [
  { sid: "egx:COMI", ts_ms: String(Date.parse("2026-12-29T00:00:00.000Z")), open: 10, high: 12, low: 9, close: 11, volume: "1000", adjustment: "raw" },
  { sid: "egx:COMI", ts_ms: String(Date.parse("2026-12-30T12:00:00.000Z")), open: 11, high: 13, low: 10, close: 12, volume: "9007199254740993", adjustment: "raw" }
];
let calls = 0;
const fakeFetch = async (url, options) => {
  calls += 1;
  assert.equal(url.hostname, "api.datacedar.com");
  assert.equal(url.pathname, "/v3/stocks/egx%3Acomi/bars");
  assert.equal(url.searchParams.has("symbols"), false);
  assert.equal(url.searchParams.get("timeframe"), "1d");
  assert.equal(url.searchParams.get("start"), "2026-12-29");
  assert.equal(url.searchParams.get("end"), "2026-12-30T23:59:59.999Z");
  assert.equal(url.searchParams.get("limit"), "500");
  assert.equal(options.headers.Authorization, "Bearer test-api-key");
  return {
    ok: true,
    status: 200,
    json: async () => ({
      data: rows,
      pagination: { count: 2, has_more: false, next_cursor: null, limit: 500 },
      meta: { request_id: "req-test", timestamp: "2027-01-01T12:00:00Z", sid: "egx:COMI" }
    })
  };
};

const result = await runDataCedarBoundedResearch({
  apiKey: "test-api-key",
  symbols: ["egx:comi"],
  start: "2026-12-29",
  end: "2026-12-30",
  fetchImpl: fakeFetch,
  now
});
assert.equal(calls, 1);
assert.equal(result.status, "bounded_internal_research_result");
assert.equal(result.summary["EGX:COMI"].barCount, 2);
assert.equal(result.data[1].volume, "9007199254740993");
assert.equal(result.policy.pagination, "disabled");
assert.equal(result.policy.display, "not_authorized");

await assert.rejects(runDataCedarBoundedResearch({ apiKey: "test-api-key", symbols: ["egx:COMI", "egx:HRHO", "egx:TMGH", "egx:ETEL"], start: "2026-12-29", end: "2026-12-30", fetchImpl: fakeFetch, now }), /exactly_one_explicit_egx_id_required/);
await assert.rejects(runDataCedarBoundedResearch({ apiKey: "test-api-key", symbols: ["nasdaq:AAPL"], start: "2026-12-29", end: "2026-12-30", fetchImpl: fakeFetch, now }), /explicit_EGX/);
await assert.rejects(runDataCedarBoundedResearch({ apiKey: "test-api-key", symbols: ["egx:COMI", "egx:COMI"], start: "2026-12-29", end: "2026-12-30", fetchImpl: fakeFetch, now }), /exactly_one_explicit_egx_id_required/);
await assert.rejects(runDataCedarBoundedResearch({ apiKey: "test-api-key", symbols: ["egx:COMI"], start: "2025-12-30", end: "2026-12-31", fetchImpl: fakeFetch, now }), /365_days/);
await assert.rejects(runDataCedarBoundedResearch({ apiKey: "test-api-key", symbols: ["egx:COMI"], start: "2026-12-29", end: "2027-01-02", fetchImpl: fakeFetch, now }), /future_end/);
await assert.rejects(runDataCedarBoundedResearch({ apiKey: "", symbols: ["egx:COMI"], start: "2026-12-29", end: "2026-12-30", fetchImpl: fakeFetch, now }), /API_KEY_required/);

const pagedFetch = async () => ({ ok: true, status: 200, json: async () => ({
  data: rows, pagination: { count: 2, has_more: true, next_cursor: "cursor" }, meta: { sid: "egx:COMI" }
}) });
await assert.rejects(runDataCedarBoundedResearch({ apiKey: "test-api-key", symbols: ["egx:COMI"], start: "2026-12-29", end: "2026-12-30", fetchImpl: pagedFetch, now }), /pagination/);

const invalidBarFetch = async () => ({ ok: true, status: 200, json: async () => ({
  data: [{ ...rows[0], high: 8 }], pagination: { has_more: false }, meta: { sid: "egx:COMI" }
}) });
await assert.rejects(runDataCedarBoundedResearch({ apiKey: "test-api-key", symbols: ["egx:COMI"], start: "2026-12-29", end: "2026-12-30", fetchImpl: invalidBarFetch, now }), /ohlc_relationship_invalid/);

const mismatchedSidFetch = async () => ({ ok: true, status: 200, json: async () => ({
  data: [{ ...rows[0], sid: "EGX:HRHO" }], pagination: { has_more: false }, meta: { sid: "egx:COMI" }
}) });
await assert.rejects(runDataCedarBoundedResearch({ apiKey: "test-api-key", symbols: ["egx:COMI"], start: "2026-12-29", end: "2026-12-30", fetchImpl: mismatchedSidFetch, now }), /bar_symbol_identity_mismatch/);

const invalidVolumeFetch = async () => ({ ok: true, status: 200, json: async () => ({
  data: [{ ...rows[0], volume: 1.5 }], pagination: { has_more: false }, meta: { sid: "egx:COMI" }
}) });
await assert.rejects(runDataCedarBoundedResearch({ apiKey: "test-api-key", symbols: ["egx:COMI"], start: "2026-12-29", end: "2026-12-30", fetchImpl: invalidVolumeFetch, now }), /bar_volume_invalid/);

const mismatchedMetaFetch = async () => ({ ok: true, status: 200, json: async () => ({
  data: rows, pagination: { has_more: false, next_cursor: null }, meta: { sid: "egx:HRHO" }
}) });
await assert.rejects(runDataCedarBoundedResearch({ apiKey: "test-api-key", symbols: ["egx:COMI"], start: "2026-12-29", end: "2026-12-30", fetchImpl: mismatchedMetaFetch, now }), /response_metadata_symbol_mismatch/);

const incompletePaginationFetch = async () => ({ ok: true, status: 200, json: async () => ({
  data: rows, pagination: { next_cursor: null }, meta: { sid: "egx:COMI" }
}) });
await assert.rejects(runDataCedarBoundedResearch({ apiKey: "test-api-key", symbols: ["egx:COMI"], start: "2026-12-29", end: "2026-12-30", fetchImpl: incompletePaginationFetch, now }), /pagination/);

console.log(JSON.stringify({ status: "pass", assertions: 26, externalRequests: 0, maximumSymbols: 1, maximumWindowDays: 365, pagination: "disabled" }));
