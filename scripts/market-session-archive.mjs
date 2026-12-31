import { createHash } from "node:crypto";
import { mkdir, open, readFile, rm } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { decide } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistry } from "./audit-source-permission-evidence.mjs";

const sha256 = value => createHash("sha256").update(value).digest("hex");
const safeId = value => typeof value === "string" && /^[a-z0-9][a-z0-9._-]{0,79}$/i.test(value);
const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y,m,d] = value.split("-").map(Number);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  return y > 0 && m >= 1 && m <= 12 && d >= 1 &&
    d <= [31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
};
const validTimestamp = value => typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
  Number.isFinite(Date.parse(value));

function inside(root, candidate) {
  const rel = candidate.slice(root.length);
  return candidate === root || (rel.startsWith(sep) && !rel.split(sep).includes(".."));
}
async function writeImmutable(path, bytes) {
  await mkdir(dirname(path), { recursive: true });
  try {
    const handle = await open(path, "wx");
    try { await handle.writeFile(bytes); await handle.sync(); } finally { await handle.close(); }
    return "created";
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const existing = await readFile(path);
    if (!existing.equals(bytes)) throw new Error("immutable_archive_path_conflict");
    return "already_exists_identical";
  }
}
async function acquireLock(path, attempts = 100) {
  for (let i = 0; i < attempts; i++) {
    try { await mkdir(path); return; }
    catch (error) {
      if (error.code !== "EEXIST") throw error;
      await new Promise(resolveDelay => setTimeout(resolveDelay, 20));
    }
  }
  throw new Error("archive_manifest_lock_timeout");
}

async function verifyManifestRecords(rootPath, records) {
  const seen = new Set();
  for (const record of records) {
    if (!record || typeof record.recordId !== "string" || seen.has(record.recordId)) {
      throw new Error("archive_manifest_duplicate_or_invalid_record_id");
    }
    seen.add(record.recordId);
    for (const [field, hashField, lengthField] of [
      ["rawPath", "rawSha256", "rawByteLength"],
      ["normalizedPath", "normalizedSha256", null]
    ]) {
      const relative = record[field];
      if (typeof relative !== "string" || relative.startsWith("/") ||
          relative.split("/").some(part => !part || part === "." || part === "..")) {
        throw new Error("archive_manifest_unsafe_path");
      }
      const absolute = resolve(rootPath, relative);
      if (!inside(rootPath, absolute)) throw new Error("archive_manifest_path_escape");
      const bytes = await readFile(absolute);
      if (sha256(bytes) !== record[hashField] ||
          (lengthField && bytes.length !== record[lengthField])) {
        throw new Error("archive_manifest_content_hash_mismatch");
      }
    }
  }
}

/**
 * Persist a source observation and normalized session only after independent
 * admission, session confirmation, and collect/store/process rights are supplied.
 * Synthetic fixtures are used by tests; this module does not retrieve data.
 */
