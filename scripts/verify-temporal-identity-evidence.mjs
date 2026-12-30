#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFile, writeFile, realpath } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { validateTemporalIdentityLedger } from "./validate-temporal-instrument-identity.mjs";

const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
};
const validTimestamp = value => {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match || !validDate(match[1])) return false;
  const [, , hour, minute, second, zone, , offsetHour, offsetMinute] = match;
  if (+hour > 23 || +minute > 59 || +second > 59) return false;
  if (zone !== "Z" && (+offsetHour > 14 || +offsetMinute > 59 || (+offsetHour === 14 && +offsetMinute !== 0))) return false;
  return Number.isFinite(Date.parse(value));
};


async function resolveRetainedCapture(repositoryRoot, value) {
  if (typeof value !== "string" || !value.trim() || isAbsolute(value) || value.includes(String.fromCharCode(92))) {
    throw new Error("capture path must be repository-relative");
  }
  const segments = value.split("/");
  if (segments.some(segment => !segment || segment === "." || segment === "..")) {
    throw new Error("capture path contains unsafe path segments");
  }
  const root = await realpath(repositoryRoot);
  const target = await realpath(resolve(root, ...segments));
  const rel = relative(root, target);
  if (!rel || rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel)) {
    throw new Error("capture path escapes repository root");
  }
  return { absolutePath: target, relativePath: rel.split(sep).join("/") };
}

export async function verifyTemporalIdentityEvidence({ ledger, captures, verifiedAt, repositoryRoot = process.cwd() }) {
  validateTemporalIdentityLedger(ledger);
  if (!validTimestamp(verifiedAt)) throw new TypeError("verifiedAt must be a timezone-aware ISO timestamp");
  if (!captures || typeof captures !== "object" || Array.isArray(captures)) throw new TypeError("captures must be a record_id keyed object");
  const records = [];
  for (const record of ledger.records) {
    const capture = captures[record.record_id];
    const result = { record_id: record.record_id, verified: false, source_url: capture?.source_url ?? null, sha256: null, byte_length: null, source_document_path: null, verified_at: verifiedAt, errors: [] };
    if (Date.parse(verifiedAt) < Date.parse(record.evidence.captured_at)) result.errors.push("verification_precedes_source_capture");
    if (!capture || typeof capture.path !== "string" || !capture.path.trim()) result.errors.push("retained_original_bytes_path_missing");
    else {
      if (capture.source_url !== record.evidence.source_url) result.errors.push("capture_source_url_does_not_match_ledger");
      try {
        const retained = await resolveRetainedCapture(repositoryRoot, capture.path);
        result.source_document_path = retained.relativePath;
        const bytes = await readFile(retained.absolutePath);
        result.sha256 = createHash("sha256").update(bytes).digest("hex");
        result.byte_length = bytes.byteLength;
        if (result.sha256.toLowerCase() !== record.evidence.capture_sha256.toLowerCase()) result.errors.push("retained_original_bytes_sha256_mismatch");
        if (bytes.byteLength <= 0) result.errors.push("retained_original_bytes_empty");
        } catch (error) {
        result.errors.push("retained_original_bytes_unreadable:" + (error.code || error.message));
      }
    }
    result.verified = result.errors.length === 0;
    records.push(result);
  }
  const verified = records.length > 0 && records.every(record => record.verified);
  return { schema_version: "1.0.0", verified, verification_method: "sha256_of_retained_original_bytes", verified_at: verifiedAt, record_count: records.length, verified_count: records.filter(record => record.verified).length, records };
}


