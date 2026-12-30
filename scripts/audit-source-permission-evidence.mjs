#!/usr/bin/env node
/**
 * Verify that every approved source/use is backed by retained, byte-identical
 * permission evidence. URLs and approval-shaped metadata alone are insufficient.
 */
import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { validateRegistry } from "./source-permission-gate.mjs";

function isInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

export function verifyApprovalEvidenceRegistrySync(registry, { repositoryRoot = process.cwd() } = {}) {
  const errors = [];
  const verified = [];
  try { validateRegistry(registry); }
  catch (error) {
    return { ok: false, errors: ["invalid_permission_registry: " + error.message], verified, approvalCount: 0 };
  }
  let root;
  try { root = realpathSync(repositoryRoot); }
  catch (error) { return { ok: false, errors: ["repository_root_unavailable: " + error.message], verified, approvalCount: 0 }; }
  for (const source of registry.sources) {
    if (!source || !Object.values(source.uses || {}).includes("approved")) continue;
    const approval = source.approval;
    const label = "source " + source.id;
    try {
      const relativePath = approval.evidenceDocumentPath;
      if (typeof relativePath !== "string" || !relativePath.trim() || path.isAbsolute(relativePath) || relativePath.includes("\\\\") ||
          relativePath.split("/").some(part => !part || part === "." || part === "..")) {
        throw new Error("unsafe_or_invalid_evidence_document_path");
      }
      const file = realpathSync(path.resolve(root, relativePath));
      if (!isInside(root, file)) throw new Error("permission_evidence_path_escape");
      const bytes = readFileSync(file);
      const actual = createHash("sha256").update(bytes).digest("hex");
      if (actual !== approval.evidenceSha256.toLowerCase()) throw new Error("permission_evidence_sha256_mismatch");
      verified.push({ sourceId: source.id, sha256: actual, byteLength: bytes.length });
    } catch (error) {
      errors.push(label + ": " + error.message);
    }
  }
  const approvalCount = registry.sources.filter(source => source && Object.values(source.uses || {}).includes("approved")).length;
  return { ok: errors.length === 0, errors, verified, approvalCount };
}

export async function verifyApprovalEvidenceRegistry(registry, { repositoryRoot = process.cwd() } = {}) {
  const errors = [];
  const verified = [];
  try { validateRegistry(registry); }
  catch (error) {
    return { ok: false, errors: ["invalid_permission_registry: " + error.message], verified, approvalCount: 0 };
  }
  const root = await realpath(repositoryRoot);
  for (const source of registry.sources) {
    if (!source || !Object.values(source.uses || {}).includes("approved")) continue;
    const approval = source.approval;
    const label = "source " + source.id;
    try {
      const relativePath = approval.evidenceDocumentPath;
      if (typeof relativePath !== "string" || !relativePath.trim() || path.isAbsolute(relativePath) || relativePath.includes("\\\\") ||
          relativePath.split("/").some(part => !part || part === "." || part === "..")) {
        throw new Error("unsafe_or_invalid_evidence_document_path");
      }
      const file = await realpath(path.resolve(root, relativePath));
      if (!isInside(root, file)) throw new Error("permission_evidence_path_escape");
      const bytes = await readFile(file);
      const actual = createHash("sha256").update(bytes).digest("hex");
      if (actual !== approval.evidenceSha256.toLowerCase()) throw new Error("permission_evidence_sha256_mismatch");
      verified.push({ sourceId: source.id, sha256: actual, byteLength: bytes.length });
    } catch (error) {
      errors.push(label + ": " + error.message);
    }
  }
  const approvalCount = registry.sources.filter(source => source && Object.values(source.uses || {}).includes("approved")).length;
  return { ok: errors.length === 0, errors, verified, approvalCount };
}

async function main() {
  const args = process.argv.slice(2);
  const value = key => { const index = args.indexOf(key); return index >= 0 ? args[index + 1] : null; };
  const repositoryRoot = path.resolve(value("--root") || process.cwd());
  const registryPath = value("--registry") || path.join(repositoryRoot, "data/reference/source-permissions.json");
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  const result = await verifyApprovalEvidenceRegistry(registry, { repositoryRoot });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
