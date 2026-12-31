import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { decide, validateRegistry } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistry } from "./audit-source-permission-evidence.mjs";
import { resolveInstrumentIdentity } from "./validate-temporal-instrument-identity.mjs";
import { reverifyTemporalIdentityEvidenceReport } from "./verify-temporal-identity-evidence.mjs";

export const DATACEDAR_SOURCE_ID = "datacedar_free";
export const DATACEDAR_API_BASE = "https://api.datacedar.com/v3";
export const MAX_DAILY_BARS = 260;
export const MAX_QUERY_DAYS = 365;
const REQUIRED_USES = ["collect", "process"];

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}

function cairoSessionDate(timestampMs) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date(timestampMs));
}

function requireInstrument(instrument) {
  if (!instrument || typeof instrument !== "object" || Array.isArray(instrument)) {
    throw new TypeError("instrument must come from a reviewed canonical EGX identity mapping");
  }
  if (typeof instrument.sid !== "string" || !/^egx:[A-Za-z0-9._-]+$/i.test(instrument.sid)) {
    throw new TypeError("instrument.sid must be an exchange-qualified DataCedar EGX symbol id");
  }
  for (const key of ["ticker", "instrumentId"]) {
    if (typeof instrument[key] !== "string" || !instrument[key].trim()) {
      throw new TypeError("instrument." + key + " must be supplied by the canonical identity mapping");
    }
  }
}

async function assertCanonicalInstrumentIdentity({ instrument, identityLedger, identityVerification, repositoryRoot, start, end, decisionAt }) {
  if (!identityLedger || !Array.isArray(identityLedger.records) || identityLedger.records.length === 0) {
    throw new Error("a populated official bitemporal EGX identity ledger is required");
  }
  const verified = await reverifyTemporalIdentityEvidenceReport({
    ledger: identityLedger, verification: identityVerification, repositoryRoot
  });
  if (verified.verified !== true) {
    throw new Error("official EGX identity source bytes are not currently SHA-256 verified");
  }
  const first = resolveInstrumentIdentity(identityLedger, {
    reutersCode: instrument.ticker, sessionDate: start, decisionAt
  });
  const last = resolveInstrumentIdentity(identityLedger, {
    reutersCode: instrument.ticker, sessionDate: end, decisionAt
  });
  if (first.identityResolved !== true || last.identityResolved !== true ||
      first.canonical_instrument_id !== instrument.instrumentId ||
      last.canonical_instrument_id !== instrument.instrumentId ||
      first.identity_record_id !== last.identity_record_id) {
    throw new Error("canonical EGX identity does not cover the full requested date window as one verified record");
  }
  return { identityRecordId: first.identity_record_id, identityVerifiedAt: verified.verified_at };
}

function validateRange(start, end, now) {
  if (!validDate(start) || !validDate(end) || start > end) {
    throw new TypeError("start and end must be valid ordered Gregorian dates");
  }
  const days = (Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) / 86400000;
  if (days > MAX_QUERY_DAYS) throw new RangeError("bounded_internal_query_exceeds_365_day_window");
  const cairoToday = cairoSessionDate(now.getTime());
  if (end > cairoToday) throw new RangeError("query_end_cannot_be_in_the_future");
}

async function assertInternalResearchRights(permissionRegistry, repositoryRoot) {
  validateRegistry(permissionRegistry);
  const evidence = await verifyApprovalEvidenceRegistry(permissionRegistry, { repositoryRoot });
  if (!evidence.ok) {
    const error = new Error("source_permission_evidence_invalid: " + evidence.errors.join("; "));
    error.code = "SOURCE_PERMISSION_EVIDENCE_INVALID";
    throw error;
  }
  for (const use of REQUIRED_USES) {
    const decision = decide(permissionRegistry, DATACEDAR_SOURCE_ID, use);
    if (!decision.allowed) {
      const error = new Error("DataCedar internal research is disabled: " + use + "=" + decision.decision + " (" + decision.reason + ")");
      error.code = "SOURCE_RIGHTS_BLOCKED";
      error.detail = { sourceId: DATACEDAR_SOURCE_ID, use, decision: decision.decision };
      throw error;
    }
  }
}