export async function appendMarketSessionArchive({
  root,
  batch,
  rawPayload,
  admission,
  permissionRegistry,
  repositoryRoot = process.cwd(),
  marketSessionDecision,
  parserVersion,
  now = new Date()
}) {
  if (typeof root !== "string" || !root.trim()) throw new TypeError("archive root is required");
  if (!batch || typeof batch !== "object" || Array.isArray(batch)) throw new TypeError("normalized batch is required");
  if (!safeId(batch.sourceId)) throw new TypeError("sourceId must be a safe stable identifier");
  if (!validDate(batch.sessionDate)) throw new TypeError("sessionDate must be a real YYYY-MM-DD date");
  if (!validTimestamp(batch.retrievedAt)) throw new TypeError("retrievedAt must be timezone-aware ISO-8601");
  if (typeof parserVersion !== "string" || !parserVersion.trim()) throw new TypeError("parserVersion is required");
  if (!(Buffer.isBuffer(rawPayload) || rawPayload instanceof Uint8Array || typeof rawPayload === "string")) {
    throw new TypeError("rawPayload must contain the exact original source bytes");
  }
  if (admission?.status !== "ELIGIBLE_FOR_PRODUCTION_REVIEW" || admission.eligibleForProductionReview !== true || admission.productionApprovalGranted !== false) throw new Error("market_batch_admission_not_approved_for_production_review");
  let permissionEvidence;
  try {
    permissionEvidence = await verifyApprovalEvidenceRegistry(permissionRegistry, { repositoryRoot });
  } catch (error) {
    throw new Error("source_permission_evidence_verification_failed: " + error.message);
  }
  if (!permissionEvidence.ok ||
      !["collect","store","process"].every(use => decide(permissionRegistry, batch.sourceId, use).allowed)) {
    throw new Error("source_collect_store_process_rights_not_independently_verified");
  }
  if (marketSessionDecision?.decision !== "confirmed_trading" ||
      marketSessionDecision.confirmed !== true ||
      marketSessionDecision.sessionDate !== batch.sessionDate ||
      !validDate(marketSessionDecision.reviewedAt) ||
      typeof marketSessionDecision.evidenceUrl !== "string") {
    throw new Error("confirmed_official_egx_session_decision_required");
  }
  let sessionEvidenceUrl;
  try { sessionEvidenceUrl = new URL(marketSessionDecision.evidenceUrl); } catch { sessionEvidenceUrl = null; }
  if (!sessionEvidenceUrl || sessionEvidenceUrl.protocol !== "https:" ||
      !["egx.com.eg","www.egx.com.eg","beta.egx.com.eg"].includes(sessionEvidenceUrl.hostname) ||
      sessionEvidenceUrl.username || sessionEvidenceUrl.password || sessionEvidenceUrl.port) {
    throw new Error("confirmed_official_egx_session_decision_required");
  }
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new TypeError("now must be a valid Date");
  const bytes = Buffer.isBuffer(rawPayload) ? rawPayload : Buffer.from(rawPayload);
  if (!bytes.length) throw new Error("empty_raw_source_payload");
  const rootPath = resolve(root);
  const rawSha256 = sha256(bytes);
  const normalizedBytes = Buffer.from(JSON.stringify(batch, null, 2) + "\n");
  const normalizedSha256 = sha256(normalizedBytes);
  const recordId = sha256([batch.sourceId,batch.sessionDate,rawSha256].join("|"));
  const rawRelative = join("raw", batch.sourceId, batch.sessionDate, rawSha256 + ".bin");
  const normalizedRelative = join("normalized", batch.sourceId, batch.sessionDate, recordId + ".json");
  const rawPath = resolve(rootPath, rawRelative);
  const normalizedPath = resolve(rootPath, normalizedRelative);
  if (!inside(rootPath, rawPath) || !inside(rootPath, normalizedPath)) throw new Error("archive_path_escape");
  const manifestPath = join(rootPath, "manifest.jsonl");
  const lockPath = join(rootPath, ".manifest.lock");
  await mkdir(rootPath, { recursive: true });
  await acquireLock(lockPath);
  try {
    let records = [];
    try {
      const text = await readFile(manifestPath, "utf8");
      records = text.split("\n").filter(Boolean).map(line => JSON.parse(line));
    } catch (error) { if (error.code !== "ENOENT") throw error; }
    await verifyManifestRecords(rootPath, records);
    const prior = records.find(record => record.recordId === recordId);
    if (prior) {
      if (prior.rawSha256 !== rawSha256 || prior.normalizedSha256 !== normalizedSha256) {
        throw new Error("archive_record_id_collision");
      }
      const rawCheck = await readFile(resolve(rootPath, prior.rawPath));
      const normalizedCheck = await readFile(resolve(rootPath, prior.normalizedPath));
      if (sha256(rawCheck) !== rawSha256 || sha256(normalizedCheck) !== normalizedSha256) {
        throw new Error("existing_archive_record_integrity_failure");
      }
      return { status: "already_admitted", recordId, rawSha256, normalizedSha256, supersedesRecordId: prior.supersedesRecordId ?? null };
    }
    const previous = records.filter(record => record.sourceId === batch.sourceId && record.sessionDate === batch.sessionDate)
      .sort((a,b) => String(a.recordedAt).localeCompare(String(b.recordedAt))).at(-1);
    await writeImmutable(rawPath, bytes);
    await writeImmutable(normalizedPath, normalizedBytes);
    const record = {
      schemaVersion: "1.0.0",
      recordId,
      sourceId: batch.sourceId,
      sessionDate: batch.sessionDate,
      retrievedAt: batch.retrievedAt,
      recordedAt: now.toISOString(),
      rawPath: rawRelative.split(sep).join("/"),
      rawSha256,
      rawByteLength: bytes.length,
      normalizedPath: normalizedRelative.split(sep).join("/"),
      normalizedSha256,
      parserVersion,
      instrumentCount: batch.instruments.length,
      barCount: batch.instruments.reduce((sum, instrument) => sum + instrument.bars.length, 0),
      supersedesRecordId: previous?.recordId ?? null,
      admissionStatus: "admitted"
    };
    const handle = await open(manifestPath, "a");
    try { await handle.writeFile(JSON.stringify(record) + "\n"); await handle.sync(); }
    finally { await handle.close(); }
    return { status: "admitted", ...record };
  } finally {
    await rm(lockPath, { recursive: true, force: true });
  }
}
