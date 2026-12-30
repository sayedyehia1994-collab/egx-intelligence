import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { isValidEgyptianIsin } from "./reconcile-ticker-identities.mjs";

const FAMILIES = new Set(["equity", "treasury_bill", "government_bond", "sukuk", "corporate_bond", "securitization_tranche", "fund_etf"]);
const SEGMENTS = new Set(["main", "sme", "otc", "debt", "funds", "unknown_pending_evidence"]);
const STATUSES = new Set(["active", "suspended", "delisted", "matured", "redeemed", "inactive"]);
const isDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (y < 1 || m < 1 || m > 12) return false;
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return d >= 1 && d <= days[m - 1];
};
const isTimestamp = value => {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match || !isDate(match[1])) return false;
  const [, , hour, minute, second, zone, , offsetHour, offsetMinute] = match;
  if (+hour > 23 || +minute > 59 || +second > 59) return false;
  if (zone !== "Z" && (+offsetHour > 14 || +offsetMinute > 59 || (+offsetHour === 14 && +offsetMinute !== 0))) return false;
  return Number.isFinite(Date.parse(value));
};

export function normalizeIsin(value) {
  return typeof value === "string" ? value.replace(/\s+/g, "").toUpperCase() : "";
}
export function isValidIsin(value) {
  const isin = normalizeIsin(value);
  if (!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(isin)) return false;
  const expanded = [...isin].map(ch => /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch).join("");
  const digits = [...expanded].map(Number);
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits[i];
    if (double) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}

function verifyEvidence(evidenceList, fail, rootDir) {
  if (!Array.isArray(evidenceList) || evidenceList.length === 0) {
    fail("sourceEvidence must contain at least one retained primary document");
    return;
  }
  for (const evidence of evidenceList) {
    if (typeof evidence.sourceUrl !== "string" || !evidence.sourceUrl.startsWith("https://")) fail("evidence sourceUrl must use HTTPS");
    if (typeof evidence.documentTitle !== "string" || !evidence.documentTitle.trim()) fail("evidence documentTitle is required");
    if (!isDate(evidence.publishedAt)) fail("evidence publishedAt must be a real YYYY-MM-DD date");
    if (!evidence.sha256 || !/^[a-f0-9]{64}$/i.test(evidence.sha256)) fail("evidence sha256 must be a 64-character hex digest");
    if (!Number.isInteger(evidence.byteLength) || evidence.byteLength <= 0) fail("evidence byteLength must be a positive integer");
    if (!isTimestamp(evidence.capturedAt) || !isTimestamp(evidence.reviewedAt)) fail("evidence capturedAt and reviewedAt must be timezone-aware timestamps");
    if (isTimestamp(evidence.capturedAt) && isTimestamp(evidence.reviewedAt) && Date.parse(evidence.reviewedAt) < Date.parse(evidence.capturedAt)) fail("evidence review cannot precede capture");
    if (!evidence.retainedPath || path.isAbsolute(evidence.retainedPath) || evidence.retainedPath.split(/[\\/]/).includes("..")) {
      fail("evidence retainedPath must be a safe repository-relative path");
      continue;
    }
    const target = path.resolve(rootDir, evidence.retainedPath);
    let real;
    try { real = fs.realpathSync(target); } catch { fail("retained evidence file is missing"); continue; }
    const root = fs.realpathSync(rootDir);
    if (real !== root && !real.startsWith(root + path.sep)) { fail("retained evidence resolves outside repository root"); continue; }
    const bytes = fs.readFileSync(real);
    const digest = crypto.createHash("sha256").update(bytes).digest("hex");
    if (bytes.length !== evidence.byteLength || digest !== String(evidence.sha256).toLowerCase()) fail("retained evidence bytes do not match declared byteLength/SHA-256");
  }
}