function validatePayload(payload, instrument, start, end, retrievedAt) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      !Array.isArray(payload.data) || !payload.meta || !payload.pagination) {
    throw new TypeError("DataCedar response must contain data, pagination and meta");
  }
  if (String(payload.meta.sid || "").toLowerCase() !== instrument.sid.toLowerCase()) {
    throw new TypeError("DataCedar response sid does not match the requested canonical symbol");
  }
  if (String(payload.meta.exchange || "").toLowerCase() !== "egx") {
    throw new TypeError("DataCedar response is not identified as EGX");
  }
  if (payload.meta.currency !== "EGP") {
    throw new TypeError("DataCedar response currency must be EGP");
  }
  if (payload.meta.timezone !== "Africa/Cairo") {
    throw new TypeError("DataCedar response timezone must be Africa/Cairo");
  }
  if (payload.pagination.has_more === true || payload.pagination.next_cursor) {
    throw new RangeError("pagination is disabled for bounded internal research queries");
  }
  if (payload.data.length > MAX_DAILY_BARS) {
    throw new RangeError("DataCedar response exceeds the bar limit (260 maximum) for bounded research");
  }

  const bars = [];
  const seen = new Set();
  let previousDate = null;
  for (const row of payload.data) {
    if (!row || typeof row !== "object") {
      throw new TypeError("every DataCedar bar must be an object");
    }
    if (String(row.sid || "").toLowerCase() !== instrument.sid.toLowerCase() ||
        row.symbol !== instrument.ticker) {
      throw new TypeError("DataCedar bar SID and symbol must match the verified provider-to-EGX identity mapping");
    }
    if (row.adjustment !== "raw") {
      throw new TypeError("every DataCedar bar must explicitly use raw adjustment basis");
    }
    const timestampMs = Number(row.ts_ms);
    if (!Number.isSafeInteger(timestampMs) || timestampMs <= 0 || timestampMs > Date.parse(retrievedAt)) {
      throw new TypeError("bar timestamp must be a valid non-future epoch-millisecond value");
    }
    const date = cairoSessionDate(timestampMs);
    if (date < start || date > end) throw new RangeError("bar lies outside the requested Cairo-local date window");
    if (seen.has(date)) throw new TypeError("duplicate EGX session date in DataCedar response: " + date);
    if (previousDate && date <= previousDate) throw new TypeError("DataCedar bars must be strictly chronological");
    seen.add(date);
    previousDate = date;

    const open = row.open, high = row.high, low = row.low, close = row.close;
    const volume = Number(row.volume);
    if (![open, high, low, close, volume].every(Number.isFinite) ||
        open <= 0 || high <= 0 || low <= 0 || close <= 0 ||
        high < Math.max(open, close, low) || low > Math.min(open, close, high) ||
        !Number.isSafeInteger(volume) || volume < 0) {
      throw new TypeError("DataCedar returned an invalid raw OHLCV bar for " + date);
    }
    bars.push({ date, open, high, low, close, volume });
  }
  return bars;
}

/**
 * One-symbol, one-year, daily-only DataCedar research query.
 * It returns bars in memory and performs no archive write, file write, display,
 * publication, retry, batch request or cursor pagination.
 */
export async function fetchDataCedarInternalResearchBars({
  permissionRegistry,
  repositoryRoot = process.cwd(),
  instrument,
  identityLedger,
  identityVerification,
  start,
  end,
  apiKey = process.env.DATACEDAR_API_KEY,
  fetchImpl = globalThis.fetch,
  now = new Date()
}) {
  requireInstrument(instrument);
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new TypeError("now must be a valid Date");
  validateRange(start, end, now);
  const identity = await assertCanonicalInstrumentIdentity({
    instrument, identityLedger, identityVerification, repositoryRoot, start, end, decisionAt: now.toISOString()
  });
  await assertInternalResearchRights(permissionRegistry, repositoryRoot);
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    const error = new Error("DATACEDAR_API_KEY is required; credentials are never requested or stored by this tool");
    error.code = "DATACEDAR_CREDENTIAL_MISSING";
    throw error;
  }
  if (typeof fetchImpl !== "function") throw new TypeError("fetchImpl must be a function");

  const url = new URL(DATACEDAR_API_BASE + "/stocks/" + encodeURIComponent(instrument.sid) + "/bars");
  url.search = new URLSearchParams({
    timeframe: "1d", adjustment: "raw", order: "asc",
    limit: String(MAX_DAILY_BARS), start, end
  }).toString();
  const response = await fetchImpl(url, {
    method: "GET",
    redirect: "error",
    headers: { "X-API-Key": apiKey, Accept: "application/json" }
  });
  if (!response || typeof response.json !== "function") throw new TypeError("fetch response must expose json()");
  if (!response.ok) {
    const error = new Error("DataCedar request failed with HTTP " + String(response.status));
    error.code = response.status === 429 ? "DATACEDAR_RATE_LIMITED" :
      response.status === 401 ? "DATACEDAR_AUTH_FAILED" : "DATACEDAR_HTTP_ERROR";
    throw error;
  }
  const payload = await response.json();
  const retrievedAt = now.toISOString();
  const bars = validatePayload(payload, instrument, start, end, retrievedAt);
  return {
    schemaVersion: "1.0.0",
    sourceId: DATACEDAR_SOURCE_ID,
    mode: "private_internal_research_only",
    instrumentId: instrument.instrumentId,
    ticker: instrument.ticker,
    identityRecordId: identity.identityRecordId,
    identityVerifiedAt: identity.identityVerifiedAt,
    providerSid: instrument.sid,
    sessionStart: start,
    sessionEnd: end,
    retrievedAt,
    currency: "EGP",
    adjustmentBasis: "unadjusted",
    timeframe: "1d",
    bars,
    barCount: bars.length,
    completeSessionCoverage: false,
    archivePersisted: false,
    publiclyDisplayable: false,
    redistributable: false
  };
}

async function main() {
  const args = process.argv.slice(2);
  const value = key => { const index = args.indexOf(key); return index >= 0 ? args[index + 1] : null; };
  const repositoryRoot = path.resolve(value("--root") || process.cwd());
  const registryPath = value("--registry") || path.join(repositoryRoot, "data/reference/source-permissions.json");
  const permissionRegistry = JSON.parse(await readFile(registryPath, "utf8"));
  const instrument = {
    sid: value("--sid"),
    ticker: value("--ticker"),
    instrumentId: value("--instrument-id")
  };
  const identityLedger = JSON.parse(await readFile(value("--identity-ledger"), "utf8"));
  const identityVerification = JSON.parse(await readFile(value("--identity-verification"), "utf8"));
  const result = await fetchDataCedarInternalResearchBars({
    permissionRegistry, repositoryRoot, instrument, identityLedger, identityVerification,
    start: value("--start"), end: value("--end")
  });
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => {
    process.stderr.write(JSON.stringify({ code: error.code || "DATACEDAR_RESEARCH_FAILED", message: error.message }) + "\n");
    process.exitCode = 1;
  });
}
