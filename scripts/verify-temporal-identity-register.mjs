#!/usr/bin/env node
import { readFile, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { auditTemporalInstrumentIdentity } from "./audit-temporal-instrument-identity.mjs";
import { verifySourceDocument } from "./verify-source-document.mjs";
import { decide, validateRegistry as validateSourcePermissions } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistry } from "./audit-source-permission-evidence.mjs";

const HASH = /^sha256:[a-f0-9]{64}$/i;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const isTimestamp = value => {
  if (typeof value !== "string" || !TIMESTAMP.test(value)) return false;
  const match = /^(\\d{4}-\\d{2}-\\d{2})T([01]\\d|2[0-3]):([0-5]\\d):([0-5]\\d)(?:\\.\\d+)?(Z|[+-](\\d{2}):([0-5]\\d))$/.exec(value);
  if (!match) return false;
  const date = new Date(match[1] + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== match[1]) return false;
  if (match[5] !== "Z") {
    const hours = Number(match[6]), minutes = Number(match[7]);
    if (hours > 14 || (hours === 14 && minutes !== 0)) return false;
  }
  return Number.isFinite(Date.parse(value));
};

function sameEvidence(a, b) {
  const fields = ["sourceId", "sourceUrl", "publicationAt", "retrievedAt", "algorithm", "sha256", "byteLength"];
  return Boolean(a && typeof a === "object" && !Array.isArray(a)) &&
    fields.every(field => a[field] === b[field]);
}

async function resolveEvidencePath(root, value) {
  if (typeof value !== "string" || !value.trim() || isAbsolute(value) || value.includes("\\")) {
    throw new Error("sourceDocumentPath must be a non-empty repository-relative path");
  }
  const segments = value.split("/");
  if (segments.some(segment => !segment || segment === "." || segment === "..")) {
    throw new Error("sourceDocumentPath cannot contain empty, dot, or parent path segments");
  }
  const rootReal = await realpath(root);
  const candidate = await realpath(resolve(rootReal, ...segments));
  const rel = relative(rootReal, candidate);
  if (!rel || rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel)) {
    throw new Error("sourceDocumentPath must resolve to a file inside the repository root");
  }
  return candidate;
}

/**
 * Re-verifies each identity claim against retained original bytes.
 * A copied sourceVerification object or hash string alone is never sufficient.
 */
export async function verifyTemporalIdentityRegister(register, { repositoryRoot = process.cwd(), permissionRegistry } = {}) {
  const errors = [], warnings = [], verified = [];
  if (!register || typeof register !== "object" || Array.isArray(register) || !Array.isArray(register.records)) {
    return { ok: false, errors: ["register.records must be an array"], warnings, records: [], summary: { productionEligible: false } };
  }

  try { validateSourcePermissions(permissionRegistry); }
  catch {
    return { ok: false, errors: ["source permissions registry is invalid or missing"], warnings, records: [], summary: { productionEligible: false } };
  }
  const permissionEvidence = await verifyApprovalEvidenceRegistry(permissionRegistry, { repositoryRoot });
  if (!permissionEvidence.ok) {
    return { ok: false, errors: permissionEvidence.errors.map(error => "source permission evidence: " + error), warnings, records: [], summary: { productionEligible: false, rejectedClaimCount: register.records.length } };
  }
  const temporal = auditTemporalInstrumentIdentity(register);
  if (!temporal.ok) errors.push(...temporal.errors.map(error => "temporal register: " + error));
  if (register.records.length === 0) warnings.push("identity register is empty; no real identity claims have been admitted");

  for (const [index, record] of register.records.entries()) {
    const label = record?.recordId || "record#" + index;
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      errors.push(label + ": record must be an object");
      continue;
    }
    const recordErrorStart = errors.length;
    if (record.evidenceStatus !== "byte_verified_primary") {
      errors.push(label + ": evidenceStatus must be byte_verified_primary");
    }
    for (const use of ["store", "process"]) {
      const permission = decide(permissionRegistry, record.sourceId, use);
      if (!permission.allowed) errors.push(label + ": source permission for " + use + " is not approved (" + permission.code + ")");
    }
    if (!HASH.test(record.sourceDocumentHash || "")) {
      errors.push(label + ": sourceDocumentHash must be sha256:<64 hex characters>");
    }
    if (!isTimestamp(record.knownFrom)) errors.push(label + ": knownFrom must be a timezone-aware ISO timestamp");

    let bytes, computed;
    try {
      const evidencePath = await resolveEvidencePath(repositoryRoot, record.sourceDocumentPath);
      bytes = await readFile(evidencePath);
      computed = verifySourceDocument({
        bytes,
        expectedSha256: String(record.sourceDocumentHash || "").replace(/^sha256:/i, ""),
        sourceId: record.sourceId,
        sourceUrl: record.sourceUrl,
        publicationAt: record.publicationAt,
        retrievedAt: record.retrievedAt
      });
    } catch (error) {
      errors.push(label + ": original source bytes unavailable or unsafe: " + error.message);
      continue;
    }

    if (!computed.ok) {
      for (const error of computed.errors) errors.push(label + ": " + error);
      continue;
    }
    if (!sameEvidence(record.sourceVerification, computed.evidence)) {
      errors.push(label + ": sourceVerification does not exactly match freshly verified original bytes and metadata");
      continue;
    }
    if (Date.parse(record.knownFrom) < Date.parse(computed.evidence.retrievedAt)) {
      errors.push(label + ": knownFrom cannot precede original-byte retrieval time");
      continue;
    }
    if (errors.length > recordErrorStart) continue;
    verified.push({ recordId: record.recordId, sourceDocumentHash: "sha256:" + computed.evidence.sha256, byteLength: computed.evidence.byteLength });
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    records: verified,
    summary: {
      identityClaimCount: register.records.length,
      byteVerifiedClaimCount: verified.length,
      rejectedClaimCount: register.records.length - verified.length,
      temporalRegisterValid: temporal.ok,
      productionEligible: false
    }
  };
}

async function main() {
  const args = process.argv.slice(2);
  const value = name => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : null; };
  const registerPath = value("--register") || "data/reference/temporal-instrument-identities.json";
  const repositoryRoot = value("--root") || process.cwd();
  const [register, permissionRegistry] = await Promise.all([
    readFile(resolve(repositoryRoot, registerPath), "utf8").then(JSON.parse),
    readFile(value("--permissions") || resolve(repositoryRoot, "data/reference/source-permissions.json"), "utf8").then(JSON.parse)
  ]);
  const result = await verifyTemporalIdentityRegister(register, { repositoryRoot, permissionRegistry });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}
if (process.argv[1] && new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1))) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
