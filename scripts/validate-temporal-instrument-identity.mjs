import { readFile, writeFile } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isValidEgyptianIsin, normalizeReutersCode } from "./reconcile-ticker-identities.mjs";

const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= monthDays[month - 1];
};
const validTimestamp = value => {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match || !validDate(match[1])) return false;
  const [, , hour, minute, second, zone, offsetHour = "0", offsetMinute = "0"] = match;
  if (Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) return false;
  if (zone !== "Z" && (Number(offsetHour) > 14 || Number(offsetMinute) > 59 ||
      (Number(offsetHour) === 14 && Number(offsetMinute) !== 0))) return false;
  return Number.isFinite(Date.parse(value));
};
const overlaps = (aStart, aEnd, bStart, bEnd) =>
  Date.parse(aStart) < Date.parse(bEnd ?? "9999-12-31T23:59:59.999Z") &&
  Date.parse(bStart) < Date.parse(aEnd ?? "9999-12-31T23:59:59.999Z");
const dayOverlaps = (aStart, aEnd, bStart, bEnd) =>
  aStart < (bEnd ?? "9999-12-31") && bStart < (aEnd ?? "9999-12-31");

function validateEvidence(evidence, recordId) {
  if (!evidence || typeof evidence !== "object") throw new Error(`Missing source evidence for ${recordId}`);
  let url;
  try { url = new URL(evidence.source_url); } catch { throw new Error(`Invalid evidence URL for ${recordId}`); }
  if (url.protocol !== "https:" || !["egx.com.eg", "www.egx.com.eg", "beta.egx.com.eg"].includes(url.hostname)) {
    throw new Error(`Evidence must use an approved official EGX HTTPS hostname for ${recordId}`);
  }
  if (!validTimestamp(evidence.captured_at)) throw new Error(`Evidence captured_at must be timezone-aware for ${recordId}`);
  if (!/^[a-f0-9]{64}$/i.test(evidence.capture_sha256 ?? "")) throw new Error(`Evidence capture_sha256 must be a SHA-256 for ${recordId}`);
}

export function validateTemporalIdentityLedger(ledger) {
  if (ledger?.schema_version !== "1.0.0" || !Array.isArray(ledger.records)) {
    throw new Error("Temporal identity ledger schema_version 1.0.0 and records[] are required");
  }
  const ids = new Set();
  for (const [index, record] of ledger.records.entries()) {
    const label = record?.record_id ?? `index ${index}`;
    if (!record || typeof record !== "object" || Array.isArray(record)) throw new Error(`Invalid identity record at ${label}`);
    if (typeof record.record_id !== "string" || !record.record_id.trim() || ids.has(record.record_id)) throw new Error(`Missing or duplicate record_id at ${label}`);
    ids.add(record.record_id);
    const code = normalizeReutersCode(record.reuters_code);
    if (!code || code !== record.reuters_code || !/^[A-Z0-9][A-Z0-9._-]{0,19}\.CA$/.test(code)) {
      throw new Error(`reuters_code must be a normalized, syntactically valid CODE.CA symbol for ${label}`);
    }
    if (!isValidEgyptianIsin(record.isin) || record.canonical_instrument_id !== record.isin) throw new Error(`A checksum-valid Egyptian ISIN must be the canonical instrument ID for ${label}`);
    if (!validDate(record.valid_from) || (record.valid_to_exclusive !== null && record.valid_to_exclusive !== undefined && !validDate(record.valid_to_exclusive))) {
      throw new Error(`Invalid effective-date interval for ${label}`);
    }
    if (record.valid_to_exclusive && record.valid_to_exclusive <= record.valid_from) throw new Error(`Empty effective-date interval for ${label}`);
    if (!validTimestamp(record.known_from) || (record.known_to_exclusive !== null && record.known_to_exclusive !== undefined && !validTimestamp(record.known_to_exclusive))) {
      throw new Error(`Invalid knowledge-time interval for ${label}`);
    }
    if (record.known_to_exclusive && Date.parse(record.known_to_exclusive) <= Date.parse(record.known_from)) throw new Error(`Empty knowledge-time interval for ${label}`);
    validateEvidence(record.evidence, record.record_id);
    if (Date.parse(record.evidence.captured_at) > Date.parse(record.known_from)) throw new Error(`Evidence cannot be known before it was captured for ${label}`);
  }

  for (let i = 0; i < ledger.records.length; i++) {
    for (let j = i + 1; j < ledger.records.length; j++) {
      const a = ledger.records[i], b = ledger.records[j];
      const effectiveOverlap = dayOverlaps(a.valid_from, a.valid_to_exclusive, b.valid_from, b.valid_to_exclusive);
      const knowledgeOverlap = overlaps(a.known_from, a.known_to_exclusive, b.known_from, b.known_to_exclusive);
      if (!effectiveOverlap || !knowledgeOverlap) continue;
      if (a.reuters_code === b.reuters_code) {
        if (a.canonical_instrument_id !== b.canonical_instrument_id) throw new Error(`Conflicting bitemporal identity for Reuters code ${a.reuters_code}: ${a.record_id} / ${b.record_id}`);
        throw new Error(`Duplicate overlapping bitemporal identity records for Reuters code ${a.reuters_code}: ${a.record_id} / ${b.record_id}`);
      }
      if (a.isin === b.isin && a.reuters_code !== b.reuters_code) {
        throw new Error(`ISIN ${a.isin} maps to multiple Reuters codes in overlapping bitemporal intervals`);
      }
    }
  }
  return { valid: true, record_count: ledger.records.length, unique_reuters_codes: new Set(ledger.records.map(x => x.reuters_code)).size, unique_isins: new Set(ledger.records.map(x => x.isin)).size };
}

