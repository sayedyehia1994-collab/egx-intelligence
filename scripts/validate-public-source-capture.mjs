import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

function inside(root, candidate) {
  const rel = path.relative(root, candidate);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

export async function resolveSafeEvidencePath(root, relativePath) {
  if (typeof relativePath !== "string" || path.isAbsolute(relativePath)) throw new Error("invalid_relative_path");
  const realRoot = await realpath(root);
  const resolved = await realpath(path.resolve(realRoot, relativePath));
  if (!inside(realRoot, resolved)) throw new Error("path_traversal");
  return resolved;
}

export function verifyCaptureHash(expected, bytes) {
  return /^[a-f0-9]{64}$/i.test(expected ?? "") && createHash("sha256").update(bytes).digest("hex") === expected.toLowerCase();
}

function validIsoTimestamp(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, zone, , offsetHourText, offsetMinuteText] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const hour = Number(hourText), minute = Number(minuteText), second = Number(secondText);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1]) return false;
  if (hour > 23 || minute > 59 || second > 59) return false;
  if (zone !== "Z") {
    const offsetHour = Number(offsetHourText), offsetMinute = Number(offsetMinuteText);
    if (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0)) return false;
  }
  return Number.isFinite(Date.parse(value));
}

export function validateCaptureManifest(manifest, registry, root) {
  const errors = [];
  if (manifest?.schemaVersion !== 1 || !Array.isArray(manifest.captures)) {
    const rejected = Array.isArray(manifest?.captures) ? manifest.captures.length : 0;
    return { status: "blocked", admitted: 0, rejected, errors: ["invalid_manifest_schema"] };
  }
  if (!Array.isArray(registry?.sources) || registry.sources.some((source) =>
    !source || typeof source !== "object" || Array.isArray(source) ||
    typeof source.id !== "string" || source.id.trim() === "")) {
    return { status: "blocked", admitted: 0, rejected: manifest.captures.length, errors: ["invalid_source_registry_schema"] };
  }
  const sourceIds = registry.sources.map((source) => source.id);
  if (new Set(sourceIds).size !== sourceIds.length) {
    return { status: "blocked", admitted: 0, rejected: manifest.captures.length, errors: ["duplicate_source_registry_id"] };
  }
  const sources = new Map(registry.sources.map((source) => [source.id, source]));
  let admitted = 0;
  for (const [index, capture] of manifest.captures.entries()) {
    const prefix = `captures[${index}]`;
    if (!capture || typeof capture !== "object" || Array.isArray(capture)) {
      errors.push(`${prefix}:invalid_capture_schema`);
      continue;
    }
    const source = sources.get(capture.sourceId);
    if (!source) { errors.push(`${prefix}:unknown_source`); continue; }
    if (!["official_primary", "official_regulatory", "official_market_infrastructure", "official_issuer_primary"].includes(source.class)) {
      errors.push(`${prefix}:source_not_primary`); continue;
    }
    if (!["manual_public_review", "manual_document_download"].includes(capture.accessMode)) errors.push(`${prefix}:non_manual_access_mode`);
    let url;
    try { url = new URL(capture.sourceUrl); } catch { errors.push(`${prefix}:invalid_source_url`); continue; }
    const allowed = new Set(Array.isArray(source.domains) ? source.domains.filter((d) => typeof d === "string") : []);
    if (source.url) { try { allowed.add(new URL(source.url).hostname); } catch {} }
    if (url.protocol !== "https:" || !allowed.has(url.hostname)) errors.push(`${prefix}:source_host_not_allowlisted`);
    if (!validIsoTimestamp(capture.retrievedAt)) errors.push(`${prefix}:invalid_retrieval_timestamp`);
    if (capture.publishedAt != null && !validIsoTimestamp(capture.publishedAt)) errors.push(`${prefix}:invalid_publication_timestamp`);
    if (validIsoTimestamp(capture.retrievedAt) && validIsoTimestamp(capture.publishedAt) && Date.parse(capture.publishedAt) > Date.parse(capture.retrievedAt)) errors.push(`${prefix}:publication_after_retrieval`);
    if (typeof capture.relativePath !== "string" || path.isAbsolute(capture.relativePath)) errors.push(`${prefix}:invalid_relative_path`);
    else {
      const resolved = path.resolve(root, capture.relativePath);
      if (!inside(root, resolved)) errors.push(`${prefix}:path_traversal`);
    }
    if (!/^[a-f0-9]{64}$/i.test(capture.sha256 ?? "")) errors.push(`${prefix}:invalid_sha256`);
    const rights = capture.rights ?? {};
    if (rights.publicAccessObserved !== true) errors.push(`${prefix}:public_access_not_observed`);
    if (rights.storageAuthorized !== true) errors.push(`${prefix}:storage_not_authorized`);
    if (rights.automatedCollectionAuthorized !== false) errors.push(`${prefix}:automation_must_remain_disabled`);
    if (rights.displayAuthorized !== true && rights.displayAuthorized !== false) errors.push(`${prefix}:display_rights_must_be_explicit`);
    if (rights.redistributionAuthorized !== true && rights.redistributionAuthorized !== false) errors.push(`${prefix}:redistribution_rights_must_be_explicit`);
    if (!capture.sourceDocumentId || !capture.publisher) errors.push(`${prefix}:missing_source_identity`);
    if (!errors.some((e) => e.startsWith(prefix + ":"))) admitted++;
  }
  return { status: errors.length ? "blocked" : "validated", admitted, rejected: manifest.captures.length - admitted, errors };
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => {
    if (v.startsWith("--")) a.push([v.slice(2), all[i + 1]]);
    return a;
  }, []));
  if (!args.manifest || !args.registry || !args.root) throw new Error("Usage: --manifest FILE --registry FILE --root DIR");
  const root = path.resolve(args.root);
  const [manifest, registry] = await Promise.all([
    readFile(args.manifest, "utf8").then(JSON.parse),
    readFile(args.registry, "utf8").then(JSON.parse)
  ]);
  const result = validateCaptureManifest(manifest, registry, root);
  for (const [i, capture] of manifest.captures.entries()) {
    if (!capture.relativePath || path.isAbsolute(capture.relativePath)) continue;
    try {
      const file = await resolveSafeEvidencePath(root, capture.relativePath);
      const bytes = await readFile(file);
      if (!verifyCaptureHash(capture.sha256, bytes)) result.errors.push(`captures[${i}]:sha256_mismatch`);
    } catch (error) { result.errors.push(`captures[${i}]:${error.message === "path_traversal" ? "path_traversal" : "evidence_file_unavailable"}`); }
  }
  const rejectedIndexes = new Set();
  for (const error of result.errors) {
    const open = error.indexOf("[");
    const close = error.indexOf("]:", open);
    if (open >= 0 && close > open) rejectedIndexes.add(error.slice(open + 1, close));
  }
  result.rejected = result.errors.includes("invalid_manifest_schema") || result.errors.includes("invalid_source_registry_schema")
    ? manifest.captures.length
    : rejectedIndexes.size;
  result.admitted = manifest.captures.length - result.rejected;
  if (result.errors.length) result.status = "blocked";
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== "validated") process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
