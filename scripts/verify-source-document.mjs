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
const isTimestamp = value => {
  if (typeof value !== "string") return false;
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

export function isApprovedPrimarySourceUrl(sourceId, sourceUrl) {
  if (!PRIMARY_SOURCES.has(sourceId) || typeof sourceUrl !== "string") return false;
  try {
    const url = new URL(sourceUrl);
    if (url.protocol !== "https:") return false;
    const allowedHosts = OFFICIAL_HOSTS[sourceId];
    if (allowedHosts) return allowedHosts.includes(url.hostname);
    return sourceId === "issuer_ir" && APPROVED_ISSUER_IR_HOSTS.has(url.hostname);
  } catch { return false; }
}

// Validates the shape and provenance fields of a verifier-produced record only.
// It does not re-hash bytes; original bytes must be passed to verifySourceDocument.
export function isValidSourceVerificationRecord(evidence, expectedSourceUrl = null) {
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) return false;
  if (!PRIMARY_SOURCES.has(evidence.sourceId) || !isApprovedPrimarySourceUrl(evidence.sourceId, evidence.sourceUrl)) return false;
  if (typeof expectedSourceUrl !== "string" || !expectedSourceUrl.trim() || evidence.sourceUrl !== expectedSourceUrl) return false;
  if (evidence.algorithm !== "sha256" || typeof evidence.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(evidence.sha256)) return false;
  if (!Number.isInteger(evidence.byteLength) || evidence.byteLength <= 0) return false;
  if (!isTimestamp(evidence.publicationAt) || !isTimestamp(evidence.retrievedAt)) return false;
  return Date.parse(evidence.retrievedAt) >= Date.parse(evidence.publicationAt);
}

export function verifySourceDocument({ bytes, expectedSha256, sourceId, sourceUrl, publicationAt, retrievedAt }) {
  const errors = [];
  if (!Buffer.isBuffer(bytes) && !(bytes instanceof Uint8Array)) errors.push("document bytes must be a Buffer or Uint8Array");
  else if (bytes.byteLength <= 0) errors.push("document bytes must not be empty");
  if (!PRIMARY_SOURCES.has(sourceId)) errors.push("sourceId must identify an approved primary source");
  if (typeof sourceUrl !== "string") errors.push("sourceUrl is required");
  else if (!isApprovedPrimarySourceUrl(sourceId, sourceUrl)) errors.push("sourceUrl must use HTTPS on an exact allowlisted primary-source hostname");
  if (!isTimestamp(publicationAt)) errors.push("publicationAt must be an ISO timestamp with timezone");
  if (!isTimestamp(retrievedAt)) errors.push("retrievedAt must be an ISO timestamp with timezone");
  if (isTimestamp(publicationAt) && isTimestamp(retrievedAt) && Date.parse(retrievedAt) < Date.parse(publicationAt)) errors.push("retrievedAt cannot precede publicationAt");
  if (typeof expectedSha256 !== "string" || !/^[a-f0-9]{64}$/i.test(expectedSha256)) errors.push("expectedSha256 must be a 64-character SHA-256 hex digest");
  const actualSha256 = (Buffer.isBuffer(bytes) || bytes instanceof Uint8Array) && bytes.byteLength > 0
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