export function validateInstrumentMaster(master, rootDir = process.cwd()) {
  const errors = [];
  const ids = new Set();
  const isins = new Set();
  const aliases = [];
  const records = Array.isArray(master.records) ? master.records : [];
  if (!Array.isArray(master.records)) errors.push("records must be an array");
  for (const record of records) {
    const at = record.instrumentId || "<missing-instrument-id>";
    const fail = message => errors.push(`${at}: ${message}`);
    if (!record.instrumentId || ids.has(record.instrumentId)) fail("instrumentId is missing or duplicated");
    ids.add(record.instrumentId);
    if (!FAMILIES.has(record.instrumentFamily)) fail("instrumentFamily is not in the canonical family taxonomy");
    if (!isValidIsin(record.isin)) fail("ISIN is malformed or fails the ISO 6166/Luhn check digit");
    if (record.instrumentFamily === "equity" && !isValidEgyptianIsin(record.isin)) fail("Egyptian equity ISIN must pass the existing EG-prefix Egyptian ISIN validator");
    const isin = normalizeIsin(record.isin);
    if (isin && isins.has(isin)) fail("ISIN is duplicated across canonical instruments");
    if (isin) isins.add(isin);
    if (typeof record.issuerId !== "string" || !record.issuerId.trim()) fail("issuerId is required; do not infer it from display name");
    if (typeof record.exchangeCode !== "string" || !/^[A-Z0-9]{2,12}$/.test(record.exchangeCode)) fail("exchangeCode must be a canonical uppercase code");
    if (!SEGMENTS.has(record.marketSegment)) fail("marketSegment is not in the canonical segment taxonomy");
    if (typeof record.currency !== "string" || !/^[A-Z]{3}$/.test(record.currency)) fail("currency must be a three-letter uppercase ISO 4217 code");
    if (!STATUSES.has(record.status)) fail("status is not in the instrument status taxonomy");
    if (!isDate(record.validFrom)) fail("validFrom must be a real YYYY-MM-DD date");
    if (record.validTo !== undefined && (!isDate(record.validTo) || (isDate(record.validFrom) && record.validTo < record.validFrom))) fail("validTo must be a real date on or after validFrom");
    if (!isTimestamp(record.knownFrom)) fail("knownFrom must be a timezone-aware knowledge timestamp");
    if (record.knownTo !== undefined && (!isTimestamp(record.knownTo) || (isTimestamp(record.knownFrom) && Date.parse(record.knownTo) <= Date.parse(record.knownFrom)))) fail("knownTo must be a timezone-aware timestamp after knownFrom");
    if (record.aliases !== undefined && !Array.isArray(record.aliases)) fail("aliases must be an array when supplied");
    for (const alias of Array.isArray(record.aliases) ? record.aliases : []) {
      if (typeof alias.symbol !== "string" || !/^[A-Z0-9._-]{1,32}$/.test(alias.symbol)) fail("alias symbol must be a normalized uppercase market symbol");
      if (typeof alias.exchangeCode !== "string" || !/^[A-Z0-9]{2,12}$/.test(alias.exchangeCode)) fail("alias exchangeCode is invalid");
      if (!isDate(alias.validFrom)) fail("alias validFrom must be a real YYYY-MM-DD date");
      if (alias.validTo !== undefined && (!isDate(alias.validTo) || (isDate(alias.validFrom) && alias.validTo < alias.validFrom))) fail("alias validTo must be on or after validFrom");
      if (!isTimestamp(alias.knownFrom)) fail("alias knownFrom must be a timezone-aware knowledge timestamp");
      if (alias.knownTo !== undefined && (!isTimestamp(alias.knownTo) || (isTimestamp(alias.knownFrom) && Date.parse(alias.knownTo) <= Date.parse(alias.knownFrom)))) fail("alias knownTo must be a timezone-aware timestamp after knownFrom");
      aliases.push({ instrumentId: record.instrumentId, symbol: alias.symbol, exchangeCode: alias.exchangeCode, from: alias.validFrom, to: alias.validTo || "9999-12-31", knownFrom: alias.knownFrom, knownTo: alias.knownTo || "9999-12-31T23:59:59.999Z" });
    }
    verifyEvidence(record.sourceEvidence, fail, rootDir);
  }
  for (let i = 0; i < aliases.length; i++) {
    for (let j = i + 1; j < aliases.length; j++) {
      const a = aliases[i], b = aliases[j];
      if (a.instrumentId !== b.instrumentId && a.symbol === b.symbol && a.exchangeCode === b.exchangeCode && a.from <= b.to && b.from <= a.to && Date.parse(a.knownFrom) < Date.parse(b.knownTo) && Date.parse(b.knownFrom) < Date.parse(a.knownTo)) {
        errors.push(`${a.instrumentId}/${b.instrumentId}: overlapping effective ticker alias ${a.exchangeCode}:${a.symbol}`);
      }
    }
  }
  return { valid: errors.length === 0, errors, instrumentCount: records.length, aliasCount: aliases.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const masterPath = process.argv[2] || "data/reference/instrument-master.json";
  const master = JSON.parse(fs.readFileSync(masterPath, "utf8"));
  const result = validateInstrumentMaster(master);
  if (!result.valid) {
    for (const error of result.errors) console.error(error);
    process.exitCode = 1;
  } else {
    console.log(`Instrument master valid: ${result.instrumentCount} instrument(s), ${result.aliasCount} ticker alias(es); retained evidence re-hashed.`);
  }
}
