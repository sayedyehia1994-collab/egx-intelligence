import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, symlink, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { verifyApprovalEvidenceRegistry, verifyApprovalEvidenceRegistrySync } from "./audit-source-permission-evidence.mjs";

const root = await mkdtemp(path.join(tmpdir(), "egx-permission-evidence-"));
const outside = await mkdtemp(path.join(tmpdir(), "egx-permission-outside-"));
try {
  await mkdir(path.join(root, "evidence"));
  const bytes = Buffer.from("synthetic permission approval fixture; not a real approval");
  await writeFile(path.join(root, "evidence", "permission.txt"), bytes);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const base = {
    schemaVersion: "1.0.0",
    uses: ["collect", "store", "process", "display", "redistribute"],
    defaultDecision: "denied",
    sources: [{
      id: "fixture_source", name: "Synthetic fixture source", class: "official_primary",
      reason: "Synthetic fixture only; not an actual source permission.",
      approval: {
        evidenceUrl: "https://example.com/permission",
        evidenceDocumentPath: "evidence/permission.txt",
        evidenceSha256: sha256,
        reviewer: "synthetic test",
        reviewedAt: "2026-12-29",
        scope: "synthetic test only",
        uses: ["store"]
      },
      uses: { collect: "denied", store: "approved", process: "denied", display: "denied", redistribute: "denied" }
    }]
  };
  const valid = await verifyApprovalEvidenceRegistry(base, { repositoryRoot: root });
  assert.equal(valid.ok, true);
  assert.equal(valid.verified.length, 1);
  assert.equal(valid.verified[0].sha256, sha256);
  const validSync = verifyApprovalEvidenceRegistrySync(base, { repositoryRoot: root });
  assert.equal(validSync.ok, true);
  assert.equal(validSync.verified[0].sha256, sha256);

  const tampered = structuredClone(base);
  tampered.sources[0].approval.evidenceSha256 = "0".repeat(64);
  assert.ok((await verifyApprovalEvidenceRegistry(tampered, { repositoryRoot: root })).errors.some(e => e.includes("sha256_mismatch")));
  assert.ok(verifyApprovalEvidenceRegistrySync(tampered, { repositoryRoot: root }).errors.some(e => e.includes("sha256_mismatch")));

  const missing = structuredClone(base);
  missing.sources[0].approval.evidenceDocumentPath = "evidence/missing.txt";
  assert.ok((await verifyApprovalEvidenceRegistry(missing, { repositoryRoot: root })).errors.some(e => e.includes("ENOENT")));

  const traversal = structuredClone(base);
  traversal.sources[0].approval.evidenceDocumentPath = "../outside.txt";
  assert.ok((await verifyApprovalEvidenceRegistry(traversal, { repositoryRoot: root })).errors.some(e => e.includes("safe repository-relative path") || e.includes("unsafe_or_invalid_evidence_document_path")));
  const windowsTraversal = structuredClone(base);
  windowsTraversal.sources[0].approval.evidenceDocumentPath = "..\\outside.txt";
  const windowsPathErrors = (await verifyApprovalEvidenceRegistry(windowsTraversal, { repositoryRoot: root })).errors;
  assert.ok(windowsPathErrors.some(e => e.includes("safe repository-relative path") || e.includes("unsafe_or_invalid_evidence_document_path")));
  assert.ok(verifyApprovalEvidenceRegistrySync(windowsTraversal, { repositoryRoot: root }).errors.length > 0);


  await writeFile(path.join(outside, "escape.txt"), "outside");
  await symlink(path.join(outside, "escape.txt"), path.join(root, "evidence", "escape.txt"));
  const escaped = structuredClone(base);
  escaped.sources[0].approval.evidenceDocumentPath = "evidence/escape.txt";
  assert.ok((await verifyApprovalEvidenceRegistry(escaped, { repositoryRoot: root })).errors.some(e => e.includes("path_escape")));

  const closed = structuredClone(base);
  closed.sources[0].uses.store = "denied";
  closed.sources[0].approval.uses = [];
  const noApprovalNeeded = await verifyApprovalEvidenceRegistry(closed, { repositoryRoot: root });
  assert.equal(noApprovalNeeded.ok, true);
  assert.equal(noApprovalNeeded.approvalCount, 0);

  console.log("Source permission evidence audit PASS: retained bytes, SHA-256, missing files, traversal and symlink escape.");
} finally {
  await rm(root, { recursive: true, force: true });
  await rm(outside, { recursive: true, force: true });
}
