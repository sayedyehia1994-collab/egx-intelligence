import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { isValidIsin, validateInstrumentMaster } from "./validate-instrument-master.mjs";

function makeIsin(prefix = "ZZ") {
  const base = prefix + "000000001";
  for (let digit = 0; digit <= 9; digit++) {
    const candidate = base + digit;
    if (isValidIsin(candidate)) return candidate;
  }
  throw new Error("Could not create synthetic checksum-valid ISIN");
}
const root = fs.mkdtempSync(path.join(os.tmpdir(), "egx-instrument-master-"));
try {
  fs.mkdirSync(path.join(root, "evidence"));
  const bytes = Buffer.from("synthetic instrument identity evidence; not a real security");
  fs.writeFileSync(path.join(root, "evidence", "identity.txt"), bytes);
  const evidence = [{
    sourceUrl: "https://issuer.example/security-terms",
    documentTitle: "Synthetic identity fixture",
    publishedAt: "2026-01-02",
    capturedAt: "2026-01-02T10:00:00Z",
    sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
    byteLength: bytes.length,
    retainedPath: "evidence/identity.txt",
    reviewedBy: "test",
    reviewedAt: "2026-01-02T11:00:00Z"
  }];
  const base = {
    instrumentId: "SYNTHETIC-SECURITY-1",
    instrumentFamily: "equity",
    isin: "EGS38191C010",
    issuerId: "SYNTHETIC-ISSUER-1",
    exchangeCode: "EGX",
    marketSegment: "main",
    currency: "EGP",
    status: "active",
    validFrom: "2026-01-01",
    knownFrom: "2026-01-02T10:00:00Z",
    aliases: [{
      symbol: "SYNTH1",
      exchangeCode: "EGX",
      validFrom: "2026-01-01",
      validTo: "2026-12-31",
      knownFrom: "2026-01-02T10:00:00Z"
    }],
    sourceEvidence: evidence
  };
  assert.equal(isValidIsin("US0378331005"), true);
  assert.equal(isValidIsin("EGS38191C010"), true);
  assert.equal(isValidIsin("US0378331004"), false);
  assert.equal(isValidIsin("not-an-isin"), false);
  const valid = validateInstrumentMaster({ records: [base] }, root);
  assert.equal(valid.valid, true, valid.errors.join("; "));

  const badKnowledgeTimestamp = validateInstrumentMaster({ records: [{ ...base, knownFrom: "2026-01-02T25:00:00Z" }] }, root);
  assert.equal(badKnowledgeTimestamp.valid, false);
  assert.ok(badKnowledgeTimestamp.errors.some(x => x.includes("knownFrom")));

  const badDate = validateInstrumentMaster({ records: [{ ...base, validFrom: "2026-02-30" }] }, root);
  assert.equal(badDate.valid, false);
  assert.ok(badDate.errors.some(x => x.includes("validFrom")));

  const badIsin = validateInstrumentMaster({ records: [{ ...base, isin: "US0378331004" }] }, root);
  assert.equal(badIsin.valid, false);
  assert.ok(badIsin.errors.some(x => x.includes("ISIN")));

  const duplicate = validateInstrumentMaster({ records: [base, { ...base, instrumentId: "SYNTHETIC-SECURITY-2" }] }, root);
  assert.equal(duplicate.valid, false);
  assert.ok(duplicate.errors.some(x => x.includes("duplicated")));

  const overlap = validateInstrumentMaster({ records: [
    base,
    { ...base, instrumentId: "SYNTHETIC-SECURITY-2", instrumentFamily: "government_bond", marketSegment: "debt", isin: makeIsin("ZY"), aliases: [{ ...base.aliases[0], validFrom: "2026-06-01", validTo: "2027-01-01" }] }
  ] }, root);
  assert.equal(overlap.valid, false);
  assert.ok(overlap.errors.some(x => x.includes("overlapping effective ticker alias")));

  const tamperedRoot = fs.mkdtempSync(path.join(os.tmpdir(), "egx-instrument-tamper-"));
  try {
    fs.mkdirSync(path.join(tamperedRoot, "evidence"));
    fs.writeFileSync(path.join(tamperedRoot, "evidence", "identity.txt"), "tampered");
    const tampered = validateInstrumentMaster({ records: [base] }, tamperedRoot);
    assert.equal(tampered.valid, false);
    assert.ok(tampered.errors.some(x => x.includes("SHA-256")));
  } finally {
    fs.rmSync(tamperedRoot, { recursive: true, force: true });
  }

  const missingEvidence = validateInstrumentMaster({ records: [{ ...base, sourceEvidence: [] }] }, root);
  assert.equal(missingEvidence.valid, false);
  assert.ok(missingEvidence.errors.some(x => x.includes("sourceEvidence")));
  console.log("Canonical instrument admission tests passed.");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