export async function reverifyTemporalIdentityEvidenceReport({ ledger, verification, repositoryRoot = process.cwd() }) {
  validateTemporalIdentityLedger(ledger);
  const reportRecords = Array.isArray(verification?.records) ? verification.records : [];
  const reportErrors = [];
  const reportIds = reportRecords.map(item => item?.record_id).filter(id => typeof id === "string");
  if (!validTimestamp(verification?.verified_at)) reportErrors.push("verification_report_timestamp_missing_or_invalid");
  else if (ledger.records.some(record => Date.parse(verification.verified_at) < Date.parse(record.evidence.captured_at))) {
    reportErrors.push("verification_report_precedes_source_capture");
  }
  if (reportRecords.length !== ledger.records.length) reportErrors.push("verification_record_count_mismatch");
  if (new Set(reportIds).size !== reportIds.length) reportErrors.push("duplicate_verification_record_id");
  if (reportRecords.some(item => !ledger.records.some(record => record.record_id === item?.record_id))) {
    reportErrors.push("unexpected_verification_record_id");
  }
  const records = [];
  for (const ledgerRecord of ledger.records) {
    const supplied = reportRecords.find(item => item?.record_id === ledgerRecord.record_id);
    const result = {
      record_id: ledgerRecord.record_id,
      verified: false,
      source_url: supplied?.source_url ?? null,
      sha256: null,
      byte_length: null,
      source_document_path: supplied?.source_document_path ?? null,
      verified_at: verification?.verified_at ?? null,
      errors: []
    };
    if (!supplied || supplied.verified !== true) result.errors.push("successful_verification_record_missing");
    if (validTimestamp(verification?.verified_at) && Date.parse(verification.verified_at) < Date.parse(ledgerRecord.evidence.captured_at)) {
      result.errors.push("verification_precedes_source_capture");
    }
    if (supplied?.verified_at !== verification?.verified_at) result.errors.push("verification_record_timestamp_mismatch");
    if (supplied?.source_url !== ledgerRecord.evidence.source_url) result.errors.push("verification_source_url_mismatch");
    if (typeof supplied?.sha256 !== "string" || supplied.sha256.toLowerCase() !== ledgerRecord.evidence.capture_sha256.toLowerCase()) {
      result.errors.push("verification_sha256_does_not_match_ledger");
    }
    if (!Number.isInteger(supplied?.byte_length) || supplied.byte_length <= 0) result.errors.push("verification_byte_length_missing_or_invalid");
    if (typeof supplied?.source_document_path !== "string" || !supplied.source_document_path) {
      result.errors.push("retained_original_bytes_path_missing");
    } else {
      try {
        const retained = await resolveRetainedCapture(repositoryRoot, supplied.source_document_path);
        result.source_document_path = retained.relativePath;
        const bytes = await readFile(retained.absolutePath);
        result.sha256 = createHash("sha256").update(bytes).digest("hex");
        result.byte_length = bytes.byteLength;
        if (result.sha256.toLowerCase() !== ledgerRecord.evidence.capture_sha256.toLowerCase()) result.errors.push("current_retained_bytes_sha256_mismatch");
        if (bytes.byteLength !== supplied.byte_length) result.errors.push("current_retained_bytes_length_mismatch");
      } catch (error) {
        result.errors.push("current_retained_bytes_unreadable:" + (error.code || error.message));
      }
    }
    result.verified = result.errors.length === 0;
    records.push(result);
  }
  const verified = records.length > 0 && reportErrors.length === 0 && records.every(record => record.verified) &&
    verification?.verified === true && verification.record_count === records.length &&
    verification.verified_count === records.length && validTimestamp(verification.verified_at);
  return {
    schema_version: "1.0.0",
    verified,
    report_errors: reportErrors,
    verification_method: "fresh_sha256_recheck_of_retained_original_bytes",
    verified_at: verification?.verified_at ?? null,
    record_count: records.length,
    verified_count: records.filter(record => record.verified).length,
    records
  };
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
  if (!args.ledger || !args.captures || !args["verified-at"] || !args.out) throw new Error("Usage: node scripts/verify-temporal-identity-evidence.mjs --ledger FILE --captures FILE --verified-at ISO --out FILE");
  const repositoryRoot = args.root || process.cwd();
  const [ledger, captures] = await Promise.all([
    readFile(args.ledger, "utf8").then(JSON.parse),
    readFile(args.captures, "utf8").then(JSON.parse)
  ]);
  const report = await verifyTemporalIdentityEvidence({ ledger, captures, verifiedAt: args["verified-at"], repositoryRoot });
  await writeFile(args.out, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ verified: report.verified, record_count: report.record_count, verified_count: report.verified_count }, null, 2));
  if (!report.verified) process.exitCode = 1;
}
