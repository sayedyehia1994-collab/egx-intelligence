import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { verifyTemporalIdentityRegister } from "./verify-temporal-identity-register.mjs";
import { verifySourceDocument } from "./verify-source-document.mjs";

const root = await mkdtemp(join(tmpdir(), "egx-temporal-identity-"));
try {
  await mkdir(join(root, "evidence"), { recursive: true });
  const bytes = Buffer.from("synthetic original EGX identity evidence fixture");
  await writeFile(join(root, "evidence", "identity.pdf"), bytes);
  const digest = createHash("sha256").update(bytes).digest("hex");
  const metadata = {
    sourceId: "egx_official",
    sourceUrl: "https://egx.com.eg/synthetic-identity-notice",
    publicationAt: "2026-01-02T00:00:00Z",
    retrievedAt: "2026-01-03T00:00:00Z"
  };
  const attestation = verifySourceDocument({ bytes, expectedSha256: digest, ...metadata });
  assert.equal(attestation.ok, true);
  const claim = (recordId, identifierType, identifierValue) => ({
    recordId, instrumentId: "EGX:SYNTHETIC-1", identifierType, identifierValue,
    validFrom: "2026-01-01", validTo: null,
    knownFrom: "2026-01-03T00:00:00Z", knownTo: null,
    sourceId: metadata.sourceId, sourceUrl: metadata.sourceUrl,
    evidenceStatus: "byte_verified_primary",
    sourceDocumentHash: "sha256:" + digest,
    sourceDocumentPath: "evidence/identity.pdf",
    sourceVerification: attestation.evidence
  });
  const register = { records: [
    claim("r1", "reuters_code", "SYN1.CA"),
    claim("i1", "isin", "EGS000000001")
  ] };

  const valid = await verifyTemporalIdentityRegister(register, { repositoryRoot: root });
  assert.equal(valid.ok, true, JSON.stringify(valid.errors));
  assert.equal(valid.summary.byteVerifiedClaimCount, 2);
  assert.equal(valid.summary.productionEligible, false);

  const tamperedBytes = Buffer.from("different bytes");
  await writeFile(join(root, "evidence", "identity.pdf"), tamperedBytes);
  const tampered = await verifyTemporalIdentityRegister(register, { repositoryRoot: root });
  assert.equal(tampered.ok, false);
  assert.equal(tampered.errors.some(error => error.includes("SHA-256")), true);

  await writeFile(join(root, "evidence", "identity.pdf"), bytes);
  const forgedAttestation = structuredClone(register);
  forgedAttestation.records[0].sourceVerification.sha256 = "b".repeat(64);
  assert.equal((await verifyTemporalIdentityRegister(forgedAttestation, { repositoryRoot: root })).ok, false);

  const futureKnowledge = structuredClone(register);
  futureKnowledge.records[0].knownFrom = "2026-01-02T00:00:00Z";
  assert.equal((await verifyTemporalIdentityRegister(futureKnowledge, { repositoryRoot: root })).ok, false);

  const traversal = structuredClone(register);
  traversal.records[0].sourceDocumentPath = "../outside.pdf";
  assert.equal((await verifyTemporalIdentityRegister(traversal, { repositoryRoot: root })).ok, false);

  const missing = structuredClone(register);
  missing.records[0].sourceDocumentPath = "evidence/missing.pdf";
  assert.equal((await verifyTemporalIdentityRegister(missing, { repositoryRoot: root })).ok, false);

  const empty = await verifyTemporalIdentityRegister({ records: [] }, { repositoryRoot: root });
  assert.equal(empty.ok, true);
  assert.equal(empty.summary.identityClaimCount, 0);
  assert.equal(empty.warnings.length, 1);

  const malformed = await verifyTemporalIdentityRegister({ records: [null] }, { repositoryRoot: root });
  assert.equal(malformed.ok, false);
  assert.equal(malformed.summary.productionEligible, false);
  console.log("Temporal identity byte-intake PASS: original bytes re-hashed, exact source attestation matched, unsafe paths and future knowledge rejected; synthetic fixtures only.");
} finally {
  await rm(root, { recursive: true, force: true });
}
