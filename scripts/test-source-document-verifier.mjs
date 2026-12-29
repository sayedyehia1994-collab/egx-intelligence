import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { verifySourceDocument } from "./verify-source-document.mjs";

const bytes = Buffer.from("%PDF-1.7 official filing fixture");
const sha256 = createHash("sha256").update(bytes).digest("hex");
const base = {
  bytes, expectedSha256: sha256, sourceId: "egx_official",
  sourceUrl: "https://beta.egx.com.eg/ar/news/fixture",
  publicationAt: "2026-12-28T10:00:00Z",
  retrievedAt: "2026-12-28T12:05:00+02:00"
};
const valid = verifySourceDocument(base);
assert.equal(valid.ok, true);
assert.equal(valid.evidence.sha256, sha256);
assert.equal(valid.evidence.byteLength, bytes.length);
assert.equal(verifySourceDocument({...base, expectedSha256: "a".repeat(64)}).ok, false);
assert.equal(verifySourceDocument({...base, sourceId: "news_discovery"}).ok, false);
assert.equal(verifySourceDocument({...base, sourceUrl: "http://example.com/file.pdf"}).ok, false);
assert.equal(verifySourceDocument({...base, sourceUrl: "https://example.com/file.pdf"}).ok, false);
assert.equal(verifySourceDocument({...base, sourceUrl: "https://other.egx.com.eg/news/1"}).ok, false, "unregistered EGX subdomains must fail closed");
assert.equal(verifySourceDocument({...base, bytes: Buffer.alloc(0), expectedSha256: createHash("sha256").update(Buffer.alloc(0)).digest("hex")}).ok, false, "empty retained documents must not receive verification records");
assert.equal(verifySourceDocument({...base, sourceId: "issuer_ir", sourceUrl: "https://mubasher.info/issuer/disclosure"}).ok, false);
assert.equal(verifySourceDocument({...base, sourceId: "issuer_ir", sourceUrl: "https://arabfinance.com/news/issuer"}).ok, false);
assert.equal(verifySourceDocument({...base, sourceId: "issuer_ir", sourceUrl: "https://example.com/investor-relations"}).ok, false);
assert.equal(verifySourceDocument({...base, retrievedAt: "2026-12-28T09:00:00Z"}).ok, false);
assert.equal(verifySourceDocument({...base, publicationAt: "2026-12-28"}).ok, false);
assert.equal(verifySourceDocument({...base, expectedSha256: "not-a-hash"}).ok, false);
console.log("Source-document integrity PASS: primary-source allowlist, HTTPS provenance, timezone and byte-level SHA-256.");
