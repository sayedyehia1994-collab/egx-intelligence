import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

export const REQUIRED_PERMISSIONS = ["read", "process", "store", "retain", "derived_analytics", "display", "automation"];

export function evaluateFundamentalRights(manifest, { repositoryRoot = process.cwd() } = {}) {
  if (!manifest || manifest.policy !== "fail_closed_per_document" || !Array.isArray(manifest.documents) || manifest.documents.length === 0) {
    return { approved: false, errors: ["invalid_or_empty_manifest"], documents: [] };
  }
  const ids = new Set();
  const documents = manifest.documents.map((doc) => {
    const missing = [];
    if (!doc.id || ids.has(doc.id)) missing.push("unique_document_id");
    ids.add(doc.id);
    for (const field of ["issuer", "document_date", "captured_at", "source_type", "source_url", "terms_status"]) {
      if (typeof doc[field] !== "string" || !doc[field].trim()) missing.push(field);
    }
    if (!Array.isArray(doc.input_files) || doc.input_files.length === 0) missing.push("input_files");
    if (!doc.rights || typeof doc.rights !== "object") missing.push("rights");
    for (const permission of REQUIRED_PERMISSIONS) if (doc.rights?.[permission] !== "approved") missing.push(`rights.${permission}`);
    if (doc.terms_status !== "reviewed_and_approved") missing.push("terms_status_approval");
    const approvedPermissions = REQUIRED_PERMISSIONS.filter(permission => doc.rights?.[permission] === "approved");
    if (approvedPermissions.length > 0) {
      let validEvidenceUrl = false;
      try { const evidenceUrl = new URL(doc.rights_evidence_url); validEvidenceUrl = evidenceUrl.protocol === "https:" && Boolean(evidenceUrl.hostname); } catch {}
      if (!validEvidenceUrl) missing.push("rights_evidence_url");
      if (typeof doc.rights_evidence_reviewer !== "string" || !doc.rights_evidence_reviewer.trim()) missing.push("rights_evidence_reviewer");
      if (typeof doc.rights_evidence_reviewed_at !== "string" || !Number.isFinite(Date.parse(doc.rights_evidence_reviewed_at))) missing.push("rights_evidence_reviewed_at");
      if (typeof doc.rights_evidence_scope !== "string" || !doc.rights_evidence_scope.trim()) missing.push("rights_evidence_scope");
      if (!Array.isArray(doc.rights_evidence_permissions) || approvedPermissions.some(permission => !doc.rights_evidence_permissions.includes(permission))) missing.push("rights_evidence_permissions_scope");
      if (typeof doc.rights_evidence_sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(doc.rights_evidence_sha256)) missing.push("rights_evidence_sha256");
      const evidencePath = doc.rights_evidence_file;
      if (typeof evidencePath !== "string" || !evidencePath.trim() || path.isAbsolute(evidencePath) || evidencePath.includes("\\") ||
          evidencePath.split("/").some(part => !part || part === "." || part === "..")) {
        missing.push("rights_evidence_file_safe_repository_relative_path");
      } else {
        try {
          const root = fs.realpathSync(repositoryRoot);
          const absolute = fs.realpathSync(path.resolve(root, evidencePath));
          const relative = path.relative(root, absolute);
          if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
            missing.push("rights_evidence_file_path_escape");
          } else {
            const actualHash = createHash("sha256").update(fs.readFileSync(absolute)).digest("hex");
            if (actualHash !== String(doc.rights_evidence_sha256 || "").toLowerCase()) missing.push("rights_evidence_sha256_mismatch");
          }
        } catch {
          missing.push("rights_evidence_file_unavailable_or_unverifiable");
        }
      }
    }
    return { id: doc.id ?? null, approved: missing.length === 0, missing };
  });
  const errors = documents.filter((doc) => !doc.approved).map((doc) => `${doc.id ?? "unknown"}:${doc.missing.join(",")}`);
  return { approved: errors.length === 0, errors, documents };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const manifestIndex = args.indexOf("--manifest");
  const outputIndex = args.indexOf("--github-output");
  if (manifestIndex < 0 || !args[manifestIndex + 1]) {
    console.error("Usage: node evaluate-fundamental-source-rights.mjs --manifest <path> [--github-output <path>]");
    process.exit(2);
  }
  const manifest = JSON.parse(fs.readFileSync(args[manifestIndex + 1], "utf8"));
  const result = evaluateFundamentalRights(manifest);
  if (outputIndex >= 0 && args[outputIndex + 1]) fs.appendFileSync(args[outputIndex + 1], `approved=${result.approved}\n`);
  console.log(JSON.stringify(result, null, 2));
  if (!result.approved) console.warn("Fundamental source processing remains withheld: every source document needs independently approved terms and all required permissions.");
  
}
