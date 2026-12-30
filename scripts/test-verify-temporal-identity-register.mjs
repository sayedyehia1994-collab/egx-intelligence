import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { verifyTemporalIdentityRegister } from "./verify-temporal-identity-register.mjs";
import { verifySourceDocument } from "./verify-source-document.mjs";

const root = await mkdtemp(join(tmpdir(), "egx-temporal-identity-"));
const outsidePath = root + "-outside.pdf";
const outsideDirectory = root + "-outside-directory";
const permissionRegistry={schemaVersion:"1.0.0",uses:["collect","store","process","display","redistribute"],defaultDecision:"denied",sources:[{id:"egx_official",name:"Egyptian Exchange",class:"official_primary",reason:"Synthetic test approval covers only storage and processing for temporary test evidence.",approval:{evidenceUrl:"https://example.com/permission-letter",evidenceDocumentPath:"evidence/permission-letter.txt",evidenceSha256:"a".repeat(64),reviewer:"test reviewer",reviewedAt:"2026-12-29",scope:"synthetic test fixture only",uses:["store","process"]},uses:{collect:"denied",store:"approved",process:"approved",display:"denied",redistribute:"denied"}}]};

try {
  await mkdir(join(root, "evidence"), { recursive: true });
  const bytes = Buffer.from("synthetic original EGX identity evidence fixture");
  const permissionBytes = Buffer.from("synthetic permission approval fixture; not a real approval");
  await writeFile(join(root, "evidence", "permission-letter.txt"), permissionBytes);
  permissionRegistry.sources[0].approval.evidenceSha256 = createHash("sha256").update(permissionBytes).digest("hex");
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
    ...metadata,
    evidenceStatus: "byte_verified_primary",
    sourceDocumentHash: "sha256:" + digest,
    sourceDocumentPath: "evidence/identity.pdf",
    sourceVerification: attestation.evidence
  });
  const register = { records: [
    claim("r1", "reuters_code", "SYN1.CA"),
    claim("i1", "isin", "EGS000000001")
  ] };

  const valid = await verifyTemporalIdentityRegister(register, { repositoryRoot: root, permissionRegistry });
  assert.equal(valid.ok, true, JSON.stringify(valid.errors));
  assert.equal(valid.summary.byteVerifiedClaimCount, 2);
  assert.equal(valid.summary.productionEligible, false);

  const tamperedBytes = Buffer.from("different bytes");
  await writeFile(join(root, "evidence", "identity.pdf"), tamperedBytes);
  const tampered = await verifyTemporalIdentityRegister(register, { repositoryRoot: root, permissionRegistry });
  assert.equal(tampered.ok, false);
  assert.equal(tampered.errors.some(error => error.includes("SHA-256")), true);

  await writeFile(join(root, "evidence", "identity.pdf"), bytes);
  const forgedAttestation = structuredClone(register);
  forgedAttestation.records[0].sourceVerification.sha256 = "b".repeat(64);
  assert.equal((await verifyTemporalIdentityRegister(forgedAttestation, { repositoryRoot: root, permissionRegistry })).ok, false);

  const futureKnowledge = structuredClone(register);
  futureKnowledge.records[0].knownFrom = "2026-01-02T00:00:00Z";
  assert.equal((await verifyTemporalIdentityRegister(futureKnowledge, { repositoryRoot: root, permissionRegistry })).ok, false);

  const impossiblePublicationDate = structuredClone(register);
  impossiblePublicationDate.records[0].publicationAt = "2026-02-31T00:00:00Z";
  assert.equal((await verifyTemporalIdentityRegister(impossiblePublicationDate, { repositoryRoot: root, permissionRegistry })).ok, false,
    "source publication timestamps with impossible calendar dates must be rejected");

  const traversal = structuredClone(register);
  traversal.records[0].sourceDocumentPath = "../outside.pdf";
  assert.equal((await verifyTemporalIdentityRegister(traversal, { repositoryRoot: root, permissionRegistry })).ok, false);

  const missing = structuredClone(register);
  missing.records[0].sourceDocumentPath = "evidence/missing.pdf";
  assert.equal((await verifyTemporalIdentityRegister(missing, { repositoryRoot: root, permissionRegistry })).ok, false);

  // A repository-relative path must not escape through a symlink.
  await writeFile(outsidePath, bytes);
  await symlink(outsidePath, join(root, "evidence", "identity-escape.pdf"));
  const symlinkEscape = structuredClone(register);
  symlinkEscape.records[0].sourceDocumentPath = "evidence/identity-escape.pdf";
  const symlinkResult = await verifyTemporalIdentityRegister(symlinkEscape, { repositoryRoot: root, permissionRegistry });
  assert.equal(symlinkResult.ok, false);
  assert.ok(symlinkResult.errors.some(error => error.includes("must resolve to a file inside the repository root")));

  // Intermediate directory symlinks must be rejected as well as leaf symlinks.
  await mkdir(outsideDirectory, { recursive: true });
  await writeFile(join(outsideDirectory, "identity.pdf"), bytes);
  await symlink(outsideDirectory, join(root, "evidence", "external-directory"));
  const parentSymlinkEscape = structuredClone(register);
  parentSymlinkEscape.records[0].sourceDocumentPath = "evidence/external-directory/identity.pdf";
  const parentSymlinkResult = await verifyTemporalIdentityRegister(parentSymlinkEscape, { repositoryRoot: root, permissionRegistry });
  assert.equal(parentSymlinkResult.ok, false);
  assert.ok(parentSymlinkResult.errors.some(error => error.includes("must resolve to a file inside the repository root")));

  const deniedPermissions=structuredClone(permissionRegistry);
  deniedPermissions.sources[0].uses.store="denied";
  deniedPermissions.sources[0].approval.uses=["process"];
  const deniedEvidence=await verifyTemporalIdentityRegister(register,{repositoryRoot:root,permissionRegistry:deniedPermissions});
  assert.equal(deniedEvidence.ok,false);
  assert.ok(deniedEvidence.errors.some(error=>error.includes("source permission for store is not approved")));
  assert.equal(deniedEvidence.records.length,0,"permission-blocked evidence must not appear in verified records");
  assert.equal(deniedEvidence.summary.rejectedClaimCount,2);
  const invalidPermissions=await verifyTemporalIdentityRegister({records:[]},{repositoryRoot:root,permissionRegistry:{schemaVersion:"bad"}});
  const tamperedPermission=structuredClone(permissionRegistry);
  tamperedPermission.sources[0].approval.evidenceSha256="0".repeat(64);
  const permissionTamper=await verifyTemporalIdentityRegister(register,{repositoryRoot:root,permissionRegistry:tamperedPermission});
  assert.equal(permissionTamper.ok,false);
  assert.ok(permissionTamper.errors.some(error=>error.includes("permission_evidence_sha256_mismatch")));
  assert.equal(invalidPermissions.ok,false);

  const empty = await verifyTemporalIdentityRegister({ records: [] }, { repositoryRoot: root, permissionRegistry });
  assert.equal(empty.ok, true);
  assert.equal(empty.summary.identityClaimCount, 0);
  assert.equal(empty.warnings.length, 1);

  const malformed = await verifyTemporalIdentityRegister({ records: [null] }, { repositoryRoot: root, permissionRegistry });
  assert.equal(malformed.ok, false);
  assert.equal(malformed.summary.productionEligible, false);
  console.log("Temporal identity byte-intake PASS: original bytes re-hashed, exact source attestation matched, unsafe paths and future knowledge rejected; synthetic fixtures only.");
} finally {
  await rm(root, { recursive: true, force: true });
  await rm(outsidePath, { force: true });
  await rm(outsideDirectory, { recursive: true, force: true });
}
