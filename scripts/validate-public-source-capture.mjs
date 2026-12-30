import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { decide, validateRegistry as validateSourcePermissions } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistry } from "./audit-source-permission-evidence.mjs";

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

export function validateCaptureManifest(manifest, registry, root, permissionRegistry) {
  const errors = [];
  if (manifest?.schemaVersion !== 1 || !Array.isArray(manifest.captures)) {
    const rejected = Array.isArray(manifest?.captures) ? manifest.captures.length : 0;
    return { status: "blocked", admitted: 0, rejected, errors: ["invalid_manifest_schema"] };
  }
  if (!Array.isArray(registry?.sources)) {
    return { status: "blocked", admitted: 0, rejected: manifest.captures.length, errors: ["invalid_source_registry_schema"] };
  }
  try { validateSourcePermissions(permissionRegistry); }
  catch { return { status: "blocked", admitted: 0, rejected: manifest.captures.length, errors: ["invalid_source_permissions_registry"] }; }
  const sources = new Map(registry.sources.filter((s) => s && typeof s.id === "string").map((s) => [s.id, s]));
  let admitted = 0;
  for (const [index, capture] of manifest.captures.entries()) {
    const prefix = `captures[${index}]`;
    if (!capture || typeof capture !== "object" || Array.isArray(capture)) {
      errors.push(`${prefix}:invalid_capture_schema`);
      continue;
    }
    const source = sources.get(capture.sourceId);
    if (!source) { errors.push(`${prefix}:unknown_source`); continue; }
    for (const use of ["store", "process"]) {
      const permission = decide(permissionRegistry, capture.sourceId, use);
      if (!permission.allowed) errors.push(`${prefix}:permission_${use}_${permission.code.toLowerCase()}`);
    }
    if (!["official_primary", "official_regulatory", "official_market_infrastructure", "official_issuer_primary"].includes(source.class)) {
      errors.push(`${prefix}:source_not_primary`); continue;
    }
    if (!["manual_public_review", "manual_document_download"].includes(capture.accessMode)) errors.push(`${prefix}:non_manual_access_mode`);
    let url;
    try { url = new URL(capture.sourceUrl); } catch { errors.push(`${prefix}:invalid_source_url`); continue; }
    const allowed = new Set(Array.isArray(source.domains) ? source.domains.filter((d) => typeof d === "string") : []);
    if (source.url) { try { allowed.add(new URL(source.url).hostname); } catch {} }
    if (url.protocol !== "https:" || !allowed.has(url.hostname)) errors.push(`${prefix}:source_host_not_allowlisted`);
    if (!Number.isFinite(Date.parse(capture.retrievedAt))) errors.push(`${prefix}:invalid_retrieval_timestamp`);
    if (capture.publishedAt != null && !Number.isFinite(Date.parse(capture.publishedAt))) errors.push(`${prefix}:invalid_publication_timestamp`);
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
  const [manifest, registry, permissionRegistry] = await Promise.all([
    readFile(args.manifest, "utf8").then(JSON.parse),
    readFile(args.registry, "utf8").then(JSON.parse),
    readFile(args.permissions || "data/reference/source-permissions.json", "utf8").then(JSON.parse)
  ]);
  const permissionEvidence = await verifyApprovalEvidenceRegistry(permissionRegistry, { repositoryRoot: root });
  const result = validateCaptureManifest(manifest, registry, root, permissionRegistry);
  if (!permissionEvidence.ok) result.errors.push(...permissionEvidence.errors.map(error => "source_permission_evidence:" + error));
  for (const [i, capture] of (Array.isArray(manifest.captures) ? manifest.captures : []).entries()) {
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
  result.rejected = result.errors.includes("invalid_manifest_schema") || result.errors.includes("invalid_source_registry_schema") || result.errors.includes("invalid_source_permissions_registry") || result.errors.some(error => error.startsWith("source_permission_evidence:"))
    ? (Array.isArray(manifest.captures) ? manifest.captures.length : 0)
    : rejectedIndexes.size;
  result.admitted = (Array.isArray(manifest.captures) ? manifest.captures.length : 0) - result.rejected;
  if (result.errors.length) result.status = "blocked";
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== "validated") process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
