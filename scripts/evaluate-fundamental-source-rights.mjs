import fs from "node:fs";
import { pathToFileURL } from "node:url";

export const REQUIRED_PERMISSIONS = ["read", "process", "store", "retain", "derived_analytics", "display", "automation"];

export function evaluateFundamentalRights(manifest) {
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