export function resolveInstrumentIdentity(ledger, { reutersCode, sessionDate, decisionAt }) {
  validateTemporalIdentityLedger(ledger);
  const code = normalizeReutersCode(reutersCode);
  if (!code || !validDate(sessionDate) || !validTimestamp(decisionAt)) throw new Error("reutersCode, valid sessionDate and timezone-aware decisionAt are required");
  const candidates = ledger.records.filter(record =>
    record.reuters_code === code &&
    record.valid_from <= sessionDate &&
    (!record.valid_to_exclusive || sessionDate < record.valid_to_exclusive) &&
    Date.parse(record.known_from) <= Date.parse(decisionAt) &&
    (!record.known_to_exclusive || Date.parse(decisionAt) < Date.parse(record.known_to_exclusive))
  );
  if (candidates.length === 0) return { status: "IDENTITY_NOT_ESTABLISHED_AS_OF", eligible: false, reuters_code: code, session_date: sessionDate, decision_at: decisionAt, reason: "No official identity record covers both the effective session and the decision-time knowledge boundary." };
  if (candidates.length > 1) return { status: "AMBIGUOUS_TEMPORAL_IDENTITY", eligible: false, reuters_code: code, session_date: sessionDate, decision_at: decisionAt, candidate_record_ids: candidates.map(x => x.record_id) };
  const record = candidates[0];
  return { status: "IDENTITY_RESOLVED_BYTE_VERIFICATION_REQUIRED", eligible: false, identityResolved: true, reuters_code: code, canonical_instrument_id: record.canonical_instrument_id, isin: record.isin, session_date: sessionDate, decision_at: decisionAt, identity_record_id: record.record_id, evidence: record.evidence, reason: "Bitemporal identity metadata resolves the mapping, but source-byte verification and independent data-admission gates remain mandatory." };
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try { return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]); }
  catch { return false; }
}

if (isMainModule()) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((all, token, i, arr) => {
    if (token.startsWith("--")) all.push([token.slice(2), arr[i + 1]]);
    return all;
  }, []));
  if (!args.ledger || !args.out) throw new Error("Usage: node scripts/validate-temporal-instrument-identity.mjs --ledger FILE --out FILE [--ticker CODE --session YYYY-MM-DD --decision-at ISO]");
  const ledger = JSON.parse(await readFile(args.ledger, "utf8"));
  const validation = validateTemporalIdentityLedger(ledger);
  const resolution = args.ticker ? resolveInstrumentIdentity(ledger, { reutersCode: args.ticker, sessionDate: args.session, decisionAt: args["decision-at"] }) : null;
  const report = { generated_at: new Date().toISOString(), validation, resolution };
  await writeFile(args.out, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
}
