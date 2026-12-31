import { createHash } from "node:crypto";
import { lstat, readFile, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { decide, validateRegistry } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistry } from "./audit-source-permission-evidence.mjs";
const sha256 = value => createHash("sha256").update(value).digest("hex");
const REQUIRED_USES = ["collect", "store", "process"];
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day >= 1 && day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}
function validTimestamp(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
}
async function safeArchivePath(rootPath, value) {
  if (typeof value !== "string" || !value || isAbsolute(value) || value.split("/").some(part => !part || part === "." || part === "..")) throw new Error("archive_manifest_unsafe_path");
  const absolute = resolve(rootPath, value);
  const rel = relative(rootPath, absolute);
  if (!rel || rel.startsWith(".." + sep) || rel === ".." || isAbsolute(rel)) throw new Error("archive_manifest_path_escape");
  let current = rootPath;
  const parts = value.split("/");
  for (let index = 0; index < parts.length; index++) {
    current = resolve(current, parts[index]);
    let stat;
    try { stat = await lstat(current); }
    catch (error) {
      if (error.code === "ENOENT") throw new Error("archive_manifest_file_missing");
      throw error;
    }
    if (stat.isSymbolicLink()) throw new Error("archive_manifest_symlink_path");
    if (index < parts.length - 1 && !stat.isDirectory()) throw new Error("archive_manifest_parent_not_directory");
    if (index === parts.length - 1 && !stat.isFile()) throw new Error("archive_manifest_target_not_regular_file");
  }
  const canonical = await realpath(current);
  const canonicalRelative = relative(rootPath, canonical);
  if (!canonicalRelative || canonicalRelative.startsWith(".." + sep) || canonicalRelative === ".." || isAbsolute(canonicalRelative)) {
    throw new Error("archive_manifest_path_escape");
  }
  return canonical;
}
const countBars = batch => batch.instruments.reduce((sum, instrument) => sum + instrument.bars.length, 0);

