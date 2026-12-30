import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, symlink, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluateFundamentalRights, REQUIRED_PERMISSIONS } from "./evaluate-fundamental-source-rights.mjs";

const root = await mkdtemp(join(tmpdir(), "egx-fundamental-rights-"));
const outside = await mkdtemp(join(tmpdir(), "egx-fundamental-rights-outside-"));
try {
  await mkdir(join(root, "evidence"), { recursive: true });
  const evidenceBytes = Buffer.from("synthetic issuer rights approval evidence; not a real approval");
  await writeFile(join(root, "evidence/rights.txt"), evidenceBytes);
  const evidenceHash = createHash("sha256").update(evidenceBytes).digest("hex");

  const approvedDocument = () => ({
    id: "issuer-report-2025", issuer: "Example issuer", document_date: "2026-03-01", captured_at: "2026-03-02T00:00:00Z",
    source_type: "issuer_investor_relations", source_url: "https://issuer.example/report.pdf", input_files: ["sample.json"], terms_status: "reviewed_and_approved",
    rights: Object.fromEntries(REQUIRED_PERMISSIONS.map(permission => [permission, "approved"])),
    rights_evidence_url: "https://issuer.example/terms/reuse-policy.pdf",
    rights_evidence_file: "evidence/rights.txt",
    rights_evidence_sha256: evidenceHash,
    rights_evidence_reviewer: "synthetic test reviewer",
    rights_evidence_reviewed_at: "2026-03-02T00:00:00Z",
    rights_evidence_scope: "synthetic fixture only; all required uses",
    rights_evidence_permissions: [...REQUIRED_PERMISSIONS]
  });
  const manifest = documents => ({ policy: "fail_closed_per_document", documents });
  const evaluate = documents => evaluateFundamentalRights(manifest(documents), { repositoryRoot: root });

  assert.equal(evaluate([approvedDocument()]).approved, true, "fully approved issuer document passes only with retained matching evidence bytes");

  const pending = approvedDocument(); pending.rights.store = "pending";
  assert.equal(evaluate([pending]).approved, false, "pending storage permission blocks actual source processing");

  const noAutomation = approvedDocument(); noAutomation.rights.automation = "unknown";
  assert.equal(evaluate([noAutomation]).approved, false, "unknown automation permission blocks automated processing");

  const unreviewed = approvedDocument(); unreviewed.terms_status = "not_reviewed";
  assert.equal(evaluate([unreviewed]).approved, false, "unreviewed terms fail closed");

  const noEvidence = approvedDocument(); delete noEvidence.rights_evidence_file;
  assert.equal(evaluate([noEvidence]).approved, false, "approval metadata without a retained evidence file fails closed");

  const tampered = approvedDocument(); tampered.rights_evidence_sha256 = "0".repeat(64);
  assert.ok(evaluate([tampered]).errors.some(error => error.includes("rights_evidence_sha256_mismatch")), "forged permission evidence digest fails closed");

  const wrongScope = approvedDocument(); wrongScope.rights_evidence_permissions = ["read", "store"];
  assert.ok(evaluate([wrongScope]).errors.some(error => error.includes("rights_evidence_permissions_scope")), "evidence must cover every approved permission");

  const traversal = approvedDocument(); traversal.rights_evidence_file = "../outside.txt";
  assert.ok(evaluate([traversal]).errors.some(error => error.includes("rights_evidence_file_safe_repository_relative_path")), "POSIX traversal fails closed");

  const windowsTraversal = approvedDocument(); windowsTraversal.rights_evidence_file = "..\\outside.txt";
  assert.ok(evaluate([windowsTraversal]).errors.some(error => error.includes("rights_evidence_file_safe_repository_relative_path")), "single-backslash Windows traversal fails closed");

  await writeFile(join(outside, "escape.txt"), "outside evidence");
  await symlink(join(outside, "escape.txt"), join(root, "evidence/escape.txt"));
  const symlinkEscape = approvedDocument(); symlinkEscape.rights_evidence_file = "evidence/escape.txt";
  assert.ok(evaluate([symlinkEscape]).errors.some(error => error.includes("rights_evidence_file_path_escape")), "symlink escape fails closed");

  const duplicate = approvedDocument();
  assert.equal(evaluate([approvedDocument(), duplicate]).approved, false, "duplicate document ids fail closed");
  assert.equal(evaluate([]).approved, false, "empty manifest fails closed");
  assert.equal(evaluate([approvedDocument(), pending]).approved, false, "one pending document blocks the complete actual-source batch");

  console.log("Fundamental source-rights gate tests passed: retained evidence bytes, exact scope, SHA-256, missing files, POSIX/Windows traversal and symlink escape.");
} finally {
  await rm(root, { recursive: true, force: true });
  await rm(outside, { recursive: true, force: true });
}
