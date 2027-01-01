#!/usr/bin/env node
/**
 * One-shot, bounded DataCedar Explorer query for internal research only.
 *
 * Deliberately does not enumerate symbols, paginate, retry, schedule, persist
 * responses, or publish raw data. It makes exactly one request for at most
 * three explicitly named EGX symbols over at most 365 days.
 */
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_WINDOW_DAYS = 365;
const MAX_SYMBOLS = 1;
const MAX_ROWS_PER_SYMBOL = 500;

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function normalizeSymbols(symbols) {
  if (!Array.isArray(symbols) || symbols.length < 1 || symbols.length > MAX_SYMBOLS) {
    throw new Error("exactly_one_explicit_egx_id_required");
  }
  const normalized = symbols.map(value => String(value).trim().toUpperCase());
  if (normalized.some(value => !/^EGX:[A-Z0-9._-]{1,20}$/.test(value))) {
    throw new Error("every_symbol_must_be_an_explicit_EGX_exchange_id");
  }
  if (new Set(normalized).size !== normalized.length) throw new Error("duplicate_symbols_not_allowed");
  return normalized;
}

function validateBars(data, symbols, startMs, endMs) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("invalid_batch_data_map");
  const keys = Object.keys(data).map(key => key.toUpperCase()).sort();
  const expected = [...symbols].sort();
  if (JSON.stringify(keys) !== JSON.stringify(expected)) throw new Error("response_symbol_set_mismatch");
  const summary = {};
  for (const sid of symbols) {
    const responseKey = Object.keys(data).find(key => key.toUpperCase() === sid);
    const rows = data[responseKey];
    if (!Array.isArray(rows) || rows.length > MAX_ROWS_PER_SYMBOL) throw new Error("invalid_or_oversized_bar_series:" + sid);
    let previous = -Infinity;
    for (const row of rows) {
      if (!row || typeof row !== "object") throw new Error("invalid_bar_row:" + sid);
      if (typeof row.sid !== "string" || row.sid.toUpperCase() !== sid) throw new Error("bar_symbol_identity_mismatch:" + sid);
      const ts = Number(row.ts_ms);
      if (!Number.isSafeInteger(ts) || ts < startMs || ts > endMs || ts <= previous) {
        throw new Error("bar_timestamp_invalid_out_of_range_or_not_strictly_ascending:" + sid);
      }
      previous = ts;
      const values = ["open", "high", "low", "close"].map(key => row[key]);
      if (values.some(value => typeof value !== "number" || !Number.isFinite(value) || value <= 0)) {
        throw new Error("bar_ohlc_missing_or_invalid:" + sid);
      }
      const [open, high, low, close] = values;
      if (high < Math.max(open, low, close) || low > Math.min(open, high, close)) {
        throw new Error("bar_ohlc_relationship_invalid:" + sid);
      }
      // DataCedar serializes share volume as a decimal string to preserve precision.
      // Keep it as text and validate with BigInt; Number() could silently round large values.
      if (typeof row.volume !== "string" || !/^\d+$/.test(row.volume)) throw new Error("bar_volume_invalid:" + sid);
      try { if (BigInt(row.volume) < 0n) throw new Error("bar_volume_invalid:" + sid); }
      catch { throw new Error("bar_volume_invalid:" + sid); }
    }
    summary[sid] = { barCount: rows.length, firstTsMs: rows[0]?.ts_ms ?? null, lastTsMs: rows.at(-1)?.ts_ms ?? null };
  }
  return summary;
}

export async function runDataCedarBoundedResearch({
  apiKey,
  symbols,
  start,
  end,
  fetchImpl = globalThis.fetch,
  now = Date.now()
} = {}) {
  if (typeof apiKey !== "string" || apiKey.trim().length < 8) throw new Error("DATACEDAR_API_KEY_required");
  const selected = normalizeSymbols(symbols);
  if (!validDate(start) || !validDate(end) || start > end) throw new Error("valid_start_and_end_YYYY_MM_DD_required");
  const startMs = Date.parse(start + "T00:00:00.000Z");
  const endStartMs = Date.parse(end + "T00:00:00.000Z");
  const endMs = Date.parse(end + "T23:59:59.999Z");
  if (endMs > now) throw new Error("future_end_date_not_allowed");
  if (endStartMs - startMs > MAX_WINDOW_DAYS * DAY_MS) throw new Error("explorer_window_exceeds_365_days");
  if (typeof fetchImpl !== "function") throw new Error("fetch_implementation_required");

  // The general v3 reference documents a batch endpoint, but the EGX-specific
  // page still specifies one call per symbol. Use the unambiguous single-symbol
  // route until DataCedar confirms batch support for EGX in writing.
  const url = new URL("https://api.datacedar.com/v3/stocks/" + encodeURIComponent(selected[0].toLowerCase()) + "/bars");
  url.searchParams.set("timeframe", "1d");
  url.searchParams.set("start", start);
  // Date-only API bounds mean midnight UTC. Send an explicit end-of-day instant
  // so the selected end date is included regardless of the exchange's bar-open time.
  url.searchParams.set("end", end + "T23:59:59.999Z");
  url.searchParams.set("adjustment", "raw");
  url.searchParams.set("order", "asc");
  url.searchParams.set("limit", String(MAX_ROWS_PER_SYMBOL));

  const response = await fetchImpl(url, {
    method: "GET",
    headers: { Authorization: "Bearer " + apiKey, Accept: "application/json" }
  });
  if (!response || !response.ok) {
    const status = response?.status ?? "unknown";
    const retryAfter = response?.headers?.get?.("Retry-After") ?? null;
    throw new Error("datacedar_request_failed_status_" + status + (retryAfter ? "_retry_after_" + retryAfter : ""));
  }
  const body = await response.json();
  if (!body || typeof body !== "object" || !body.pagination || !body.meta) throw new Error("invalid_datacedar_response_envelope");
  if (body.pagination.has_more === true || body.pagination.next_cursor) {
    throw new Error("bounded_query_would_require_pagination_narrow_the_date_window");
  }
  const summary = validateBars(body.data, selected, startMs, endMs);
  return {
    status: "bounded_internal_research_result",
    source: "DataCedar Explorer",
    requestId: body.meta.request_id ?? null,
    sourceTimestamp: body.meta.timestamp ?? null,
    retrievedAt: new Date(now).toISOString(),
    scope: { exchange: "EGX", timeframe: "1d", adjustment: "raw", start, end, symbols: selected },
    policy: {
      maxSymbols: MAX_SYMBOLS,
      maxWindowDays: MAX_WINDOW_DAYS,
      requestsPerInvocation: 1,
      pagination: "disabled",
      persistence: "stdout_only_no_repository_write",
      display: "not_authorized",
      redistribution: "not_authorized"
    },
    summary,
    data: body.data
  };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (!key.startsWith("--") || i + 1 >= argv.length) throw new Error("usage: --symbols egx:COMI --start YYYY-MM-DD --end YYYY-MM-DD");
    args[key.slice(2)] = argv[++i];
  }
  return args;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = parseArgs(process.argv.slice(2));
  const result = await runDataCedarBoundedResearch({
    apiKey: process.env.DATACEDAR_API_KEY,
    symbols: String(args.symbols ?? "").split(",").filter(Boolean),
    start: args.start,
    end: args.end
  });
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}
