#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const PRIMARY_SOURCES = new Set(["egx_official", "fra_official", "mcdr_official", "issuer_ir"]);
const APPROVED_ISSUER_IR_HOSTS = new Set([]); // Fail closed until each issuer domain is independently verified and explicitly registered.
const OFFICIAL_HOSTS = {
  egx_official: ["beta.egx.com.eg", "egx.com.eg"],
  fra_official: ["fra.gov.eg"],
  mcdr_official: ["mcdr.com.eg"]
};
const isTimestamp = value => typeof value === "string" && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));

export function verifySourceDocument({ bytes, expectedSha256, sourceId, sourceUrl, publicationAt, retrievedAt }) {
  const errors = [];
  if (!Buffer.isBuffer(bytes) && !(bytes instanceof Uint8Array)) errors.push("document bytes must be a Buffer or Uint8Array");
  if (!PRIMARY_SOURCES.has(sourceId)) errors.push("sourceId must identify an approved primary source");
  if (typeof sourceUrl !== "string") errors.push("sourceUrl is required");
  else {
    try {
      const url = new URL(sourceUrl);
      if (url.protocol !== "https:") errors.push("sourceUrl must use HTTPS");
      const allowedHosts = OFFICIAL_HOSTS[sourceId];
      if (allowedHosts && !allowedHosts.some(host => url.hostname === host || url.hostname.endsWith("." + host))) {
        errors.push("sourceUrl host is not an approved domain for sourceId");
      }
      if (sourceId === "issuer_ir" && !APPROVED_ISSUER_IR_HOSTS.has(url.hostname)) {
        errors.push("issuer_ir host is not in the independently verified exact-domain allowlist");
      }
      if (sourceId === "issuer_ir" && url.hostname.split(".").some(label => ["arabfinance", "mubasher", "ent", "foudalens"].includes(label.toLowerCase()))) {
        errors.push("issuer_ir cannot use a known republished or secondary-news domain");
      }
    } catch { errors.push("sourceUrl must be a valid URL"); }
  }
  if (!isTimestamp(publicationAt)) errors.push("publicationAt must be an ISO timestamp with timezone");
  if (!isTimestamp(retrievedAt)) errors.push("retrievedAt must be an ISO timestamp with timezone");
  if (isTimestamp(publicationAt) && isTimestamp(retrievedAt) && Date.parse(retrievedAt) < Date.parse(publicationAt)) errors.push("retrievedAt cannot precede publicationAt");
  if (typeof expectedSha256 !== "string" || !/^[a-f0-9]{64}$/i.test(expectedSha256)) errors.push("expectedSha256 must be a 64-character SHA-256 hex digest");
  const actualSha256 = Buffer.isBuffer(bytes) || bytes instanceof Uint8Array
    ? createHash("sha256").update(bytes).digest("hex")
    : null;
  if (actualSha256 && expectedSha256 && actualSha256.toLowerCase() !== expectedSha256.toLowerCase()) errors.push("document SHA-256 does not match expectedSha256");
  return { ok: errors.length === 0, errors, evidence: errors.length ? null : {
    sourceId, sourceUrl, publicationAt, retrievedAt, algorithm: "sha256",
    sha256: actualSha256, byteLength: bytes.byteLength
  }};
}

async function main() {
  const [file, sourceId, sourceUrl, publicationAt, retrievedAt, expectedSha256] = process.argv.slice(2);
  if (!file || !sourceId || !sourceUrl || !publicationAt || !retrievedAt || !expectedSha256) {
    console.error("Usage: node scripts/verify-source-document.mjs <file> <sourceId> <sourceUrl> <publicationAt> <retrievedAt> <sha256>");
    process.exitCode = 2; return;
  }
  const bytes = await readFile(file);
  const result = verifySourceDocument({ bytes, sourceId, sourceUrl, publicationAt, retrievedAt, expectedSha256 });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}
if (process.argv[1] && new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1))) main().catch(error => { console.error(error); process.exitCode = 1; });