/** Read admitted immutable records only; current permissions and byte integrity are rechecked. */
export async function readAdmittedMarketSessionArchive({ root, permissionRegistry, repositoryRoot = process.cwd() } = {}) {
  if (typeof root !== "string" || !root.trim()) throw new TypeError("archive root is required");
  validateRegistry(permissionRegistry);
  const evidence = await verifyApprovalEvidenceRegistry(permissionRegistry, { repositoryRoot });
  if (!evidence.ok) throw new Error("source_permission_evidence_invalid: " + evidence.errors.join("; "));
  const requestedRoot = resolve(root);
  let rootStat;
  try { rootStat = await lstat(requestedRoot); }
  catch (error) {
    if (error.code === "ENOENT") return { schemaVersion: "1.0.0", status: "empty", records: [], batches: [], rejected: [], replayReady: false, replayBlockers: ["archive_manifest_missing"] };
    throw error;
  }
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) throw new Error("archive_root_must_be_a_real_directory");
  const rootPath = await realpath(requestedRoot);
  const manifestPath = resolve(rootPath, "manifest.jsonl");
  let manifestStat;
  try { manifestStat = await lstat(manifestPath); }
  catch (error) {
    if (error.code === "ENOENT") return { schemaVersion: "1.0.0", status: "empty", records: [], batches: [], rejected: [], replayReady: false, replayBlockers: ["archive_manifest_missing"] };
    throw error;
  }
  if (manifestStat.isSymbolicLink() || !manifestStat.isFile()) throw new Error("archive_manifest_must_be_a_regular_file");
  const manifestRealPath = await realpath(manifestPath);
  const manifestRelative = relative(rootPath, manifestRealPath);
  if (!manifestRelative || manifestRelative.startsWith(".." + sep) || isAbsolute(manifestRelative)) throw new Error("archive_manifest_path_escape");
  const manifestText = await readFile(manifestRealPath, "utf8");
  const rejected = [], manifest = [], seen = new Set();
  for (const [index, line] of manifestText.split("\n").entries()) {
    if (!line.trim()) continue;
    let record;
    try { record = JSON.parse(line); } catch {
      rejected.push({ line: index + 1, recordId: null, reasons: ["manifest_line_invalid_json"] }); continue;
    }
    if (!record || record.schemaVersion !== "1.0.0" || typeof record.recordId !== "string" || seen.has(record.recordId) ||
        typeof record.sourceId !== "string" || !record.sourceId.trim() || !validDate(record.sessionDate) ||
        !validTimestamp(record.retrievedAt) || !validTimestamp(record.recordedAt) || record.admissionStatus !== "admitted" ||
        typeof record.parserVersion !== "string" || !record.parserVersion.trim() ||
        !/^[a-f0-9]{64}$/i.test(record.rawSha256 || "") || !/^[a-f0-9]{64}$/i.test(record.normalizedSha256 || "") ||
        !Number.isSafeInteger(record.rawByteLength) || record.rawByteLength <= 0 ||
        !Number.isSafeInteger(record.instrumentCount) || record.instrumentCount <= 0 ||
        !Number.isSafeInteger(record.barCount) || record.barCount <= 0) {
      rejected.push({ line: index + 1, recordId: record?.recordId ?? null, reasons: ["manifest_record_invalid"] }); continue;
    }
    seen.add(record.recordId); manifest.push({ ...record, manifestLine: index + 1 });
  }
  const byId = new Map(manifest.map(record => [record.recordId, record]));
  const superseded = new Set();
  for (const record of manifest) {
    if (record.supersedesRecordId == null) continue;
    const prior = byId.get(record.supersedesRecordId);
    if (!prior || prior.sourceId !== record.sourceId || prior.sessionDate !== record.sessionDate || prior.recordId === record.recordId) {
      rejected.push({ line: record.manifestLine, recordId: record.recordId, reasons: ["supersedes_reference_invalid"] }); continue;
    }
    superseded.add(prior.recordId);
  }
  const terminal = manifest.filter(record => !superseded.has(record.recordId));
  const counts = new Map();
  for (const record of terminal) {
    const key = record.sourceId + "|" + record.sessionDate; counts.set(key, (counts.get(key) || 0) + 1);
  }
  const conflicts = new Set([...counts].filter(([, count]) => count > 1).map(([key]) => key));
  const batches = [], verifiedRecords = [];
  for (const record of terminal) {
    const key = record.sourceId + "|" + record.sessionDate;
    if (conflicts.has(key)) {
      rejected.push({ line: record.manifestLine, recordId: record.recordId, reasons: ["multiple_terminal_records_for_source_session"] }); continue;
    }
    const denied = REQUIRED_USES.map(use => decide(permissionRegistry, record.sourceId, use)).filter(check => !check.allowed);
    if (denied.length) {
      rejected.push({ line: record.manifestLine, recordId: record.recordId, reasons: denied.map(check => "current_permission_" + check.use + "_" + check.decision) }); continue;
    }
    try {
      const [rawBytes, normalizedBytes] = await Promise.all([
        readFile(await safeArchivePath(rootPath, record.rawPath)),
        readFile(await safeArchivePath(rootPath, record.normalizedPath))
      ]);
      if (rawBytes.length !== record.rawByteLength || sha256(rawBytes) !== record.rawSha256 || sha256(normalizedBytes) !== record.normalizedSha256) throw new Error("archive_record_content_hash_mismatch");
      if (sha256([record.sourceId, record.sessionDate, record.rawSha256].join("|")) !== record.recordId) throw new Error("archive_record_id_mismatch");
      let batch;
      try { batch = JSON.parse(normalizedBytes.toString("utf8")); } catch { throw new Error("normalized_batch_invalid_json"); }
      if (!batch || batch.sourceId !== record.sourceId || batch.sessionDate !== record.sessionDate || batch.retrievedAt !== record.retrievedAt ||
          !Array.isArray(batch.instruments) || batch.instruments.length !== record.instrumentCount ||
          batch.instruments.some(item => !item || !Array.isArray(item.bars)) || countBars(batch) !== record.barCount) {
        throw new Error("normalized_batch_manifest_binding_mismatch");
      }
      verifiedRecords.push({
        recordId: record.recordId, sourceId: record.sourceId, sessionDate: record.sessionDate,
        retrievedAt: record.retrievedAt, recordedAt: record.recordedAt, parserVersion: record.parserVersion,
        rawSha256: record.rawSha256, normalizedSha256: record.normalizedSha256,
        supersedesRecordId: record.supersedesRecordId ?? null
      });
      batches.push({ archiveRecordId: record.recordId, batch });
    } catch (error) {
      rejected.push({ line: record.manifestLine, recordId: record.recordId, reasons: [error.message || "archive_record_read_failed"] });
    }
  }
  batches.sort((a, b) => a.batch.sessionDate === b.batch.sessionDate
    ? (a.batch.sourceId < b.batch.sourceId ? -1 : a.batch.sourceId > b.batch.sourceId ? 1 : 0)
    : (a.batch.sessionDate < b.batch.sessionDate ? -1 : 1));
  return {
    schemaVersion: "1.0.0",
    status: rejected.length ? (batches.length ? "partial_archive_verified" : "blocked") : (batches.length ? "archive_verified" : "empty"),
    recordCount: verifiedRecords.length, batches, records: verifiedRecords, rejected,
    replayReady: false,
    replayBlockers: batches.length ? ["quality_metrics_not_archived_or_independently_reconstructable"] : ["no_currently_permitted_verified_archive_records"]
  };
}
